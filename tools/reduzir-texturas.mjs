// Gera as versões menores das fotos de materiais, a partir das de 1024 em assets/texturas/: 512 para a Média e a Baixa, 256 para a Mínima.
// Uso: node tools/reduzir-texturas.mjs [nome ...]     sem nomes, refaz todas
//   grava <nome>-cor-<lado>.webp e <nome>-rel-<lado>.webp; tools/preparar-textura.mjs já chama isto
//   cada ponto é a média do bloco que ele cobre, como no mipmap que o motor tirava da foto de 1024: a cor em luz linear, o relevo direto
//   as fotos do céu não entram: são uns 200 KB, e a Média precisa delas inteiras
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), PASTA = join(RAIZ, 'assets/texturas'), LADOS = [512, 256];

export async function reduzir(nav, nomes) {
  for (const nome of nomes) {
    const r = await nav.js(`(async()=>{
      const lin=(v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},srgb=(v)=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
      const out={};
      for(const p of ['cor','rel']){
        const b=await createImageBitmap(await (await fetch('/assets/texturas/${nome}-'+p+'.webp',{cache:'no-store'})).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),W=b.width;
        const x=new OffscreenCanvas(W,W).getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);const d=x.getImageData(0,0,W,W).data;
        for(const lado of ${JSON.stringify(LADOS)}){
          const f=W/lado,img=new ImageData(lado,lado);
          for(let v=0;v<lado;v++)for(let u=0;u<lado;u++){for(let c=0;c<3;c++){let s=0;for(let j=0;j<f;j++)for(let i=0;i<f;i++){const a=d[((v*f+j)*W+u*f+i)*4+c];s+=p==='cor'?lin(a):a;}s/=f*f;img.data[(v*lado+u)*4+c]=p==='cor'?srgb(s):Math.round(s);}img.data[(v*lado+u)*4+3]=255;}
          const k=new OffscreenCanvas(lado,lado);k.getContext('2d').putImageData(img,0,0);const w=await k.convertToBlob({type:'image/webp',quality:.9}),l=new FileReader();
          out[p+'-'+lado]=await new Promise((ok)=>{l.onload=()=>ok(l.result.split(',')[1]);l.readAsDataURL(w);});
        }
      }
      return out;
    })()`);
    const kb = Object.entries(r).map(([k, v]) => { const dados = Buffer.from(v, 'base64'); writeFileSync(join(PASTA, `${nome}-${k}.webp`), dados); return `${k} ${(dados.length / 1024).toFixed(0)} KB`; });
    console.log(`${nome}: ${kb.join(', ')}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const todas = readdirSync(PASTA).flatMap((a) => /^(.+)-cor\.webp$/.exec(a)?.[1] ?? []), pedidas = process.argv.slice(2), falta = pedidas.filter((n) => !todas.includes(n));
  if (falta.length) { console.error(`Não há foto de ${falta.join(', ')}. Tem: ${todas.join(', ')}`); process.exit(1); }
  const nav = await abrirNavegador(RAIZ, 'modelo'); try { await reduzir(nav, pedidas.length ? pedidas : todas); } finally { await nav.fechar(); }
}
