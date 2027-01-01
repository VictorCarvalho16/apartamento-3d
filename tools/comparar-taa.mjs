// node tools/comparar-taa.mjs antes|depois: quadros PNG do mesmo giro, sem (antes) e com (depois) a soma de quadros (#66).
// Rode primeiro o antes: ele grava a exposição e o balanço de branco que o depois reaproveita. Meça com medir-taa.mjs.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, fotografar } from './navegador.mjs';

const lado = process.argv[2];
if (!['antes', 'depois'].includes(lado)) throw Error('Escolha antes ou depois');
const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = raiz + 'fotos/taa/';
mkdirSync(pasta + lado, { recursive: true });
const planta = lado === 'antes' ? 'apartamento&aa=msaa' : 'apartamento';
const p = await abrirNavegador(raiz, planta, 'alta');
try {
  await p.pedir('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  console.log(await p.js('navigator.userAgent'));
  for (const [nome, de, yaw, pitch, time] of [
    ['sala', [-1.45, 1.6, 6.5], .75, -.18, 0],
    ['varanda', [2.9, 1.6, 4.8], 1.50, -.05, 2],
  ]) {
    const luz = await p.js(`(() => {
      const c = casa.dados, ligadas = [...c.acesas, ...(${time} === 2 ? c.noite : [])];
      return {time: ${time}, ...Object.fromEntries(c.circuitos.map(k => [k.id, +ligadas.includes(k.id)]))};
    })()`);
    await fotografar(p.js, { de, yaw, pitch }, luz);
    if (await p.js('!!casa.R.Q.taa') !== (lado === 'depois')) throw Error('Modo de antialiasing incorreto');
    const ref = pasta + nome + '.json';
    if (lado === 'antes') writeFileSync(ref, await p.js('JSON.stringify({exposure:casa.R.exposure, wb:casa.R.wb})'));
    await p.js(`Object.assign(casa.R, ${readFileSync(ref, 'utf8')}); 1`);
    // Mesmo relógio, exposição e balanço de branco. Pausa de 30 quadros no meio do giro.
    for (let i = -12; i < 90; i++) {
      const a = yaw + .004 * (i < 30 ? i - 29 : Math.max(0, i - 59));
      const png = await p.js(`(() => {
        const {R, cam, st} = casa, ca = Math.cos(${a}), sa = Math.sin(${a}), cb = Math.cos(${pitch}), sb = Math.sin(${pitch});
        cam.x = [ca,0,sa]; cam.y = [-sa*sb,cb,ca*sb]; cam.z = [-sa*cb,-sb,ca*cb];
        st.time = 20 + ${i}/30;
        R.render(st, cam);
        const erro = R.gl.getError();
        if (erro) throw Error('WebGL ' + erro);
        return ${i} < 0 ? '' : R.canvas.toDataURL();
      })()`);
      if (png) writeFileSync(pasta + lado + '/' + nome + '-' + i + '.png', Buffer.from(png.split(',')[1], 'base64'));
    }
    console.log(nome, await p.js('[casa.R.W,casa.R.H,!!casa.R.Q.taa]'));
  }
  if (p.falhas.length) throw Error(p.falhas.join('\n'));
} finally { await p.fechar(); }
