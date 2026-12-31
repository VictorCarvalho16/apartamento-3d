// Projeção, chão livre e controle do buffer, sem abrir o navegador.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { abrirPlanta } from './luz.mjs';
import { livre } from './conferir.mjs';
import { countPatches } from '../src/scene.js';
import { mat4 } from '../src/gl.js';
import { cameraFoto, enquadramento, capturarPNG } from '../src/fotografia.js';

const vistas = JSON.parse(readFileSync(new URL('../plantas/fotografias/vistas.json', import.meta.url)));
function projetar(c, aspecto) {
  const a = Math.cos(c.yaw), b = Math.sin(c.yaw);
  const view = mat4.view([a,0,b],[0,1,0],[-b,0,a],c.p);
  const vp = mat4.mul(mat4.persp(c.fov,aspecto,.04,60,c.sx,c.sy),view);
  return ([x,y,z]) => {
    const linha = i => vp[i]*x + vp[i+4]*y + vp[i+8]*z + vp[i+12];
    return [.5+.5*linha(0)/linha(3),.5-.5*linha(1)/linha(3),linha(3)];
  };
}
let testes = 0;
for (const [id, lista] of Object.entries(vistas)) {
  const casa = abrirPlanta(id);
  countPatches(casa);
  const sofa = casa.malha.patches.filter(p=>casa.partes[p.part]?.item.id==='sofa');
  for (const vista of lista) for (const [w,h] of [[320,568],[360,800],[390,844],[844,390],[1366,768],[3840,2160]]) {
    const aspecto = w/h;
    for (const modo of ['A','B']) {
      const v = enquadramento(vista,aspecto,modo);
      assert.ok(livre(casa,...v.em,.201),vista.id+' sem folga');
      const c = cameraFoto(v,aspecto), [x,y,z] = c.p, ponto = projetar(c,aspecto);
      const zona = casa.zones[casa.zoneAt(c.p)].id;
      assert.equal(zona,vista.comodo ?? vista.id);
      const frente = [x+Math.sin(c.yaw),y,z-Math.cos(c.yaw)];
      const [u,t] = ponto(frente);
      assert.ok(Math.abs(u-(.5-c.sx))<1e-5 && Math.abs(t-(.5+c.sy))<1e-5);
      const inferior = ponto([frente[0]+.1,0,frente[2]]);
      const superior = ponto([frente[0]+.1,2.1,frente[2]]);
      assert.ok(Math.abs(inferior[0]-superior[0])*w < .001);
      if (id==='apartamento' && vista.id==='jantar' && modo==='B') {
        // As duas cúpulas não devem se sobrepor, mesmo em retrato.
        const intervalos = ['pendente-1','pendente-2'].map(nome=>{
          let min=Infinity,max=-Infinity;
          for (const p of casa.malha.patches) if(casa.partes[p.part]?.item.id===nome) {
            for (let i=0;i<p.P.length;i+=3) {
              const [u]=ponto([p.P[i],p.P[i+1],p.P[i+2]]);
              min=Math.min(min,u); max=Math.max(max,u);
            }
          }
          assert.ok(min>0 && max<1 && min<max, nome+' fora do quadro');
          return [min,max];
        }).sort((a,b)=>a[0]-b[0]);
        assert.ok(intervalos[1][0]>intervalos[0][1], 'Pendentes sobrepostos em '+w+'×'+h);
      }
      if (id==='apartamento' && vista.id==='sala') {
        if (modo==='B') {
          assert.ok(sofa.length);
          const limites = [1,1,0,0];
          for (const {P} of sofa) for (let i=0;i<P.length;i+=3) {
            const [u,v,d] = ponto([P[i],P[i+1],P[i+2]]);
            assert.ok(d>.04);
            limites[0]=Math.min(limites[0],u); limites[1]=Math.min(limites[1],v);
            limites[2]=Math.max(limites[2],u); limites[3]=Math.max(limites[3],v);
          }
          assert.ok(limites.every(n=>n>=.02 && n<=.98), 'Sofá junto à borda em '+w+'×'+h+' '+limites);
          console.log(w+'×'+h+' · limites do sofá em %',limites.map(x=>+(100*x).toFixed(1)));
        }
        // Pontos da planta dentro do quadro. A leitura e oclusão exigem revisão visual.
        for (const [nome,alvo] of [['assento',[1.25,.48,6.51]],['piso',[1.7,0,5.9]],['passagem',[2.4,1.2,5.48]]]) {
          const [i,j,d] = ponto(alvo);
          assert.ok(d>.04 && i>0 && i<1 && j>0 && j<1,modo+' '+w+' '+nome+' '+[i,j]);
        }
      }
      testes++;
    }
  }
}
const semDeslocamento = mat4.persp(1.15,16/9,.04,60);
assert.deepEqual(semDeslocamento,mat4.persp(1.15,16/9,.04,60,0,0));
for (const mm of [24,28,32,35]) {
  const v = {em:[0,0],altura:1.4,giro:180,mm,dx:3,dy:-4};
  const c = cameraFoto(v,16/9);
  const livre = cameraFoto(v,16/9,false);
  assert.equal(livre.sx,0);
  assert.equal(livre.sy,0);
  assert.ok(Math.abs(Math.tan(livre.yaw)*mm-v.dx)<1e-8);
  assert.ok(Math.abs(Math.tan(livre.pitch)*Math.hypot(mm,v.dx)-v.dy)<1e-8);
  assert.ok(Math.abs(Math.tan(c.fov/2)*2*mm-20.25)<1e-8);
  const [x,y] = projetar(c,16/9)([3/mm,1.4-4/mm,-1]);
  assert.ok(Math.abs(x-.5)<1e-6 && Math.abs(y-.5)<1e-6);
}
// Um dispositivo que reduz o buffer não pode entregar uma falsa foto 4K.
const R = {
  W:800,H:600,scale:.8,render(){},
  resize(w,h,k){this.W=w;this.H=h;this.scale=k;this.hdr={w,h};},
  gl:{drawingBufferWidth:1920,drawingBufferHeight:1080},
};
assert.throws(()=>capturarPNG(R,{},{}),/nativa/);
assert.deepEqual([R.W,R.H,R.scale],[800,600,.8]);
// A captura deve devolver os alvos anteriores inclusive na falha do codificador.
let gravou = false;
Object.assign(R.gl, {drawingBufferWidth:3840,drawingBufferHeight:2160,
  isContextLost:()=>false, NO_ERROR:0, getError:()=>0});
