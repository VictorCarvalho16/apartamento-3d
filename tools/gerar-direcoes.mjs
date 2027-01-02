// Após o bake --direcional, reamostra o momento da luz na malha da qualidade Alta.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { abrirPlanta, mestre } from './luz.mjs';
import { buildScene } from '../src/scene.js';
import { deltaVertical, unpackCodes } from '../src/luz.js';

const id = process.argv[2];
const pasta = new URL('../assets/luz/'+id+'/',import.meta.url);
const indice = JSON.parse(readFileSync(new URL('indice.json',pasta)));
const alta = indice.niveis.alta;
const casa = abrirPlanta(id), base = buildScene(casa);
const destino = buildScene(casa,{width:alta.largura,codes:unpackCodes(alta.medidas)});
const dados = readFileSync(mestre(id,'direcoes'));
const origem = new Float32Array(dados.buffer,dados.byteOffset,dados.length/4);
if (base.hash !== indice.cena || destino.hash !== alta.hash || origem.length !== base.atlasW*base.atlasH*8)
  throw Error('Atlas incompatível com as direções calculadas');
const contato = process.argv.includes('--contatos') ? new Float32Array(readFileSync(mestre(id,'contatos')).buffer) : null;
if(contato && contato.length!==base.atlasW*base.atlasH*2) throw Error('Contatos incompatíveis');
const camada = destino.atlasW*destino.atlasH*4;
const pixels = new Uint8ClampedArray(2*camada).fill(128);
for (const [i,p] of destino.patches.entries()) {
  const q = base.patches[i];
  for (let y=0;y<p.h;y++) for (let x=0;x<p.w;x++) {
    const a = x*(q.w-1)/(p.w-1), b = y*(q.h-1)/(p.h-1);
    const dx = a-Math.floor(a), dy = b-Math.floor(b);
    const j = ((q.y+Math.floor(b))*base.atlasW+q.x+Math.floor(a))*8;
    const k = ((p.y+y)*destino.atlasW+p.x+x)*4;
    const ler = (c,buf=origem,passo=8) => {
      const u = j/8*passo+c, v = u+(dy ? base.atlasW*passo : 0);
      const r = dx ? passo : 0;
      return (1-dy)*((1-dx)*buf[u]+dx*buf[u+r])+dy*((1-dx)*buf[v]+dx*buf[v+r]);
    };
    for (let l=0;l<2;l++) {
      pixels[k+l*camada+3]=contato ? 255*ler(l,contato,2) : 0;
      const energia=ler(l*4+3);
      for (let c=0;c<3;c++) pixels[k+l*camada+c]=127.5*(1+ler(l*4+c)/(energia+.0001));
    }
  }
}
if (process.argv.includes('--empacotar')) {
  if (!contato) throw Error('Use --contatos para incluir oclusão e direções');
  deltaVertical(pixels, destino.atlasW, true);
  const comprimido = gzipSync(pixels, {level: 9});
  const hash = createHash('sha256').update(comprimido).digest('hex').slice(0,10);
  const arquivo = 'natural-alta.'+hash+'.bin';
  writeFileSync(new URL(arquivo,pasta),comprimido);
  alta.direcoes = {arquivo, bytes:comprimido.length, deltaVertical:true};
  writeFileSync(new URL('indice.json',pasta),JSON.stringify(indice));
} else writeFileSync(new URL(contato?'natural-alta.bin':'direcoes-alta.bin',pasta),pixels);
console.log(destino.atlasW,destino.atlasH,pixels.length);
