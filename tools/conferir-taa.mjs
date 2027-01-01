// Verifica o primeiro quadro de cada mudança e guarda a sequência para inspeção.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, fotografar } from './navegador.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = raiz + 'fotos/taa/transicoes/';
mkdirSync(pasta, { recursive: true });
const p = await abrirNavegador(raiz, 'apartamento', 'media');
const tela = (width, height) => p.pedir('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
try {
  await tela(960, 540);
  await fotografar(p.js, { de: [-1.45,1.6,6.5], yaw: .75, pitch: -.18 }, { time: 0 });
  console.log(await p.js(`(() => {
    const gl = casa.R.gl;
    return [navigator.userAgent, gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)];
  })()`));
  const eventos = new Map([
    [0, ['repouso', '']],
    [8, ['TV', "casa.target['tv-sala']=1"]],
    [24, ['luz', 'casa.target.sala=1']],
    [40, ['horário', 'casa.target.time=2']],
    [88, ['tamanho', '']],
    [96, ['zoom', 'casa.setZoom(1.3)']],
    [120, ['material', "casa.pintar({'comodos.sala.itens.tapete-sala.ajustes.cor':[.25,.15,.1]})"]],
    [132, ['cômodo', 'casa.cam.p=[1.9,1.6,1.9];casa.cam.yaw=-.62']],
  ]);
  for (let i = 0; i < 150; i++) {
    if (i === 88) await tela(800, 600);
    const [nome, acao] = eventos.get(i) ?? ['', ''];
    const [peso, imagem] = await p.js(`(async()=>{
      ${acao};
      casa.paused=false;
      await new Promise(requestAnimationFrame);
      casa.paused=true;
      const r=casa.R, erro=r.gl.getError();
      if(erro) throw Error('WebGL '+erro);
      const c=document.createElement('canvas'), x=c.getContext('2d');
      c.width=960; c.height=540;
      x.drawImage(r.canvas,(960-r.W*540/r.H)/2,0,r.W*540/r.H,540);
      return [r.taa.peso,c.toDataURL('image/jpeg',.97)];
    })()`);
    if (nome) {
      console.log(nome, peso);
      if (i ? peso !== 0 : !(peso > 0)) throw Error('Histórico inesperado em ' + nome);
    }
    writeFileSync(pasta + i + '.jpg', Buffer.from(imagem.split(',')[1], 'base64'));
  }
  if (p.falhas.length) throw Error(p.falhas.join('\n'));
} finally { await p.fechar(); }