R.canvas = { toBlob(f,tipo) {
  assert.deepEqual([R.W,R.H,R.scale,tipo],[3840,2160,1,'image/png']);
  gravou=true;
  queueMicrotask(()=>f(null));
} };
assert.throws(()=>capturarPNG(R,{},{},3840,2160,()=>false),/iluminação/);
assert.equal(gravou,false);
await assert.rejects(capturarPNG(R,{},{}),/gravar/);
assert.equal(gravou,true);
assert.deepEqual([R.W,R.H,R.scale],[800,600,.8]);
console.log(testes+' projeções conferidas. Quatro lentes e recusa de buffer reduzido passaram.');

if (process.argv.includes('--navegador')) {
  const { abrirNavegador } = await import('./navegador.mjs');
  const p = await abrirNavegador(process.cwd(),'apartamento','alta');
  try {
    for (const [width,height] of [[390,844],[1366,768]]) {
      await p.pedir('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      const r = await p.js(`(async()=>{
        const c=window.casa, $=s=>document.querySelector(s);
        const tick=()=>new Promise(requestAnimationFrame);
        $('#c').requestPointerLock=null;
        $('#enter').click();
        c.setZoom(2.3);
        await tick();
        const dados=()=>JSON.stringify([c.cam.p,c.cam.pitch,c.cam.yaw,c.cam.fov,c.zoom,c.zoomAlvo,c.cur,c.target,c.R.exposure,c.R.wb]);
        const inicio=dados();
        await c.foto.entrar();
        const lista=$('#vistaFoto');
        const poses=[];
        const hora=$('#horaFoto');
        hora.selectedIndex=2;
        hora.dispatchEvent(new Event('change'));
        c.setZoom(1);
        for(let i=1;i<lista.length;i++){
          lista.selectedIndex=i; lista.dispatchEvent(new Event('change'));
          await tick();
          const pos=c.cam.p.slice(); c.collide(pos);
          if(pos.some((x,k)=>x!==c.cam.p[k]))throw Error('Colisão em '+lista.value);
          poses.push([lista.value,c.cam.pitch,c.cam.fov]);
        }
        // Observa o mesmo Blob que o botão baixaria, sem gravar na pasta de downloads.
        if (innerWidth===1366) {
          lista.selectedIndex=1; lista.dispatchEvent(new Event('change'));
          $('#gradeFoto').click();
          $('#quadroFoto').click();
          const limite=performance.now()+60000;
          const original=HTMLAnchorElement.prototype.click;
          let arquivo;
          try {
            HTMLAnchorElement.prototype.click=function(){ arquivo=fetch(this.href).then(r=>r.blob()); };
            while(!arquivo && performance.now()<limite) {
              await tick();
              if(!c.loader?.ready(c.R.need) || c.cur.mode[2]!==1) continue;
              await $('#salvarFoto').onclick();
              const msg=$('#avisoFoto').textContent;
              if(!arquivo && !msg.includes('Aguarde'))throw Error(msg);
            }
            if(!arquivo)throw Error('Tempo esgotado ao exportar a sala');
            const blob=await arquivo;
            if(blob.type!=='image/png')throw Error('Formato incorreto');
            const bitmap=await createImageBitmap(blob);
            if(bitmap.width!==3840 || bitmap.height!==2160)throw Error('Resolução incorreta');
            bitmap.close();
            window.png54=await new Promise((ok,erro)=>{
              const leitor=new FileReader();
              leitor.onload=()=>ok(leitor.result.split(',')[1]);
              leitor.onerror=()=>erro(leitor.error);
              leitor.readAsDataURL(blob);
            });
          } finally { HTMLAnchorElement.prototype.click=original; }
        }
        dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));
        return [inicio,dados(),poses,c.foto.ativa];
      })()`);
      assert.equal(r[0],r[1],'A visita mudou');
      assert.equal(r[2].length,6);
      assert.ok(r[2].every(([,pitch])=>pitch===0));
      assert.equal(r[3],false);
      if (width===1366) {
        const n=await p.js('window.png54.length'), partes=[];
        for(let i=0;i<n;i+=4000000) partes.push(Buffer.from(await p.js('window.png54.slice('+i+','+(i+4000000)+')'),'base64'));
        mkdirSync('fotos/revisao54',{recursive:true});
        writeFileSync('fotos/revisao54/exportacao-sala-noite.png',Buffer.concat(partes));
      }
    }
    assert.deepEqual(p.falhas,[]);
    console.log('A foto preservou a câmera e o zoom em transição nas duas telas.');
  } finally { await p.fechar(); }
}
