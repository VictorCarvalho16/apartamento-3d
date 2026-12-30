// node tools/testar-fotografia.mjs [--webgl] [--4k | --2k] [--arquivos]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mat4 } from '../src/gl.js';
import { compor, camera, focal, fovVertical } from '../src/fotografia.js';
import { abrirNavegador } from './navegador.mjs';
import { revisar, livre } from './conferir.mjs';

const perto = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' ≠ '+b);
const foto = JSON.parse(readFileSync('visita/fotografia.json')).apartamento;
const {casa} = revisar('apartamento');
for (const v of foto) for (const aspecto of [390/844,1,1366/768,16/9]) for (const variante of ['A','B']) {
  const q = compor(v,variante,aspecto);
  assert(livre(casa,q.p[0],q.p[2]));
  assert(q.mm>=28 && q.mm<=35 && q.p[1]>=1.3 && q.p[1]<=1.5);
  const c = camera(q,aspecto), m = mat4.persp(c.fov,aspecto,.04,60,c.sx,c.sy);
  perto(m[0]*aspecto,m[5]);
  perto(-m[8],-2*q.sx); perto(-m[9],-2*q.sy);
  const vp = mat4.mul(m,mat4.view(c.x,c.y,c.z,c.p));
  function projetar(x,y) {
    const p = c.p.map((t,i)=>t-3*c.z[i]+x*c.x[i]+(i===1?y:0));
    const linha = i => vp[i]*p[0]+vp[i+4]*p[1]+vp[i+8]*p[2]+vp[i+12];
    return [linha(0)/linha(3),linha(1)/linha(3)];
  }
  perto(projetar(.8,1)[0],projetar(.8,-1)[0]);
  perto(projetar(-1,0)[1],projetar(1,0)[1]);
  perto(projetar(0,0)[0],-2*q.sx);
  perto(projetar(0,0)[1],-2*q.sy);
}
for (const mm of [28,30,35]) perto(focal(fovVertical(mm,24),24),mm);
const antiga = JSON.parse(readFileSync('plantas/modelo.json'));
const q = compor(antiga.inicio,'B',1);
assert(camera(q,.5).fov>camera(q,2).fov);
assert.equal(camera(q,1).pitch,0);
assert.notEqual(camera({...q,nivel:false},1).pitch,0);
console.log('48 projeções, poses livres, focais e planta antiga aprovadas.');

