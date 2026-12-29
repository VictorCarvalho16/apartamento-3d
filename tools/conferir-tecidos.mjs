// Mede a folga vertical nas áreas de apoio e a distância radial à barra.
// Uso: node tools/conferir-tecidos.mjs [pasta da versão de referência]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { topoAssento } from '../src/tecido.js';

const raiz = pathToFileURL(resolve(process.argv[2] ?? '.') + '/');
const { abrirPlanta } = await import(new URL('tools/luz.mjs', raiz));
const { countPatches } = await import(new URL('src/scene.js', raiz));
const { M } = await import(new URL('src/materials.js', raiz));
const casa = abrirPlanta('apartamento');
countPatches(casa);
const partes = id => casa.malha.patches.filter(p => casa.partes[p.part]?.item.id === id);
const maior = lista => lista.reduce((a,b) => a.nu*a.nv > b.nu*b.nv ? a : b);

// Além dos vértices, testar os centros dos triângulos da superfície renderizada.
function* amostras({P,nu,nv}) {
  const ponto = k => P.subarray(3*k,3*k+3);
  const centro = (a,b,c) => [0,1,2].map(i => (P[3*a+i]+P[3*b+i]+P[3*c+i])/3);
  for (let j=0; j<=nv; j++) for (let i=0; i<=nu; i++) {
    const k=j*(nu+1)+i, l=k+nu+1;
    yield ponto(k);
    if (i<nu && j<nv) {
      yield centro(k,k+1,l+1);
      yield centro(k,l,l+1);
    }
  }
}

function relatar(nome, valores) {
  if (!valores.length || !valores.every(Number.isFinite)) throw Error('Sem medidas válidas em '+nome);
  const mm = valores.map(d => d*1000).sort((a,b)=>a-b);
  const [min,med,p95,max] = [0,.5,.95,1].map(f=>mm[Math.floor(f*(mm.length-1))]);
  console.log(nome, mm.length, 'amostras em mm (mín., mediana, p95, máx.)', ...[min,med,p95,max].map(x=>x.toFixed(2)));
  if (min < -1 || max > 2) process.exitCode=1;
}

for (const [id,altura,espessura] of [['manta-sofa',.455,.0038],['cama',.65,.004]]) {
  const cama = id==='cama';
  const apoio = cama ? [maior(partes(id).filter(p=>p.mat===M.duvet))] : partes('sofa');
  const patches = apoio.map(p=>({...p,assento:true}));
  const topo = topoAssento({patches,stack:[([x,y,z])=>[x,y+altura,z]]});
  const valores = [];
  for (const [x,y,z] of amostras(maior(partes(id).filter(p=>p.mat===M.knit)))) {
    // Descartar a curva da quina e as pontas pendentes desta medição vertical.
    if (cama ? Math.abs(x)>.68 || z>-.41 : z<5.56 || z>5.96) continue;
    const base=topo(x,z);
    if (base===null) throw Error('Faltou apoio em '+[x,z]);
    valores.push(y-altura-base-espessura);
  }
  relatar(id,valores);
}
const toalha = maior(partes('toalheiro-banheiro').filter(p=>p.mat===(M.toalhaBarra ?? M.towel)));
const barra = [];
for (const [x,y] of amostras(toalha)) {
  if (y>=1.25) barra.push(Math.hypot(x+2.62,y-1.25)-.008-.003);
}
relatar('toalha',barra);

// Conferir a costura na malha final, inclusive nos cantos e na volta da barra.
if (M.toalhaBarra !== undefined) {
  const { Builder } = await import(new URL('src/geometry.js', raiz));
  const { colocar, montar } = await import(new URL('src/pecas.js', raiz));
  const { default: banheiro } = await import(new URL('src/moveis/banheiro.js', raiz));
  for (const [largura,queda] of [[.3,.25],[.62,.62],[1.2,.8]]) {
    const b = new Builder();
    montar(b,colocar({id:'teste',em:[0,1.25,0],ajustes:{largura,queda}},banheiro.toalheiro,{}));
    const pano=b.patches.find(p=>p.mat===M.toalhaBarra);
    const bainhas=b.patches.filter(p=>p.mat===M.cotton);
    if (bainhas.length!==4) throw Error('Faltam bordas na toalha');
    for (const [i,borda] of bainhas.entries()) {
      const lateral=i%2, lado=i>>1;
      if (borda.nv!==(lateral?pano.nv:pano.nu)) throw Error('Borda incompleta');
      for (let j=0;j<=borda.nv;j++) {
        const k=lateral ? j*(pano.nu+1)+lado*pano.nu : lado*pano.nv*(pano.nu+1)+j;
        if (Math.abs(pano.UV[2*k+1-lateral])>1e-6) throw Error('A trama não termina na bainha');
        for (let u=0;u<=borda.nu;u++) {
          const l=j*(borda.nu+1)+u;
          const raio=Math.hypot(...[0,1,2].map(a=>borda.P[3*l+a]-pano.P[3*k+a]));
          if (!(raio>.001 && raio<.0022)) throw Error('Bainha solta ou sem espessura');
        }
      }
    }
    console.log('Quatro bordas acompanhando o tecido',largura,queda);
  }
}
