// Contrato de seleção e de troca assíncrona, sem depender de rede ou WebGL.
import assert from 'node:assert/strict';
import { criarPanoramas, selecionarPanorama } from '../src/panoramas.js';

const uma = { andar: 1, altura: 8, hora: 'Dia', arquivo: 'assets/panoramas/um.jpg', azimute: 90, horizonte: .48,
  autoria: 'Ana', autorizacao: 'CC0', privacidadeRevisada: true, amostra: true, data: null, horario: null };
const outra = { ...uma, andar: 2, altura: 11, arquivo: 'assets/panoramas/dois.jpg', azimute: 30, horizonte: .52,
  amostra: false, data: '2026-04-02', horario: '10:27' };
const lista = [uma, outra];
assert.equal(selecionarPanorama(lista, 1, 8, 'Dia'), uma);
assert.equal(selecionarPanorama(lista, 2, 11, 'Dia'), outra);
assert.equal(selecionarPanorama(lista, 3, 14, 'Dia'), null);
assert.equal(selecionarPanorama(lista, 1, 8, 'Noite'), null);
assert.equal(selecionarPanorama(lista, 1, 11, 'Dia'), null);
assert.equal(selecionarPanorama([uma, uma], 1, 8, 'Dia'), null);
for (const dado of [{ autorizacao: ' ' }, { autoria: '' }, { privacidadeRevisada: false }, { amostra: undefined },
  { arquivo: 'https://exemplo.invalid/a.jpg' }, { arquivo: 'assets/panoramas/../a.jpg' }, { horizonte: 0 },
  { azimute: 360 }, { horario: null }, { horario: '25:01' }, { data: '2026-02-29' }, { data: null }]) {
  assert.equal(selecionarPanorama([{ ...outra, ...dado }], 2, 11, 'Dia'), null);
}

let selecionada, fechadas = 0;
const imagem = () => ({ width: 2048, height: 1024, close() { fechadas++; } });
const pedidos = [];
const vistas = criarPanoramas((foto, r) => { selecionada = foto ? r : null; },
  (arquivo, signal) => new Promise((resolve, reject) => pedidos.push({ arquivo, signal, resolve, reject })));
vistas.selecionar(uma);
vistas.selecionar(outra);
assert(pedidos[0].signal.aborted);
assert.equal(pedidos[1].arquivo, outra.arquivo);
pedidos[1].resolve(imagem());
await vistas.esperar();
assert.equal(vistas.origem, 'Vista real · Ana · 2026-04-02 10:27');
pedidos[0].resolve(imagem());
await vistas.esperar();
assert.equal(selecionada, outra);
assert.equal(fechadas, 2);
vistas.selecionar(uma);
assert.equal(selecionada, null);
assert.match(vistas.origem, /simulação/);
pedidos[2].resolve(imagem());
await vistas.esperar();
assert.equal(vistas.origem, 'Vista ilustrativa · amostra de Ana');
for (const falha of ['rede', 'proporção']) {
  vistas.selecionar(outra);
  assert.equal(pedidos.length, falha === 'rede' ? 4 : 5);
  const pedido = pedidos.at(-1);
  if (falha === 'rede') pedido.reject(Error('sem rede'));
  else pedido.resolve({ ...imagem(), height: 500 });
  await vistas.esperar();
  assert.equal(selecionada, null);
  assert.match(vistas.origem, /simulação/);
}
console.log('Panoramas: seleção por andar e horário, privacidade, procedência, atraso, falha de rede e proporção conferidos.');

// Com --webgl, a câmera olha para leste. A mira cruza o horizonte em uma
// coluna diferente em cada arquivo, mas deve cair no centro da tela em ambos.
if (process.argv.includes('--webgl')) {
  const { abrirNavegador, fotografar } = await import('./navegador.mjs');
  const pagina = await abrirNavegador(process.cwd(), 'apartamento', 'media');
  try {
    const { js } = pagina;
    const pose = { de: [3.1, 1.6, 4.85], yaw: Math.PI / 2, pitch: 0 };
    for (const [azimute, x, y] of [[90, 1024, 450], [0, 1536, 555]]) {
      await js(`(async () => {
        const c = new OffscreenCanvas(2048, 1024), g = c.getContext('2d');
        g.fillStyle = '#19445a'; g.fillRect(0, 0, 2048, 1024);
        g.fillStyle = '#f00'; g.fillRect(${x - 4}, 0, 8, 1024);
        g.fillStyle = '#0f0'; g.fillRect(0, ${y - 4}, 2048, 8);
        const foto = c.transferToImageBitmap();
        casa.R.panorama(foto, { azimute: ${azimute}, horizonte: ${y / 1024} });
        foto.close();
      })()`);
      await fotografar(js, pose, { time: 0 });
      const [coluna, linha, erro] = await js(`(() => {
        casa.R.render(casa.st, casa.cam);
        const c = document.querySelector('#c'), g = new OffscreenCanvas(640, 400).getContext('2d');
        g.drawImage(c, 0, 0, 640, 400);
        const pixels = g.getImageData(0, 0, 640, 400).data;
        function centro(n, pos, canal) {
          let soma = 0, total = 0;
          for (let i = 0; i < n; i++) {
            const p = 4 * pos(i);
            if (pixels[p + canal] > pixels[p + 1 - canal] + 100) { soma += i + .5; total++; }
          }
          return soma / total;
        }
        return [centro(640, x => x + 640 * 120, 0), centro(400, y => 400 + 640 * y, 1), casa.R.gl.getError()];
      })()`);
      assert.equal(erro, 0);
      assert(Math.abs(coluna - 320) <= 2 && Math.abs(linha - 200) <= 2, 'Mira deslocada: ' + [coluna, linha]);
      console.log('Azimute', azimute, 'horizonte', y / 1024, 'mira em', coluna, linha, '(640 × 400)');
    }
    assert.deepEqual(pagina.falhas, []);
  } finally { await pagina.fechar(); }
}
