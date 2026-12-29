// Transforma as fotos de um material (ex.: Poly Haven, CC0) no par de texturas do motor, em assets/texturas/.
// Uso: node tools/preparar-textura.mjs <pasta> <prefixo> <nome> [contraste] [cinza]
//   cinza: usa só a claridade da foto; para foto colorida, senão a cor dela distorce a tinta do objeto
//   foto mais larga que alta se repete para baixo, sem esticar (a altura precisa caber um número inteiro de vezes)
//   lê <pasta>/<prefixo>_diff.jpg, _nor_gl.jpg e _rough.jpg; grava <nome>-cor.webp e <nome>-rel.webp
//   grava também as versões menores (tools/reduzir-texturas.mjs)
//   cor: relativa à média (0,5 linear = 1x a tinta do objeto). rel: relevo em x e y, aspereza relativa em z
// Usadas hoje: poly_wool_herringbone -> estofado, contraste 1.8 · hessian_230 -> juta, contraste 1 · stretch_poplin -> percal, rough_linen -> linho,
// terry_cloth -> felpa, contraste 1.5 (percal, 3.5) · leather_white -> couro, contraste 1 (estes quatro com cinza)
// Do ambientCG (CC0), com cinza: Marble012 -> marmore, contraste 0.3 · Concrete034 -> cimento, contraste 0.55 · Fabric085 -> trico, contraste 1.8
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';
import { reduzir } from './reduzir-texturas.mjs';

const [pasta, prefixo, nome, contraste = '1', cinza = ''] = process.argv.slice(2);
if (!pasta || !prefixo || !/^[\w-]+$/.test(nome ?? '') || !(Number(contraste) >= 0)) { console.error('Uso: node tools/preparar-textura.mjs <pasta> <prefixo> <nome> [contraste] [cinza]'); process.exit(1); }
const RAIZ = fileURLToPath(new URL('..', import.meta.url)), url = (m) => 'data:image/jpeg;base64,' + readFileSync(join(resolve(pasta), `${prefixo}_${m}.jpg`)).toString('base64');
const fontes = ['diff', 'nor_gl', 'rough'].map(url), nav = await abrirNavegador(RAIZ, 'modelo');
try {
  const r = await nav.js(`(async()=>{
    const ler=async(u)=>{const i=new Image();i.src=u;await i.decode();const c=new OffscreenCanvas(1024,1024),x=c.getContext('2d',{willReadFrequently:true}),h=1024*i.height/i.width;for(let y=0;y<1024;y+=h)x.drawImage(i,0,y,1024,h);return x.getImageData(0,0,1024,1024).data;};
    const lin=(v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},srgb=(v)=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
    const [d,n,a]=await Promise.all(${JSON.stringify(fontes)}.map(ler)),N=1024*1024,m=[0,0,0];let ma=0;
    for(let k=0;k<N;k++){for(let c=0;c<3;c++)m[c]+=lin(d[k*4+c]);ma+=a[k*4];}for(let c=0;c<3;c++)m[c]/=N;ma/=N;
    if(${cinza === 'cinza'}){m.fill(.2126*m[0]+.7152*m[1]+.0722*m[2]);for(let k=0;k<N;k++){const y=srgb(.2126*lin(d[k*4])+.7152*lin(d[k*4+1])+.0722*lin(d[k*4+2]));d[k*4]=d[k*4+1]=d[k*4+2]=y;}}
    const cor=new ImageData(1024,1024),rel=new ImageData(1024,1024);let soma=0;
    for(let k=0;k<N;k++){for(let c=0;c<3;c++){const v=Math.min(1,Math.max(0,.5*(1+${Number(contraste)}*(lin(d[k*4+c])/m[c]-1))));cor.data[k*4+c]=srgb(v);soma+=v;}
      rel.data[k*4]=n[k*4];rel.data[k*4+1]=255-n[k*4+1];rel.data[k*4+2]=Math.round(Math.min(1,.5*a[k*4]/ma)*255);cor.data[k*4+3]=rel.data[k*4+3]=255;} // y invertido: no motor, v cresce para baixo na imagem
    const grava=async(img)=>{const c=new OffscreenCanvas(1024,1024);c.getContext('2d').putImageData(img,0,0);const b=await c.convertToBlob({type:'image/webp',quality:.82}),f=new FileReader();return new Promise((ok)=>{f.onload=()=>ok(f.result.split(',')[1]);f.readAsDataURL(b);});};
    return {cor:await grava(cor),rel:await grava(rel),media:soma/N/3};
  })()`);
  for (const p of ['cor', 'rel']) writeFileSync(join(RAIZ, 'assets/texturas', `${nome}-${p}.webp`), Buffer.from(r[p], 'base64'));
  console.log(`${nome}: gravado, média linear ${r.media.toFixed(3)} (o alvo é 0,500)`);
  await reduzir(nav, [nome]);
} finally { await nav.fechar(); }
