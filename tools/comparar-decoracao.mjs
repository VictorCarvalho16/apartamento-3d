// Uso: node tools/comparar-decoracao.mjs pasta-do-projeto pasta-de-saida [largura] [filtro]
import { abrirNavegador } from './navegador.mjs';
import { resolve, join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , raiz = '.', pasta = 'fotos/decoracao59', largura = '1366', filtro = ''] = process.argv;
const video = filtro === 'video';
const vistas = [
  ['vaso-verde', [3.62, .79, 6.62], [3.42, .25, 6.98]],
  ['contraluz', [2.82, 1.25, 3.34], [3.42, 1.26, 2.98]],
  ['xicara', [3.15, .72, 5.6], [3.36, .5, 5.96]],
  ['estante-frontal', [-.825, 1.38, 4.45], [-.825, 1.38, 2.68]],
  ['estante-lateral', [-1.7, 1.4, 3.7], [-.825, 1.38, 2.68]],
  ['sala-frontal', [1.82, 1.16, 4.8], [2.04, .88, 2.93]],
  ['sala-lateral', [.65, 1.05, 3.35], [2.04, 1.1, 2.93]],
  ['varanda-frontal', [3.13, 1, 4.95], [3.25, .8, 3]],
  ['varanda-lateral', [2.62, 1.15, 4.08], [3.35, .94, 3]],
];
mkdirSync(pasta, { recursive: true });
const p = await abrirNavegador(resolve(raiz), 'apartamento', 'alta');
try {
  await p.pedir('Emulation.setDeviceMetricsOverride', { width: 320, height: 180, deviceScaleFactor: 1, mobile: false });
  for (const hora of video ? ['dia'] : ['dia', 'noite']) {
    const fotos = vistas.filter(([nome]) => video ? nome === 'contraluz' : new RegExp(filtro).test(nome + '-' + hora));
    if (!fotos.length) continue;
    const time = await p.js(hora === 'dia' ? '0' : 'casa.dados.momentos.findIndex(m=>m.peso[2]===1)');
    console.log(hora, time);
    await p.js(`(async()=>{
      const {R,loader,cur,dados,target}=casa;
      casa.paused=true;
      target.time=${time};
      casa.st.mode=cur.mode=dados.momentos.map((_,i)=>+(i===target.time));
      for(const {id} of dados.circuitos)cur[id]=target[id]=+(dados.acesas.includes(id)||(target.time>0&&dados.noite.includes(id)));
      casa.st.key=null;
      if(loader){
        const z=loader.rooms.map(r=>r.z);
        for(let i=0;!loader.ready(z);i++){
          if(i>1200)throw Error('Tempo esgotado ao carregar a luz');
          loader.update(z,0,.05,{all:true});
          await new Promise(r=>setTimeout(r,50));
        }
      }
      R.skipFade();
      casa.paused=false;
      await new Promise(requestAnimationFrame);
      casa.paused=true;
      for(let i=0;i<96&&R.envDirty.some(Boolean);i++)R.stepEnv(casa.st);
    })()`);
    for (const [nome, de, alvo] of fotos) {
      const [x,y,z] = alvo.map((v,i)=>v-de[i]), yaw=Math.atan2(x,-z), pitch=Math.atan2(y,Math.hypot(x,z));
      const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
      const cam={p:de,yaw,pitch,fov:.92,x:[ca,0,sa],z:[-sa*cb,-sb,ca*cb],y:[-sa*sb,cb,ca*sb],sx:0,sy:0};
      // A segunda abertura também produz uma foto na resolução da série.
      for (let i = video ? -1 : 0; i < (video ? 48 : 1); i++) {
        const w = i < 0 ? 1366 : Number(largura), h = w === 1366 ? 768 : Math.round(w * 9 / 16);
        const png=await p.js(`(()=>{
          const {R,st}=casa;
          st.time=3+${Math.max(0, i)}/12;
          R.wb=null;
          R.exposure=${time ? 12 : 4};
          R.resize(${w},${h},1);
          R.render(st,${JSON.stringify(cam)});
          if(R.W!==${w}||R.H!==${h})throw Error('Resolução divergente');
          return R.canvas.toDataURL('image/png').split(',')[1];
        })()`);
        const arquivo = video && i >= 0 ? 'quadro-' + String(i).padStart(3, '0') : nome + '-' + hora;
        writeFileSync(join(pasta, arquivo + '.png'), Buffer.from(png, 'base64'));
      }
      console.log(nome);
    }
  }
  if(p.falhas.length) throw Error(p.falhas.join('\n'));
} finally { await p.fechar(); }
