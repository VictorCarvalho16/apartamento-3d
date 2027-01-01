// Grava assets/texturas/copas.webp e a versão menor a partir do .pgm de tools/preparar-copas.py.
// Uso: node tools/preparar-copas.mjs <arquivo.pgm> [qualidade de 0 a 1]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const [arquivo, q = '0.72'] = process.argv.slice(2); if (!arquivo) { console.error('Uso: node tools/preparar-copas.mjs <arquivo.pgm> [qualidade]'); process.exit(1); }
const RAIZ = fileURLToPath(new URL('..', import.meta.url)), b = readFileSync(arquivo), m = /^P5\n(\d+) (\d+)\n255\n/.exec(b.toString('latin1', 0, 40)), [w, h] = [Number(m[1]), Number(m[2])], nav = await abrirNavegador(RAIZ, 'modelo');
try {
  const r = await nav.js(`(async()=>{const d=Uint8Array.from(atob('${b.subarray(m[0].length).toString('base64')}'),(c)=>c.charCodeAt(0)),im=new ImageData(${w},${h});
    for(let i=0;i<d.length;i++){im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=d[i];im.data[i*4+3]=255;}
    const a=new OffscreenCanvas(${w},${h});a.getContext('2d').putImageData(im,0,0);const s=[];
    for(const k of [1,2]){const c=new OffscreenCanvas(${w}/k,${h}/k),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(a,0,0,${w}/k,${h}/k);const f=new FileReader();f.readAsDataURL(await c.convertToBlob({type:'image/webp',quality:${Number(q)}}));await new Promise((ok)=>f.onload=ok);s.push(f.result.split(',')[1]);}
    return s;})()`);
  for (const [i, n] of ['copas', 'copas-512'].entries()) { const x = Buffer.from(r[i], 'base64'); writeFileSync(join(RAIZ, 'assets/texturas', `${n}.webp`), x); console.log(`${n}.webp: ${Math.round(x.length / 1024)} KB`); }
} finally { await nav.fechar(); }
