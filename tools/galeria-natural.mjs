// Após gerar os trios, verifica as imagens e cria o comparador local.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const propagacao=process.argv.includes('--propagacao');
const dispersao=process.argv.includes('--dispersao');
const cupula=process.argv.includes('--cupula');
const pasta=cupula?'fotos/cupula60/':dispersao?'fotos/dispersao60/':propagacao?'fotos/propagacao60/':'fotos/natural60/';
for(const comodo of cupula?['sala','quarto']:[...(dispersao?['teto']:[]),'sala','quarto','cozinha','banheiro','jantar','varanda']){
 for(const hora of ['dia','noite']){
  const nome=comodo+'-'+hora+'.png';
  const arquivos=['B','natural','PT'].map(id=>readFileSync(pasta+id+'-'+nome));
  if(!cupula && comodo!=='teto'){
   const origem=dispersao?'fotos/propagacao60/':propagacao?'fotos/natural60/':'fotos/luz60/';
   assert.ok(arquivos[0].equals(readFileSync(origem+(dispersao||propagacao?'natural-':'B-')+nome)));
   if(propagacao||dispersao) assert.ok(arquivos[2].equals(readFileSync(origem+'PT-'+nome)));
  }
  for(const [i,png] of arquivos.entries()){
   assert.equal(png.toString('ascii',1,4),'PNG');
   assert.equal(png.readUInt32BE(16),3840);
   assert.equal(png.readUInt32BE(20),2160);
   assert.equal(png.toString('ascii',png.length-8,png.length-4),'IEND');
   if(i)assert.ok(!png.equals(arquivos[i-1]));
  }
 }
}
let html=readFileSync(new URL('./comparador-luz.html',import.meta.url),'utf8');
if(cupula) html=html.replace('data-estudo="base"','data-estudo="cupula"');
else if(dispersao) html=html.replace('data-estudo="base"','data-estudo="dispersao"');
else if(propagacao) html=html.replaceAll('B natural','Depois · 7 rebatimentos').replaceAll('B atual','Antes · B natural');
writeFileSync(pasta+'index.html',html.replace('data-estudo="base"','data-estudo="natural"'));
