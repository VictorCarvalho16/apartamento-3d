// Uso: node tools/comparar-ferragens.mjs raiz saída [larguras separadas por vírgula] [filtro]
import { abrirNavegador } from './navegador.mjs';
import { resolve, join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , raiz = '.', pasta = 'fotos/ferragens', largura = '1366', filtro = ''] = process.argv;
const larguras = largura.split(',').map(Number), teste = new RegExp(filtro);
if (larguras.some(w => !Number.isInteger(w) || w < 320 || w > 3840)) throw Error('Largura inválida');
const vistas = [
  ['pia-frente', [-4.01, 1.31, 1.74], [-4.65, .94, 1.74], .68],
  ['pia-lado', [-4.48, 1.058, 2.02], [-4.79, 1.01, 1.74], .67],
  ['box-alto', [-3.26, 1.81, 1.06], [-3.65, 2, .62], .53],
  ['box-base', [-3.23, .26, .99], [-3.73, .056, .62], .51],
  ['rack-frente', [.78, .59, 4.25], [.78, .39, 2.92], .89],
  ['rack-lado', [.86, .57, 3.31], [1.34, .405, 2.94], .57],
  ['cozinha-pia', [-3.95, 1.39, 5.91], [-4.61, .94, 5.62], .75],
  ['cozinha-frentes', [-3.77, .96, 3.81], [-4.29, .61, 4.85], .69],
];
mkdirSync(pasta, { recursive: true });
const p = await abrirNavegador(resolve(raiz), 'apartamento', 'alta');
try {
  await p.pedir('Emulation.setDeviceMetricsOverride', { width: 320, height: 180, deviceScaleFactor: 1, mobile: false });
  for (const luz of ['acesa', 'apagada']) {
    const fotos = vistas.filter(([nome]) => teste.test(nome + '-' + luz));
    if (!fotos.length) continue;
    console.log(luz);
    await p.js(`(async()=>{
      const {R,loader,cur,dados,target}=casa;
      casa.paused=true;
      target.time=0;
      casa.st.mode=cur.mode=dados.momentos.map((_,i)=>+(i===0));
      for(const {id} of dados.circuitos)cur[id]=target[id]=+(${luz==='acesa'} && ['sala','cozinha','banheiro'].includes(id));
      casa.st.key=null;
      if(!loader)throw Error('Luz provisória');
      const z=loader.rooms.map(r=>r.z);
      for(let i=0;!loader.ready(z);i++){
        if(i>1200)throw Error('Tempo esgotado ao carregar a luz');
        loader.update(z,0,.05,{all:true});
        await new Promise(r=>setTimeout(r,50));
      }
      R.skipFade();
      casa.paused=false;
      await new Promise(requestAnimationFrame);
      casa.paused=true;
      for(let i=0;i<144&&R.envDirty.some(Boolean);i++)R.stepEnv(casa.st);
    })()`);
    for (const w of larguras) for (const [nome, de, alvo, fov] of fotos) {
      const h = w === 1366 ? 768 : Math.round(w * 9 / 16);
      const destino = larguras.length > 1 ? join(pasta, String(w)) : pasta;
      mkdirSync(destino, { recursive: true });
      const [x,y,z] = alvo.map((v,i)=>v-de[i]), yaw=Math.atan2(x,-z), pitch=Math.atan2(y,Math.hypot(x,z));
      const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
      const cam={p:de,yaw,pitch,fov,x:[ca,0,sa],z:[-sa*cb,-sb,ca*cb],y:[-sa*sb,cb,ca*sb],sx:0,sy:0};
      const png=await p.js(`(()=>{
        const {R,st}=casa;
        st.time=3;
        R.wb=null;
        R.exposure=${/^(box|pia)/.test(nome) ? (luz==='acesa'?7:28) : 4};
        R.resize(${w},${h},1);
        R.render(st,${JSON.stringify(cam)});
        if(R.hdr.w!==${w}||R.hdr.h!==${h}||R.gl.drawingBufferWidth!==${w}||R.gl.drawingBufferHeight!==${h}||R.gl.getError())throw Error('Falha no quadro WebGL');
        return R.canvas.toDataURL('image/png').split(',')[1];
      })()`);
      writeFileSync(join(destino, nome + '-' + luz + '.png'), Buffer.from(png, 'base64'));
      console.log(nome, w, h);
    }
  }
  if (p.falhas.length) throw Error(p.falhas.join('\n'));
} finally { await p.fechar(); }
