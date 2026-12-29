// node tools/comparar-paisagem-cor.mjs --base /copia/da/main
// node tools/comparar-paisagem-cor.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, fotografar } from './navegador.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const antes = process.argv[2] === '--base';
const pasta = join(raiz, 'fotos/paisagem-cor');
mkdirSync(pasta, { recursive: true });
const curvas = antes ? ['atual'] : (await import('../src/shaders.js')).TRATAMENTOS;
if (!antes) assert.deepEqual(curvas, ['atual', 'agx', 'aces']);
const vistas = {
  varanda: [[2.9,1.6,4.8], [9,1.3,4.6]],
  lateral: [[2.8,1.6,6.7], [6,1.3,2.6]],
  sala: [[-1.6,1.6,4.9], [3.6,1.2,4.9], [0,.45,1,1]],
  cama: [[1.9,1.6,1.9], [-.3,.6,-1.2], [.1,.45,.75,.95]],
  perto: [[1.2,1.35,-.2], [-.2,.62,-1.4], [0,.35,.9,1]],
  sofa: [[.2,1.4,4.9], [.9,.5,6.7], [0,.3,1,1]],
  estar: [[-1.45,1.6,6.5], [1.2,.9,4.2]],
};
const base = join(pasta,'referencia.json');
const ref = antes ? {} : JSON.parse(readFileSync(base));
const resultados = {};
const p = await abrirNavegador(antes ? resolve(process.argv[3]) : raiz, 'apartamento', 'alta');
try {
  if (!antes) assert.equal(await p.js('casa.R.tratamento'), 'aces', 'A visita deve abrir com ACES recalibrado');
  await p.pedir('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  for (const [time,hora] of ['dia','tarde','noite'].entries()) {
    const luzes = await p.js(`(() => {
      const d=casa.dados, ativas=new Set([...d.acesas,...(${time}===2?d.noite:[])]);
      return {time:${time},...Object.fromEntries(d.circuitos.map(l=>[l.id,Number(ativas.has(l.id))]))};
    })()`);
    for (const [nome,[de,para,reg]] of Object.entries(vistas)) {
      if (antes && !['varanda','lateral','sala'].includes(nome)) continue;
      const [x,y,z]=para.map((v,i)=>v-de[i]), id=nome+'-'+hora;
      await fotografar(p.js,{de,yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z))},luzes);
      const entrada=await p.js('({exp:casa.R.exposure,wb:Array.from(casa.R.wb ?? casa.R.alvoBranco() ?? [1,1,1])})');
      if (antes) ref[id]=entrada;
      const luz=ref[id] ?? entrada;
      const fotos=new Set();
      for (const curva of curvas) {
        const captura=await p.js(`(() => {
          const {R,st,cam}=casa, canvas=document.querySelector('#c'), luz=${JSON.stringify(luz)};
          const orig=[R.exposure,R.wb,R.tratamento];
          try {
            R.exposure=luz.exp; R.wb=luz.wb; R.tratamento='${curva}';
            R.render(st,cam);
            const aux=document.createElement('canvas'); aux.width=960; aux.height=600;
            const ctx=aux.getContext('2d'); ctx.drawImage(canvas,0,0,960,600);
            const [a,b,c,d]=${JSON.stringify(reg??[0,0,1,1])};
            const dados=ctx.getImageData(a*960,b*600,(c-a)*960,(d-b)*600).data;
            let brancos=0;
            for(let i=0;i<dados.length;i+=4) if(Math.min(dados[i],dados[i+1],dados[i+2])>=250) brancos++;
            return {foto:canvas.toDataURL('image/jpeg',.96),exp:R.exposure,estouro:400*brancos/dados.length};
          } finally { [R.exposure,R.wb,R.tratamento]=orig; }
        })()`);
        assert.equal(captura.exp,luz.exp);
        assert.ok(captura.foto.length>5000);
        const chave=id+'-'+(antes?'antes':curva);
        fotos.add(captura.foto);
        writeFileSync(join(pasta,chave+'.jpg'),Buffer.from(captura.foto.split(',')[1],'base64'));
        resultados[chave]={...luz,estouro:captura.estouro};
        if (!antes && reg && !time && captura.estouro>.5) {
          console.error(chave,'acima de 0,5% de brancos estourados',captura.estouro);
          process.exitCode=1;
        }
      }
      assert.equal(fotos.size,curvas.length,'Curvas iguais em '+id);
      console.log(id,'exposição',luz.exp.toFixed(3));
    }
  }
  assert.deepEqual(p.falhas,[]);
  writeFileSync(antes?base:join(pasta,'medidas.json'),JSON.stringify(antes?ref:resultados,null,2));


  // Folhas estáticas e comparador portátil. Nenhuma correção de cor sobre as capturas.
  if (!antes) {
    const dados={};
    const ler=chave=>readFileSync(join(pasta,chave+'.jpg')).toString('base64');
    for(const chave of Object.keys(resultados)) dados[chave]=ler(chave);
    for(const id of Object.keys(ref)) dados[id+'-antes']=ler(id+'-antes');
    const modelo=readFileSync(join(raiz,'tools/comparador-paisagem-cor.html'),'utf8');
    writeFileSync(join(pasta,'comparar.html'),modelo.replace('/*FOTOS*/{}',JSON.stringify(dados)));
    for (const cidade of [true,false]) {
      const nomes=cidade?['Antes','Depois']:['ACES original','AgX','ACES recalibrado'];
      const codigos=cidade?['antes','atual']:curvas;
      const vista=cidade?'varanda':'estar';
      const lista=['dia','tarde','noite'].flatMap(h=>codigos.map(t=>dados[vista+'-'+h+'-'+t]));
      const foto=await folha(lista,nomes);
      writeFileSync(join(pasta,cidade?'paisagem.jpg':'tratamentos.jpg'),Buffer.from(foto.split(',')[1],'base64'));
    }
  }

} finally { await p.fechar(); }

async function folha(lista,nomes) {
  return p.js(`(async()=>{
    const c=document.createElement('canvas'), x=c.getContext('2d');
    const titulos=${JSON.stringify(nomes)}, arquivos=${JSON.stringify(lista)};
    const n=titulos.length, w=n===2?960:720,h=w*5/8,m=16;
    c.width=n*(w+m)+m;c.height=3*(h+58)+m;
    x.fillStyle='#f5f3ed';x.fillRect(0,0,c.width,c.height);
    for(let i=0;i<arquivos.length;i++){
      const img=new Image();img.src='data:image/jpeg;base64,'+arquivos[i];await img.decode();
      const coluna=i%n,linha=Math.floor(i/n),esq=m+coluna*(w+m),topo=linha*(h+58);
      x.fillStyle='#234736';x.font='500 22px system-ui';
      x.fillText(['Dia','Entardecer','Noite'][linha]+'   /   '+titulos[coluna],esq,topo+37);
      x.drawImage(img,esq,topo+58,w,h);
    }
    return c.toDataURL('image/jpeg',.95);
  })()`);
}