if (process.argv.includes('--webgl')) {
  const retrato = process.argv.includes('--2k');
  const tamanho = retrato ? [1152,2048] : process.argv.includes('--4k') ? [3840,2160] : [1920,1080];
  const p = await abrirNavegador(process.cwd(),'apartamento','media');
  try {
    if (retrato) await p.pedir('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1});
    const dados = await p.js(`(async()=>{
      const {cam,R,st,foto,keys}=casa, g=R.gl;
      casa.paused=true;
      document.querySelector('#c').requestPointerLock=null;
      document.querySelector('#enter').click();
      casa.setZoom(2);
      casa.advance(.5);
      const estado=()=>JSON.stringify([cam,casa.zoom]), antes=estado();
      document.querySelector('#fotografar').click();
      if(!foto.ativa || getComputedStyle(document.querySelector('#hud')).display!=='none') throw Error('Entrada');
      const pose=document.querySelector('#pose');
      if(pose.options.length!==7) throw Error('Vistas');
      pose.selectedIndex=1; await pose.onchange();
      keys.add('KeyW'); casa.advance(.04);
      if(antes!==estado()) throw Error('Navegação durante a foto');
      const {capturar}=await import('/src/fotografia.js');
      const [w,h]=${JSON.stringify(tamanho)};
      if (w<h) {
        const painel=document.querySelector('#foto');
        if (innerWidth!==390 || painel.scrollWidth>painel.clientWidth || !foto.camera(w/h).sx)
          throw Error('Composição móvel');
      }
      const c=foto.camera(w/h), previa=[R.W,R.H,R.scale];
      document.querySelector('#grade').click();
      const imagem=capturar(R,st,c,w,h);
      const img=new Image(); img.src=imagem; await img.decode();
      if(previa.join()!==[R.W,R.H,R.scale].join()) throw Error('Restauração do framebuffer');
      document.querySelector('#ocultar').click();
      if(!document.querySelector('#guias').hidden) throw Error('Guias');
      if(capturar(R,st,c,w,h)!==imagem) throw Error('A interface mudou o PNG');
      foto.sair();
      if(foto.ativa || antes!==estado() || keys.size) throw Error('Restauração da visita');
      cam.p=[3.1,1.62,5.4]; cam.yaw=Math.PI/2;
      keys.add('KeyW'); casa.advance(.05);
      if(cam.p[0]<=3.1) throw Error('Movimento não voltou');
      for(let i=0;i<80;i++) casa.advance(.05);
      const pos=cam.p.slice(); casa.collide(pos);
      if(Math.hypot(...pos.map((x,i)=>x-cam.p[i]))>1e-5 || cam.p[0]>3.8) throw Error('Colisão '+cam.p);
      keys.clear();
      R.resize(1920,1080,1);
      const debug=g.getExtension('WEBGL_debug_renderer_info');
      return [img.naturalWidth,img.naturalHeight,casa.level,g.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER),casa.bench(3,1)];
    })()`);
    assert.deepEqual(dados.slice(0,2),tamanho);
    assert.equal(dados[2],'media');
    assert.deepEqual(p.falhas,[]);
    console.log('Modo, PNG, navegação e colisão aprovados. Medição Média 1080p (ms):',dados);
  } finally { await p.fechar(); }
}

if (process.argv.includes('--arquivos')) {
  const {createHash} = await import('node:crypto');
  const {readdirSync} = await import('node:fs');
  const raiz = 'fotos/fotografia/';
  const arquivos = readdirSync(raiz).filter(n => n.endsWith('-main.json'));
  assert(arquivos.length, 'Nenhum trio para conferir');
  for (const arquivo of arquivos) {
    const [id,hora,largura] = arquivo.split('-'), w = +largura;
    const h = ({390:844,1366:768,3840:2160})[w];
    const hashes = new Set();
    let controle;
    for (const variante of ['main','A','B']) {
      const caminho = raiz + [id,hora,w,variante].join('-');
      const meta = JSON.parse(readFileSync(caminho+'.json'));
      controle ??= meta;
      assert.deepEqual(meta.de,controle.de);
      assert.deepEqual(meta.wb,controle.wb);
      assert.deepEqual(meta.luzes,controle.luzes);
      assert.equal(meta.exp,controle.exp);
      assert.equal(meta.luzes.time,hora === 'dia' ? 0 : 2);
      const pose = compor(foto.find(v=>v.id===id),variante,w/h);
      const c = camera(pose,w/h);
      assert.deepEqual(meta.de,c.p);
      if (variante !== 'main') {
        perto(meta.para[1],meta.de[1]);
        perto(meta.fov,c.fov);
        perto(meta.sx,c.sx);
        perto(meta.sy,c.sy);
      } else {
        perto(meta.fov,1.15);
        perto(meta.sx,0);
        perto(meta.sy,0);
      }
      for (const fim of ['.png','-guias.png']) {
        const png = readFileSync(caminho+fim);
        assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
        assert.equal(png.readUInt32BE(16),w);
        assert.equal(png.readUInt32BE(20),h);
        assert.equal(png.subarray(-8,-4).toString(),'IEND');
        hashes.add(createHash('sha256').update(png).digest('hex'));
      }
    }
    assert.equal(hashes.size,6,'Imagens repetidas em '+arquivo);
  }
  console.log(arquivos.length+' trios completos com PNGs originais, guias e fotometria comum.');
}
