// node tools/conferir-taa.mjs: confere o peso do quadro novo na soma (TAA) logo após cada mudança e guarda a sequência em fotos/taa/transicoes/.
// 1 descarta o histórico; 0,5 é o peso enquanto a luz muda; com a cena igual, fica entre 0,05 e 0,1.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, fotografar } from './navegador.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = raiz + 'fotos/taa/transicoes/';
mkdirSync(pasta, { recursive: true });
const p = await abrirNavegador(raiz, 'apartamento', 'media');
const tela = (width, height) => p.pedir('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
const recomeca = (v) => v === 1, mudaLuz = (v) => Math.abs(v - .5) < 1e-4, soma = (v) => v > .0499 && v < .1001;
try {
  await tela(960, 540);
  await fotografar(p.js, { de: [-1.45, 1.6, 6.5], yaw: .75, pitch: -.18 }, { time: 0 });
  if (!await p.js('!!casa.R.Q.taa')) throw Error('A soma de quadros está desligada');
  const eventos = new Map([
    [0, ['repouso', '', soma]],
    [8, ['TV', "casa.target['tv-sala']=1", mudaLuz]],
    [24, ['luz', 'casa.target.sala=1', mudaLuz]],
    [40, ['horário', 'casa.target.time=2', mudaLuz]],
    [88, ['tamanho', '', recomeca]],
    [96, ['zoom gradual', 'casa.setZoom(1.3)', soma]],
    [120, ['material', "casa.pintar({'comodos.sala.itens.tapete-sala.ajustes.cor':[.25,.15,.1]})", recomeca]],
    [132, ['cômodo', 'casa.cam.p=[1.9,1.6,1.9];casa.cam.yaw=-.62', recomeca]],
  ]);
  const erradas = [];
  for (let i = 0; i < 150; i++) {
    if (i === 88) await tela(800, 600);
    // o zoom só mostra o próprio peso depois que a troca de horário termina
    if (i === 96) await p.js(`(async()=>{
      casa.paused=false;
      for(let n=0,k=casa.st.key,t=performance.now();n<10;n=k===casa.st.key?n+1:0,k=casa.st.key) {
        if(performance.now()-t>20000) throw Error('A luz não assentou');
        await new Promise(requestAnimationFrame);
      }
      casa.paused=true;
    })()`);
    const [nome, acao, esperado] = eventos.get(i) ?? ['', ''];
    const [peso, imagem] = await p.js(`(async()=>{
      ${acao};
      casa.paused=false;
      await new Promise(requestAnimationFrame);
      casa.paused=true;
      const r=casa.R, gl=r.gl, k=r.p.taa, erro=gl.getError();
      if(erro) throw Error('WebGL '+erro);
      const c=document.createElement('canvas'), x=c.getContext('2d');
      c.width=960; c.height=540;
      x.drawImage(r.canvas,(960-r.W*540/r.H)/2,0,r.W*540/r.H,540);
      return [gl.getUniform(k.id,k.u.uPeso),c.toDataURL('image/jpeg',.97)];
    })()`);
    if (nome) {
      const certo = esperado(peso);
      console.log(certo ? '✓ ' : '✗ ', nome, +peso.toFixed(4));
      if (!certo) erradas.push(nome);
    }
    writeFileSync(pasta + i + '.jpg', Buffer.from(imagem.split(',')[1], 'base64'));
  }
  if (erradas.length) throw Error('Peso inesperado em: ' + erradas.join(', '));
  if (p.falhas.length) throw Error(p.falhas.join('\n'));
} finally { await p.fechar(); }
