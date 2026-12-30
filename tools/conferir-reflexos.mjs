// node tools/conferir-reflexos.mjs
// Compara o mesmo quadro com reflexão planar e com a sonda, antes da adaptação da exposição.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, fotografar } from './navegador.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const p = await abrirNavegador(raiz, 'apartamento', 'alta');
try {
  await p.pedir('Emulation.setDeviceMetricsOverride', { width: 1200, height: 750, deviceScaleFactor: 1, mobile: false });
  await fotografar(p.js, { de: [-1.6, 1.6, 4.9], yaw: Math.PI / 2, pitch: -.077 },
    { time: 2, sala: 1, jantar: 1, luminaria: 1, cozinha: 1, 'tv-sala': 0 });
  const resultado = await p.js(`(() => {
    const { R, st, cam } = casa, c = document.querySelector('#c');
    const tela = document.createElement('canvas');
    tela.width = c.width; tela.height = c.height;
    const ctx = tela.getContext('2d', { willReadFrequently: true });
    const portas = R.portas, exposicao = R.exposure;
    function quadro(grupos) {
      R.portas = grupos;
      R.exposure = exposicao;
      R.render(st, cam);
      ctx.drawImage(c, 0, 0);
      return ctx.getImageData(0, 0, c.width, c.height).data;
    }
    const sonda = quadro(new Map()), plano = quadro(portas);
    // Faixas internas às folhas, longe do brilho que se espalha pelos perfis.
    function diferenca(inicio, fim) {
      let soma = 0, n = 0;
      for (let y = Math.floor(c.height*.30); y < c.height*.54; y++)
        for (let x = Math.floor(inicio*c.width); x < fim*c.width; x++) {
          const i = 4*(y*c.width+x);
          for (let j = i; j < i+3; j++) { soma += Math.abs(plano[j]-sonda[j]); n++; }
        }
      return soma/n;
    }
    return { esquerda: diferenca(.31,.36), centro: diferenca(.47,.53), direita: diferenca(.61,.66), erro: R.gl.getError() };
  })()`);
  console.log('Diferença média por canal em 255 níveis', resultado);
  assert.equal(resultado.erro, 0);
  assert.ok(resultado.esquerda > 2 && resultado.direita > 2, 'As duas folhas devem refletir a sala');
  assert.ok(resultado.centro < 1, 'O vão deve continuar livre');
  assert.deepEqual(p.falhas, []);
} finally {
  await p.fechar();
}
