// Uso: node tools/revisar-luzes.mjs [ambiente ...]. Exercita os botões da visita 3D e guarda uma folha por ambiente.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = new URL('../fotos/luzes/', import.meta.url);
const { comodos } = JSON.parse(readFileSync(new URL('../visita/apartamento.json', import.meta.url)));
// A câmera do quarto olha para a cama. A vista inversa mostra a escrivaninha e a TV.
comodos.push({ id: 'escrivaninha', nome: 'Escrivaninha', em: [1.2, -.65], giro: 5, inclina: -16 });
const planos = {
  escrivaninha: ['mesa', 'tv', 'cena-tarefa'],
  sala: ['sala', 'luminaria', 'jantar', 'tv-sala', 'cena-estar', 'cena-descanso'],
  cozinha: ['cozinha', 'bancada', 'jantar', 'cena-jantar', 'cena-tarefa', 'cena-descanso'],
  quarto: ['teto', 'abajures', 'mesa', 'tv', 'cena-tarefa', 'cena-descanso'],
  banheiro: ['banheiro', 'cena-tarefa', 'cena-descanso'],
  varanda: ['varanda', 'cena-estar', 'cena-descanso'],
};

// Executada no navegador, sobre os mesmos comandos disponíveis para quem visita.
async function revisar(pose, lista) {
  const { dados, target, cur, st, cam, R, loader } = casa;
  const { circuitos, momentos, cenas } = dados;
  const noite = momentos.findIndex(m => m.peso[2] === 1);
  const quadro = () => new Promise(requestAnimationFrame);
  const conferir = (b, motivo) => { if (!b) throw Error(pose.id + ': ' + motivo); };
  conferir(noite >= 0 && loader, 'faltou noite ou iluminação calculada');
  casa.playing = false;
  casa.paused = false;
  cam.p = [pose.em[0], 1.6, pose.em[1]];
  cam.yaw = Math.PI - pose.giro * Math.PI / 180;
  cam.pitch = pose.inclina * Math.PI / 180;
  target.time = noite;
  for (const k of circuitos) target[k.id] = 0;
  await quadro();
  casa.syncUI();

  const folha = document.createElement('canvas'), w = 560, h = 350;
  folha.width = 2 * w;
  folha.height = Math.ceil((lista.length + 1) / 2) * h;
  const ctx = folha.getContext('2d');
  const botao = id => document.querySelector('[data-light="' + id + '"]');
  function clicar(id) {
    const antes = { ...target };
    conferir(botao(id), 'botão ausente ' + id);
    botao(id).click();
    for (const chave of Object.keys(antes)) {
      conferir(target[chave] === (chave === id ? 1 - antes[chave] : antes[chave]), id + ' alterou ' + chave);
    }
  }

  for (const [i, nome] of ['apagado', ...lista].entries()) {
    // Os nomes de cena e circuito podem coincidir. No roteiro, jantar é o botão dos pendentes.
    const cena = cenas.find(c => 'cena-' + c.id === nome);
    const acesas = cena ? cena.acesas : nome === 'apagado' ? [] : [nome];
    if (cena) {
      for (let n = 0; n < cenas.length; n++) {
        document.querySelector('#cena').click();
        if (circuitos.every(k => !!target[k.id] === acesas.includes(k.id))) break;
      }
    } else if (i) clicar(nome);
    conferir(target.time === noite && circuitos.every(k => !!target[k.id] === acesas.includes(k.id)), nome + ' mudou outros comandos');

    // A imagem da TV renova continuamente o reflexo de nível 1. Sem ela, espere também a segunda passagem.
    const pendencia = circuitos.some(k => k.tv && target[k.id]) ? 1 : 0;
    let leituras = 0, anterior = R.sync;
    for (let n = 0; n < 600 && leituras < 5; n++) {
      await quadro();
      casa.assentar();
      if (cur.mode[noite] !== 1 || circuitos.some(k => cur[k.id] !== target[k.id]) ||
          !loader.ready(R.need) || R.need.some(z => R.light[z].k !== 1 || R.envDirty[z] > pendencia)) leituras = 0;
      else if (R.sync !== anterior) leituras++;
      anterior = R.sync;
    }
    conferir(leituras >= 5, 'a luz não estabilizou em ' + nome);
    for (const { id, grupo, tv, cor, forca, brilho } of circuitos) {
      for (let canal = 0; canal < 3; canal++) {
        const p = grupo * 3 + canal;
        for (const [valor, esperado] of [[st.G[p], tv ? null : cor[canal] * forca], [st.E[p], tv ? null : brilho.cor[canal] * brilho.forca]]) {
          conferir(!target[id] ? valor === 0 : tv ? valor > 0 : Math.abs(valor - esperado) < 1e-4, nome + ' dessincronizou ' + id);
        }
      }
    }
    R.render(st, cam);
    const x = (i % 2) * w, y = Math.floor(i / 2) * h;
    ctx.drawImage(document.querySelector('#c'), x, y, w, h);
    ctx.font = '600 17px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,.75)';
    ctx.fillRect(x, y, 230, 30);
    ctx.fillStyle = '#fff';
    ctx.fillText(pose.nome + ' · ' + (cena ? 'Cena ' + cena.nome : botao(nome)?.lastChild.textContent ?? 'Tudo apagado'), x + 8, y + 21);
    if (!cena && i) clicar(nome);
  }
  casa.paused = true;
  return folha.toDataURL('image/jpeg', .93);
}

const pedidos = process.argv.slice(2);
for (const id of pedidos) assert(Object.hasOwn(planos, id), 'Ambiente desconhecido: ' + id);
mkdirSync(pasta, { recursive: true });
const p = await abrirNavegador(raiz, 'apartamento', 'media');
try {
  await p.pedir('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1, mobile: false });
  console.log(await p.js('[navigator.userAgent, casa.level]'));
  for (const [id, lista] of Object.entries(planos)) {
    if (pedidos.length && !pedidos.includes(id)) continue;
    const pose = comodos.find(c => c.id === id);
    const foto = await p.js('(' + revisar + ')(' + JSON.stringify(pose) + ',' + JSON.stringify(lista) + ')');
    const arquivo = new URL(id + '.jpg', pasta);
    writeFileSync(arquivo, Buffer.from(foto.split(',')[1], 'base64'));
    console.log(fileURLToPath(arquivo));
  }
  assert.deepEqual(p.falhas, []);
} finally { await p.fechar(); }
// Como em foto.mjs, não espere por sockets remanescentes do Chrome depois de fechar o navegador.
process.exit(0);
