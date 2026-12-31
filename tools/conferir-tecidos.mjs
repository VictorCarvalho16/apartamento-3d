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

// Almofadas, edredom e cortinas simulados: medidas mínimas, padrão e máximas, também no meio das faces.
if (!process.argv[2]) {
  const { Builder } = await import('../src/geometry.js'), { colocar, montar } = await import('../src/pecas.js'), { apoiosPerto } = await import('../src/tecido.js');
  const [quarto, sala, decoracao] = (await Promise.all(['quarto', 'sala', 'decoracao'].map((n) => import(`../src/moveis/${n}.js`)))).map((m) => m.default);
  const caixa = ({ P }) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { if (!Number.isFinite(P[i])) throw Error('Ponto inválido no tecido'); const e = i % 3; lo[e] = Math.min(lo[e], P[i]); hi[e] = Math.max(hi[e], P[i]); } return [lo, hi]; };
  const falha = (texto) => { console.error('FALHOU', texto); process.exitCode = 1; };
  const penetra = (pano, apoios) => { const [lo, hi] = caixa(pano), perto = apoiosPerto({ patches: apoios, zone: pano.zone }, lo.map((v) => v - .01), hi.map((v) => v + .01), .04).perto; let pior = 0; for (const p of amostras(pano)) pior = Math.min(pior, perto(...p)?.[0] ?? 0); return -pior * 1000; };
  const monta = (def, ajustes, item = {}, base, b = new Builder()) => { const antes = b.patches.length, c = colocar({ id: 'teste', em: [0, 0], ajustes, ...item }, def, {}, base); montar(b, c); return { b, c, feitas: b.patches.slice(antes) }; };

  for (const ajustes of [{}, { largura: 1.38, comprimento: 1.96 }, { largura: .88, comprimento: 1.9, altura: .5, caimento: .2 }, { largura: 2.03, comprimento: 2.3, altura: .75, caimento: .42 }, { altura: .5, caimento: .42 }]) {
    const { c, feitas } = monta(quarto.cama, ajustes), edredom = feitas.find((p) => p.mat === M.duvet), trico = feitas.find((p) => p.mat === M.knit), [lo, hi] = caixa(edredom), [x0, , x1] = c.def.ocupa(c.p)[0], mm = penetra(trico, [edredom]);
    console.log('Edredom', JSON.stringify(ajustes), `tricô dentro dele: ${mm.toFixed(2)} mm, barra a ${lo[1].toFixed(2)} m do chão`);
    // pano virado do avesso recebe a luz da face errada: aparece como uma faixa de outra cor
    let avesso = 0; const { largura, comprimento, altura } = c.p; for (let k = 0; k < edredom.P.length; k += 3) { if (edredom.P[k + 1] > altura - .1) continue; const x = edredom.P[k], qx = Math.max(0, Math.abs(x) - largura / 2 + .05) * Math.sign(x), qz = Math.max(0, edredom.P[k + 2] - comprimento + .05); if (edredom.N[k] * qx + edredom.N[k + 2] * qz < -.15 * Math.hypot(qx, qz)) avesso++; }
    if (avesso) falha(`o edredom vira do avesso em ${avesso} pontos`);
    if (mm > 1) falha('o tricô atravessa o edredom'); if (lo[1] < .02) falha('o edredom chega ao chão'); if (lo[0] < x0 || hi[0] > x1 || hi[2] > c.p.comprimento + .105) falha('o edredom avança sobre a passagem');
  }
  for (const ajustes of [{}, { trilho: .8, altura: 1.2 }, { trilho: 6, altura: 3.2 }]) for (const pano of monta(decoracao.cortina, ajustes).feitas.filter((p) => p.mat === M.curtain)) {
    const [lo, hi] = caixa(pano); console.log('Cortina', JSON.stringify(ajustes), `a ${(lo[2] * 100).toFixed(1)} cm da parede e ${(lo[1] * 1000).toFixed(0)} mm do chão`); if (lo[2] < .03 || lo[1] < .005 || hi[2] > .18) falha('a cortina atravessa a parede ou o piso');
  }
  for (const ajustes of [{}, { largura: .25, altura: .2, espessura: .08 }, { largura: .9, altura: .7, espessura: .25 }, { material: 'knit', inclina: 30 }, { inclina: 0 }, { inclina: 2 }, { inclina: -2, largura: .9, altura: .7, espessura: .25 }]) for (const x of [.3, .8]) {
    const sofa = monta(sala.sofa, {}), { feitas } = monta(decoracao.almofada, ajustes, { em: [x, .46 + (ajustes.altura ?? .5) / 2, .6], giro: 180 }, sofa.c, sofa.b), apoios = sofa.b.patches.filter((p) => !p.almofada), mm = Math.max(...feitas.slice(0, 2).map((p) => penetra(p, apoios)));
    // o vão até o encosto: a face de trás precisa chegar nele
    const perto = apoiosPerto({ patches: apoios, zone: 0 }, [-2, .55, -2], [2, 2, 1], .02).perto; let encosta = 0; for (const f of feitas.slice(0, 2)) for (const p of amostras(f)) if (p[1] > .55 && perto(...p)) encosta++;
    console.log('Almofada', JSON.stringify(ajustes), `x ${x}: dentro do sofá ${mm.toFixed(2)} mm, ${encosta} pontos junto do encosto`); if (mm > 1) falha('a almofada atravessa o sofá'); if (!encosta) falha('a almofada não se apoia no encosto');
  }
  const codigo = () => { const p = monta(quarto.cama, {}).feitas; return p.reduce((h, { P }) => P.reduce((q, v) => Math.imul(q ^ Math.round(v * 1e6), 16777619), h), 7); };
  if (codigo() !== codigo()) falha('a mesma entrada gerou outra malha'); else console.log('Mesma entrada, mesma malha');
}
