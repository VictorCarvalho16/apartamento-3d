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
  const [quarto, sala, decoracao, jantar] = (await Promise.all(['quarto', 'sala', 'decoracao', 'jantar'].map((n) => import(`../src/moveis/${n}.js`)))).map((m) => m.default);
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
  // altura da superfície no ponto (x, z): a mais alta ou a mais baixa das que passam ali
  const altura = (patches, x, z, qual) => { let y = null; for (const { P, nu, nv } of patches) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, l = k + nu + 1; for (const [a, b, c] of [[k, k + 1, l + 1], [k, l + 1, l]]) {
    const X = (q) => P[q * 3], Z = (q) => P[q * 3 + 2], u = [X(b) - X(a), Z(b) - Z(a)], v = [X(c) - X(a), Z(c) - Z(a)], D = u[0] * v[1] - u[1] * v[0]; if (Math.abs(D) < 1e-12) continue; const s = ((x - X(a)) * v[1] - (z - Z(a)) * v[0]) / D, t = (u[0] * (z - Z(a)) - u[1] * (x - X(a))) / D; if (s < 0 || t < 0 || s + t > 1) continue;
    const h = P[a * 3 + 1] + s * (P[b * 3 + 1] - P[a * 3 + 1]) + t * (P[c * 3 + 1] - P[a * 3 + 1]); y = y === null ? h : qual(y, h); } } return y; };
  for (const semente of [1, 2, 3, 4]) { // a borda arredondada, de 2 cm, não toca a casca: fica fora da medida
    const { feitas } = monta(jantar['cadeira-jantar'], {}, { semente }), casca = feitas.filter((p) => p.mat === M.shell), assento = feitas.filter((p) => p.mat === M.uphol).slice(0, 6), folgas = [];
    for (let x = -.15; x <= .151; x += .015) for (let z = -.1; z <= .141; z += .015) folgas.push(altura(assento, x, z, Math.min) - altura(casca, x, z, Math.max));
    relatar(`Assento da cadeira de jantar ${semente}:`, folgas);
  }
  for (const ajustes of [{}, { largura: .62, profundidade: .64, assento: .36 }, { largura: .95, profundidade: .85, assento: .5 }]) {
    const { feitas } = monta(sala.poltrona, ajustes), macias = feitas.filter((p) => p.mat === M.uphol && p.nu > 4), assento = macias.slice(0, 6), encosto = macias.slice(6), mm = Math.max(...assento.map((p) => penetra(p, encosto)));
    console.log('Poltrona', JSON.stringify(ajustes), `assento dentro do encosto: ${mm.toFixed(2)} mm`); if (mm > 1) falha('o encosto da poltrona atravessa o assento');
  }
  // travesseiros: nenhum ponto de um dentro do outro. Conta as faces cruzadas até o ponto, na direção em que se apoiam
  const dentro = (pano, outro) => { let pior = 0; for (const p of amostras(pano)) { const y = p[1] + .7e-5, x = p[0] + 1.3e-5, furos = [], n = outro.flatMap(({ P }) => [P]); for (const [q, P] of n.entries()) { const { nu, nv } = outro[q]; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, l = k + nu + 1; for (const [a, b, c] of [[k, k + 1, l + 1], [k, l + 1, l]]) { const u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1]], v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1]], D = u[0] * v[1] - u[1] * v[0]; if (Math.abs(D) < 1e-12) continue; const s = ((x - P[a * 3]) * v[1] - (y - P[a * 3 + 1]) * v[0]) / D, t = (u[0] * (y - P[a * 3 + 1]) - u[1] * (x - P[a * 3])) / D; if (s >= 0 && t >= 0 && s + t <= 1) furos.push(P[a * 3 + 2] + s * (P[b * 3 + 2] - P[a * 3 + 2]) + t * (P[c * 3 + 2] - P[a * 3 + 2])); } } } furos.sort((a, b) => a - b); if (!(furos.length & 1)) for (let i = 0; i < furos.length; i += 2) pior = Math.max(pior, Math.min(p[2] - furos[i], furos[i + 1] - p[2])); } return pior * 1000; };
  for (const ajustes of [{}, { largura: 1.38, comprimento: 1.96 }, { largura: .88, comprimento: 1.9, altura: .5 }, { largura: 2.03, comprimento: 2.3, altura: .75 }]) {
    const faces = monta(quarto.cama, ajustes).feitas.filter((p) => p.nu === 30 && p.nv === 22), pares = Array.from({ length: faces.length / 2 }, (_, i) => faces.slice(i * 2, i * 2 + 2)); let mm = 0; for (const [i, a] of pares.entries()) for (const [j, b] of pares.entries()) if (i !== j) for (const f of a) mm = Math.max(mm, dentro(f, b));
    console.log('Travesseiros', JSON.stringify(ajustes), `um dentro do outro: ${mm.toFixed(2)} mm`); if (mm > 1) falha('um travesseiro atravessa o outro');
  }
  // o sofá cede sob a almofada, e a marca não passa para o vizinho
  { const so = monta(sala.sofa, {}), rigidas = so.b.patches.filter((p) => p.cede === undefined), antes = rigidas.map((p) => p.P.slice()), pontos = []; for (let x = .05; x <= .9; x += .05) for (let z = .25; z <= .85; z += .05) pontos.push([x, z]);
    const assento = so.b.patches.filter((p) => p.assento), alturas = () => pontos.map(([x, z]) => altura(assento, x, z, Math.max) ?? NaN), cheio = alturas(); monta(decoracao.almofada, {}, { em: [.3, .71, .6], giro: 180 }, so.c, so.b); const fundo = Math.max(...alturas().map((y, i) => cheio[i] - y));
    if (rigidas.some((p, k) => p.P.some((v, i) => v !== antes[k][i]))) falha('a almofada deformou uma parte rígida'); console.log(`Assento cede ${(fundo * 1000).toFixed(1)} mm`); if (!(fundo > .005 && fundo < .03)) falha('o assento não cede, ou cede demais'); }
  const codigo = () => { const p = monta(quarto.cama, {}).feitas; return p.reduce((h, { P }) => P.reduce((q, v) => Math.imul(q ^ Math.round(v * 1e6), 16777619), h), 7); };
  if (codigo() !== codigo()) falha('a mesma entrada gerou outra malha'); else console.log('Mesma entrada, mesma malha');
}
