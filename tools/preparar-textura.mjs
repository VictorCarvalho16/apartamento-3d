// Transforma as fotos de um material (ex.: Poly Haven, CC0) no par de texturas do motor, em assets/texturas/.
// Uso: node tools/preparar-textura.mjs <pasta> <prefixo> <nome> [contraste]
//   lê <pasta>/<prefixo>_diff.jpg, _nor_gl.jpg e _rough.jpg; grava <nome>-cor.webp e <nome>-rel.webp
//   cor: relativa à média (0,5 linear = 1x a tinta do objeto). rel: relevo em x e y, aspereza relativa em z
// Usadas hoje: poly_wool_herringbone -> estofado, contraste 1.8 · hessian_230 -> juta, contraste 1
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const [pasta, prefixo, nome, contraste = '1'] = process.argv.slice(2);
if (!pasta || !prefixo || !/^[\w-]+$/.test(nome ?? '') || !(Number(contraste) >= 0)) { console.error('Uso: node tools/preparar-textura.mjs <pasta> <prefixo> <nome> [contraste]'); process.exit(1); }
const RAIZ = fileURLToPath(new URL('..', import.meta.url)), url = (m) => 'data:image/jpeg;base64,' + readFileSync(join(resolve(pasta), `${prefixo}_${m}.jpg`)).toString('base64');
const fontes = ['diff', 'nor_gl', 'rough'].map(url), nav = await abrirNavegador(RAIZ, 'modelo');
try {
  const r = await nav.js(`(async()=>{
    const ler=async(u)=>{const i=new Image();i.src=u;await i.decode();const c=new OffscreenCanvas(1024,1024),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,1024,1024);return x.getImageData(0,0,1024,1024).data;};
    const lin=(v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},srgb=(v)=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
    const [d,n,a]=await Promise.all(${JSON.stringify(fontes)}.map(ler)),N=1024*1024,m=[0,0,0];let ma=0;
    for(let k=0;k<N;k++){for(let c=0;c<3;c++)m[c]+=lin(d[k*4+c]);ma+=a[k*4];}for(let c=0;c<3;c++)m[c]/=N;ma/=N;
    const cor=new ImageData(1024,1024),rel=new ImageData(1024,1024);let soma=0;
    for(let k=0;k<N;k++){for(let c=0;c<3;c++){const v=Math.min(1,Math.max(0,.5*(1+${Number(contraste)}*(lin(d[k*4+c])/m[c]-1))));cor.data[k*4+c]=srgb(v);soma+=v;}
      rel.data[k*4]=n[k*4];rel.data[k*4+1]=255-n[k*4+1];rel.data[k*4+2]=Math.round(Math.min(1,.5*a[k*4]/ma)*255);cor.data[k*4+3]=rel.data[k*4+3]=255;} // y invertido: no motor, v cresce para baixo na imagem
    const grava=async(img)=>{const c=new OffscreenCanvas(1024,1024);c.getContext('2d').putImageData(img,0,0);const b=await c.convertToBlob({type:'image/webp',quality:.82}),f=new FileReader();return new Promise((ok)=>{f.onload=()=>ok(f.result.split(',')[1]);f.readAsDataURL(b);});};
    return {cor:await grava(cor),rel:await grava(rel),media:soma/N/3};
  })()`);
  for (const p of ['cor', 'rel']) writeFileSync(join(RAIZ, 'assets/texturas', `${nome}-${p}.webp`), Buffer.from(r[p], 'base64'));
  console.log(`${nome}: gravado, média linear ${r.media.toFixed(3)} (o alvo é 0,500)`);
} finally { await nav.fechar(); }
