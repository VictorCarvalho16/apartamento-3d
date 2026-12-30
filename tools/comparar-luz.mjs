// node tools/comparar-luz.mjs antes [raiz da referência]
// Na cópia de teste, rode node tools/bake.mjs apartamento --direcional
// e node tools/gerar-direcoes.mjs apartamento. Depois, na raiz original,
// node tools/comparar-luz.mjs comparar /caminho/da/copia
// Para a B natural, na cópia: node tools/bake.mjs apartamento --contatos
// e node tools/gerar-direcoes.mjs apartamento --contatos. Na raiz original:
// node tools/comparar-luz.mjs natural /caminho/da/copia
// Para propagação, refaça o bake --direcional --propagacao na cópia com
// os mesmos contatos. Gere as direções --contatos e use o modo propagacao.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { abrirNavegador, fotografar } from './navegador.mjs';

const poses = {
  sala: [[-.76,1.12,4.66],[.85,.48,6.55]],
  quarto: [[1.9,1.54,1.8],[-.3,.61,-1.2]],
  cozinha: [[-3.63,1.48,4.85],[-4.65,.92,5.52]],
  banheiro: [[-3.61,1.47,2.03],[-4.86,.99,1.7]],
  jantar: [[-.93,1.04,3.86],[-2.57,.54,5.38]],
  varanda: [[2.95,1.35,4.19],[3.22,.76,6.48]],
};
const pasta = resolve('fotos/luz60');
mkdirSync(pasta,{recursive:true});
const [modo,raiz='.'] = process.argv.slice(2);
const antes = modo === 'antes';
const propagacao = modo === 'propagacao';
// Use teto-antes com o atlas de sete rebatimentos antes de recalcular
// --direcional --dispersao. Depois use dispersao com o atlas novo.
const tetoAntes = modo === 'teto-antes', dispersao = modo === 'dispersao';
if (tetoAntes || dispersao) poses.teto = [[.9,1.25,4.48],[-.45,2.16,6.87]];
// cupula-antes usa o atlas --dispersao. cupula usa --penumbra.
// A referência correspondente é gerada por referencia-cycles.py com --cupula.
const cupulaAntes = modo === 'cupula-antes', cupula = cupulaAntes || modo === 'cupula';
const proximas = {
  sala: [[-.05,1.47,5.68],[-.68,1.57,6.82]],
  quarto: [[.53,.93,-1.41],[1.05,.94,-2.17]],
};
const natural = cupula || tetoAntes || dispersao || propagacao || modo === 'natural';
assert.ok(antes || natural || modo === 'comparar', 'Use antes, comparar, natural, propagacao, teto-antes, dispersao, cupula-antes ou cupula');
const destino = cupula ? resolve("fotos/cupula60") : tetoAntes || dispersao ? resolve("fotos/dispersao60") : propagacao ? resolve("fotos/propagacao60") : natural ? resolve('fotos/natural60') : pasta;
mkdirSync(destino,{recursive:true});
const p = await abrirNavegador(resolve(raiz),'apartamento','alta');
try {
  await p.pedir('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  if (!antes) await p.js(`(async()=>{
    if(casa.R.momentos && ${natural}) return;
    const r=await fetch('assets/luz/apartamento/${natural?'natural':'direcoes'}-alta.bin');
    if(!r.ok) throw Error('Falta o atlas direcional');
    casa.R.direcoes(new Uint8Array(await r.arrayBuffer()));
  })()`);
  for (const time of [0,2]) for (const [id,[de,para]] of Object.entries(cupula ? proximas : poses)) {
    if(tetoAntes && id!=='teto') continue;
    const [x,y,z] = para.map((v,i)=>v-de[i]), l=time/2;
    const nome = id+'-'+(time?'noite':'dia'), ref = (cupula||id==='teto'?destino:pasta)+'/'+nome+'.json';
    const luzes = {time,sala:l,jantar:l,luminaria:l,abajures:l,cozinha:l,banheiro:1,'tv-sala':0};
    await p.js('casa.R.contato60=false');
    await fotografar(p.js,{de,yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z))},luzes);
    if(tetoAntes || cupulaAntes) {
      const {exp,wb}=JSON.parse(readFileSync(pasta+'/'+nome.replace('teto','sala')+'.json'));
      writeFileSync(ref,JSON.stringify({de,para,luzes,exp,wb}));
    }
    if (antes) {
      const luz = await p.js('({exp:casa.R.exposure,wb:Array.from(casa.R.wb ?? casa.R.alvoBranco() ?? [1,1,1])})');
      writeFileSync(ref,JSON.stringify({de,para,luzes,...luz}));
    }
    const {exp,wb,...pose} = JSON.parse(readFileSync(ref));
    assert.deepEqual(pose,{de,para,luzes});
    if(dispersao && id!=='teto') {
      copyFileSync('fotos/propagacao60/natural-'+nome+'.png',destino+'/B-'+nome+'.png');
      copyFileSync('fotos/propagacao60/PT-'+nome+'.png',destino+'/PT-'+nome+'.png');
    } else if(propagacao) {
      copyFileSync('fotos/natural60/natural-'+nome+'.png',destino+'/B-'+nome+'.png');
      copyFileSync('fotos/natural60/PT-'+nome+'.png',destino+'/PT-'+nome+'.png');
    } else if(natural && !cupula && id!=='teto') copyFileSync(pasta+'/B-'+nome+'.png',destino+'/B-'+nome+'.png');
    for (const op of (tetoAntes||cupulaAntes)?['B']:antes?['antes']:natural?['natural']:['A','B']) {
      const res=await p.js(`(()=>{
        const {R,cam,st}=casa,g=R.gl;
        R.resize(3840,2160,1);
        R.exposure=${exp};R.wb=${JSON.stringify(wb)};
        R.contato60=${op==='B'||natural}; R.natural60=${natural}; R.cupula60=${cupula && !cupulaAntes};
        R.render(st,cam);
        return [R.hdr.w,R.hdr.h,g.drawingBufferWidth,g.drawingBufferHeight,g.getError(),R.canvas.toDataURL('image/png')];
      })()`);
      const png=Buffer.from(res.pop().split(',')[1],'base64');
      assert.deepEqual(res,[3840,2160,3840,2160,0]);
      assert.equal(png.toString('ascii',1,4),'PNG');
      assert.equal(png.readUInt32BE(16),3840);assert.equal(png.readUInt32BE(20),2160);
      writeFileSync(destino+'/'+op+'-'+nome+'.png',png);
      console.log(op,nome,exp,png.length);
    }
  }
  assert.deepEqual(p.falhas,[]);
  if (!antes && !natural) writeFileSync(pasta+'/index.html',readFileSync(new URL('./comparador-luz.html',import.meta.url)));
} finally { await p.fechar(); }
