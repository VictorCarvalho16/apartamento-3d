import { iluminar } from './luz-fotografia.mjs';
// Na raiz: node tools/comparar-fotografia.mjs [sala,quarto] [dia,noite] [1366,390,3840]
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { compor, camera } from '../src/fotografia.js';

const pasta = 'fotos/fotografia';
const vistas = JSON.parse(readFileSync('visita/fotografia.json')).apartamento;
const filtrar = (itens, i) => {
  const lista = process.argv[i]?.split(',') ?? itens;
  assert(lista.every(x => itens.includes(x)), 'Filtro inválido: ' + lista);
  return lista;
};
const ids = filtrar(vistas.map(v => v.id),2);
const horas = filtrar(['dia','noite'],3);
const larguras = filtrar(['1366','390','3840'],4);
mkdirSync(pasta,{recursive:true});
copyFileSync('tools/comparador-fotografia.html',pasta+'/index.html');
const p = await abrirNavegador(process.cwd(),'apartamento','alta');
try {
  console.log(await p.js(`(async()=>{
    casa.paused=true;
    const {R,loader}=casa, g=R.gl;
    if(!R.natural60 || !R.contato60 || !R.momentos || casa.level!=='alta') throw Error('Falta luz final na Alta');
    window.capturar=(await import('/src/fotografia.js')).capturar;
    const zonas=loader.rooms.map(r=>r.z);
    for(let i=0;!loader.ready(zonas);i++){
      if(loader.error || i>1500) throw Error(loader.error || 'Atlas incompleto');
      loader.update(zonas,0,.05,{all:true});
      await new Promise(r=>setTimeout(r,50));
    }
    R.skipFade();
    const debug=g.getExtension('WEBGL_debug_renderer_info');
    return [navigator.userAgent,g.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER)];
  })()`));
  for (const hora of horas) {
    const luzes = await iluminar(p.js,hora);
    await p.js(`(()=>{
      const {R}=casa;
      for(let i=0;i<96 && R.envDirty.some(Boolean);i++) R.stepEnv(casa.st);
    })()`);
    for (const id of ids) for (const largura of larguras) {
      const w = +largura, h = ({1366:768,390:844,3840:2160})[w], aspecto = w/h;
      if (process.argv.includes('--continuar') && ['main','A','B'].every(nome =>
        ['.json','.png','-guias.png'].every(ext => existsSync(pasta+'/'+[id,hora,w,nome].join('-')+ext)))) continue;
      const vista = vistas.find(v=>v.id===id);
      const a = compor(vista,'A',aspecto), b = compor(vista,'B',aspecto);
      // Mesma pose e FOV vertical da câmera livre da main, sem deslocamento.
      const base = {...camera({...a,nivel:false,sy:0},aspecto),fov:1.15};
      console.log(id,hora,w,'medindo a luz');
      // Permite manter a fotometria de uma série em paisagem também no UHD.
      // Só a exposição e o branco são reutilizados. Cada pixel é desenhado de novo.
      let luz;
      if (w === 3840 && process.argv.includes('--mesma-luz')) {
        const ref = JSON.parse(readFileSync(pasta+'/'+id+'-'+hora+'-1366-main.json'));
        assert.deepEqual(ref.de,base.p);
        assert.deepEqual(ref.para,base.p.map((x,i)=>x-base.z[i]));
        assert.deepEqual(ref.luzes,luzes);
        luz = {exp:ref.exp,wb:ref.wb};
        await p.js(`Object.assign(casa.R,{exposure:${luz.exp},wb:${JSON.stringify(luz.wb)}}),1`);
      } else luz = await p.js(`(async()=>{
        const {R,st}=casa, cam=${JSON.stringify(base)}, ponto=cam.p.slice();
        casa.collide(ponto);
        if(ponto.some((x,i)=>Math.abs(x-cam.p[i])>1e-6)) throw Error('Câmera em colisão');
        R.resize(${w},${h},1);
        for(let i=0;i<6;i++){
          R.render(st,cam);
          await new Promise(requestAnimationFrame);
          for(let j=0;j<12;j++) casa.advance(.08);
        }
        return {exp:R.exposure,wb:Array.from(R.wb ?? [1,1,1])};
      })()`);
      for (const [nome,c] of Object.entries({main:base,A:camera(a,aspecto),B:camera(b,aspecto)})) {
        const arquivo = pasta+'/'+[id,hora,w,nome].join('-');
        const png = await p.js(`capturar(casa.R,casa.st,${JSON.stringify(c)},${w},${h})`);
        const bytes = Buffer.from(png.split(',')[1],'base64');
        assert.equal(bytes.readUInt32BE(16),w);
        assert.equal(bytes.readUInt32BE(20),h);
        writeFileSync(arquivo+'.png',bytes);
        const guias = await p.js(`(()=>{
          const tela=document.createElement('canvas'), ctx=tela.getContext('2d');
          tela.width=${w}; tela.height=${h};
          return (async()=>{
            const img=new Image(); img.src=${JSON.stringify(png)};
            await img.decode(); ctx.drawImage(img,0,0);
            for(let i=1;i<24;i++){
              ctx.fillStyle=i%8?'#ffffff80':'#ffbd49';
              ctx.fillRect(Math.round(i*tela.width/24),0,Math.ceil(tela.width/2000),tela.height);
            }
            return tela.toDataURL();
          })();
        })()`);
        writeFileSync(arquivo+'-guias.png',Buffer.from(guias.split(',')[1],'base64'));
        const para=c.p.map((x,i)=>x-c.z[i]);
        writeFileSync(arquivo+'.json',JSON.stringify({...luz,luzes,de:c.p,para,w,h,fov:c.fov,sx:c.sx,sy:c.sy}));
        console.log(arquivo);
      }
    }
  }
  assert.deepEqual(p.falhas,[]);
} finally { await p.fechar(); }
