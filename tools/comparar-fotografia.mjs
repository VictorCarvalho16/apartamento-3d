// node tools/comparar-fotografia.mjs /caminho/da/main-limpa
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
import { abrirNavegador, fotografar } from './navegador.mjs';
import { cameraFoto, enquadramento } from '../src/fotografia.js';

const recompor = process.argv.includes('--recompor');
const serie = recompor ? 'recomposicao54' : 'fotografia54';
const saida = resolve('fotos/'+serie);
const anterior = resolve('fotos/fotografia54');
const ler = nome => JSON.parse(readFileSync(nome));
const vistas = ler('plantas/fotografias/vistas.json').apartamento;
const tamanhos = [[3840,2160],[390,844],[1366,768]];
const versoes = recompor ? ['B1','B','inclinada'] : ['main','A','B','inclinada','24mm','28mm','32mm','35mm'];
const git = (cwd,...args) => execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
function validar(png,w,h) {
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[w,h]);
}
if (process.argv.includes('--zip')) {
  for (const [w,h] of tamanhos) for (const v of vistas) for (const hora of ['dia','noite']) {
    for (const versao of [...versoes,'PT']) {
      validar(readFileSync(saida+'/'+w+'x'+h+'/'+versao+'-'+v.id+'-'+hora+'.png'),w,h);
    }
  }
  execFileSync('zip',['-qr','../'+serie+'.zip','index.html','registro.json',...tamanhos.map(([w,h])=>w+'x'+h)],{cwd:saida});
  process.exit(0);
}
if (!process.argv[2]) throw Error('Informe a pasta de uma cópia limpa da main.');
const base = recompor ? null : resolve(process.argv[2]);
if (base) {
  assert.notEqual(base,process.cwd());
  assert.equal(git(base,'status','--porcelain','--untracked-files=no'),'','Há alterações na base');
  assert.equal(git(base,'rev-parse','HEAD'),git(base,'rev-parse','origin/main'),'A base diverge da origin/main');
  for (const nome of ['plantas/apartamento.json','assets/luz/apartamento/indice.json']) {
    assert.ok(readFileSync(resolve(base,nome)).equals(readFileSync(nome)),nome+' diverge da main');
  }
}
const registro = { main:recompor ? ler(anterior+'/registro.json').main : git(base,'rev-parse','HEAD'),
  origem:git('.','rev-parse','HEAD'), serie, alteracoes:git('.','status','--short'),
  aparelho:cpus()[0].model, qualidade:'Alta', tamanhos };
if (recompor) {
  // Só usar a rodada anterior quando cada par tiver um original e uma pose registrados.
  for (const [w,h] of tamanhos) for (const v of vistas) for (const hora of ['dia','noite']) {
    const prefixo=anterior+'/'+w+'x'+h+'/', nome=v.id+'-'+hora;
    const ref=ler(prefixo+nome+'.json');
    assert.ok(ref.poses.B && ref.exp>0 && ref.wb.length===3);
    validar(readFileSync(prefixo+'B-'+nome+'.png'),w,h);
  }
  if (process.argv.includes('--verificar')) {
    console.log('36 originais B1 conferidos com as respectivas poses e exposições.');
    process.exit(0);
  }
}
mkdirSync(saida,{recursive:true});
const html = readFileSync('tools/comparador-fotografia.html','utf8');
writeFileSync(saida+'/index.html',recompor ? html.replace('data-serie="original"','data-serie="recomposicao"') : html);
for (const raiz of [base,process.cwd()].filter(Boolean)) {
  const antes = raiz === base;
  const p = await abrirNavegador(raiz,'apartamento','alta');
  try {
    registro.navegador = await p.js('navigator.userAgent');
    assert.equal(await p.js('!!casa.R.momentos'),true,'Falta o atlas direcional');
    for (const [w,h] of tamanhos) {
      const pasta = saida+'/'+w+'x'+h+'/';
      mkdirSync(pasta,{recursive:true});
      await p.pedir('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
      for (const time of [0,2]) for (const vista of vistas) {
        const nome = vista.id+'-'+(time?'noite':'dia'), arquivo = pasta+nome+'.json';
        const l = time/2, luzes = {time,sala:l,jantar:l,luminaria:l,abajures:l,cozinha:l,banheiro:1,'tv-sala':0};
        const b = enquadramento(vista,w/h), c = cameraFoto(b,w/h);
        const ref = antes || recompor ? { de:c.p, para:[c.p[0]+Math.sin(c.yaw),c.p[1],c.p[2]-Math.cos(c.yaw)],
          luzes, largura:w, altura:h, mm:b.mm, dx:b.dx, dy:b.dy, poses:{} } : ler(arquivo);
        if (recompor) {
          const prefixo=anterior+'/'+w+'x'+h+'/', antiga=ler(prefixo+nome+'.json');
          assert.deepEqual(antiga.luzes,luzes);
          ref.exp=antiga.exp; ref.wb=antiga.wb; ref.poses.B1=antiga.poses.B;
          copyFileSync(prefixo+'B-'+nome+'.png',pasta+'B1-'+nome+'.png');
        }
        for (const versao of antes ? ['main'] : versoes.slice(1)) {
          const v = versao.endsWith('mm') ? {...b,mm:parseInt(versao)} : enquadramento(vista,w/h,versao);
          const pose = cameraFoto(v,w/h,!antes && versao!=='inclinada');
          // Mesmo ponto de observação e alvo central. A main conserva a sua óptica original.
          if (antes) { pose.fov=1.15; pose.sx=pose.sy=0; }
          const {p:de,yaw,pitch,fov,sx,sy} = pose;
          await fotografar(p.js,{de,yaw,pitch,optica:{fov,sx,sy}},luzes);
          if (antes) Object.assign(ref,await p.js('({exp:casa.R.exposure,wb:Array.from(casa.R.wb ?? casa.R.alvoBranco() ?? [1,1,1])})'));
          const r = await p.js(`(async()=>{
            const {R,cam,st,loader}=casa, gl=R.gl;
            Object.assign(cam,${JSON.stringify({fov,sx,sy})});
            R.resize(${w},${h},1);
            st.time=12; R.exposure=${ref.exp}; R.wb=${JSON.stringify(ref.wb)};
            R.render(st,cam);
            if(loader && !loader.ready(R.need)) throw Error('Luz ainda incompleta');
            return [R.hdr.w,R.hdr.h,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getError(),R.canvas.toDataURL('image/png')];
          })()`);
          const png = Buffer.from(r.pop().split(',')[1],'base64');
          assert.deepEqual(r,[w,h,w,h,0]); validar(png,w,h);
          writeFileSync(pasta+versao+'-'+nome+'.png',png);
          ref.poses[versao]=pose;
          console.log(w,h,versao,nome);
        }
        writeFileSync(arquivo,JSON.stringify(ref,null,2));
      }
    }
    assert.deepEqual(p.falhas,[]);
  } finally { await p.fechar(); }
}
writeFileSync(saida+'/registro.json',JSON.stringify(registro,null,2));
