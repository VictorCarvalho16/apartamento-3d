// Jantar e entrada: mesa, cadeiras e fruteira; banco, cabideiro, bolsa e sapatos.
import { T, V, smooth, lerp } from '../geometry.js';
import { M } from '../materials.js';
import { subdivBox, soft, spline, loft, assentou } from '../parts.js';
import { peca, medida, numero, cor, liga } from './campos.js';

const mesa = peca('Mesa de jantar', 'Jantar', {
  campos: { largura: medida('Largura', 0.86, 0.65, 1.2), comprimento: medida('Comprimento', 1.7, 0.8, 2.8), altura: medida('Altura', 0.75, 0.7, 0.8), madeira: cor('Madeira', 'lightOak') },
  topo: (p) => p.altura,
  ocupa: (p) => { const x = p.largura / 2 + 0.01, z = p.comprimento / 2 + 0.01; return [[-x, -z, x, z]]; },
  monta(b, p) {
    const x = p.largura / 2, z = p.comprimento / 2, y = p.altura, W = p.madeira;
    subdivBox(b, [-x, y - 0.034, -z], [x, y, z], 0.012, M.wood, W, 10);
    b.box([0.07 - x, y - 0.1, 0.1 - z], [x - 0.07, y - 0.034, z - 0.1], M.wood, V.mul(W, 0.85), { r: 0.003, k: 1, skip: '+y' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tube([[sx * (x - 0.11), y - 0.04, sz * (z - 0.14)], [sx * (x - 0.07), 0, sz * (z - 0.1)]], (t) => 0.03 - 0.012 * t, 14, M.wood, W);
  },
});

// perfil da casca, do assento para o encosto: [z, y]
const PERFIL = [[0.215, 0.425], [0.19, 0.452], [0.08, 0.447], [-0.07, 0.43], [-0.165, 0.452], [-0.205, 0.55], [-0.232, 0.68], [-0.255, 0.8], [-0.268, 0.835]];
// altura de cima da casca no meio do assento, de z = -0.14 a 0.19, e o que as bordas sobem; a almofada se molda nela
const MEIO = Array.from({ length: 67 }, (_, i) => { const z = lerp(-0.14, 0.19, i / 66); let a = 0.1, c = 0.5; for (let k = 0; k < 30; k++) { const m = (a + c) / 2; if (spline(PERFIL, m)[0] > z) a = m; else c = m; } const [z0, y0] = spline(PERFIL, a - 1e-3), [z1, y1] = spline(PERFIL, a + 1e-3); return [spline(PERFIL, a)[1] + 0.0045 * Math.hypot(1, (y1 - y0) / (z1 - z0))]; }); // 4,5 mm: meia espessura da casca
const casca = (x, z) => spline(MEIO, (z + 0.14) / 0.33)[0] + 0.05 * (x / 0.235) ** 4;
const cadeira = peca('Cadeira de jantar', 'Jantar', {
  campos: { casca: cor('Casca', 'gelo'), assento: cor('Almofada do assento', [0.3, 0.27, 0.22]), madeira: cor('Pés', 'lightOak'), metal: cor('Travessas', 'black') },
  topo: () => 0.478,
  ocupa: () => [[-0.24, -0.25, 0.24, 0.22]],
  monta(b, p) {
    const sheet = (u, v) => { const [pz, py] = spline(PERFIL, v), s = 2 * u - 1, back = smooth(0.45, 0.7, v), w = lerp(0.235, 0.215, back) * (1 - 0.25 * smooth(0.86, 1, v) * s * s - 0.12 * smooth(0.12, 0, v) * s * s); return [s * w, py + (1 - back) * 0.05 * s ** 4 + 0.02 * smooth(0.86, 1, v) * (1 - s * s), pz + back * 0.075 * s * s]; };
    // casca com espessura: duas faces que se encontram na borda, cada uma com sua própria luz
    for (const side of [1, -1]) b.surface((u, v) => {
      const q = sheet(u, v), c = (x) => Math.min(1, Math.max(0, x)), h = 0.01, n = V.norm(V.cross(V.sub(sheet(c(u + h), v), sheet(c(u - h), v)), V.sub(sheet(u, c(v + h)), sheet(u, c(v - h)))));
      return V.add(q, V.mul(n, side * 0.0045 * Math.min(1, 14 * Math.min(u, 1 - u, v, 1 - v)) ** 0.5));
    }, 18, 26, M.shell, p.casca, { dens: 60, eps: 4e-3, flip: side < 0 });
    const gasto = assentou(b.seed, 0.009, 0.003), torta = (b.rnd() - 0.5) * 0.11, dx = (b.rnd() - 0.5) * 0.01; // cada cadeira com a almofada num lugar
    b.with([([x, y, z]) => [x, y - 0.447 + casca(x, z) + 0.001, z], T.move(dx, 0, 0.02), T.rotY(torta), T.move(0, 0, -0.02)], () => soft(b, [-0.18, 0.447, -0.13], [0.18, 0.477, 0.17], 0.0148, M.uphol, p.assento, [0.007, 0.01, 0.007], 12, {
      vivo: [1, 1], jeito: (m, q) => { const [x, y, z] = gasto(m, q); return [x, q[1] < 0 ? y - 0.01 * q[1] * Math.max(0, 1 - q[0] ** 2) * Math.max(0, 1 - q[2] ** 2) : y, z]; }, // por baixo, sem barriga: o peso a assenta na casca
    }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tube([[sx * 0.1, 0.43, sz * 0.09 - 0.01], [sx * 0.16, 0.22, sz * 0.145 - 0.01], [sx * 0.215, 0, sz * 0.2 - 0.01]], (t) => 0.014 - 0.005 * t, 9, M.wood, p.madeira);
    for (const sz of [-1, 1]) b.tube([[-0.13, 0.33, sz * 0.115 - 0.01], [0.13, 0.33, sz * 0.115 - 0.01]], 0.005, 6, M.matte, p.metal);
  },
});

// frutas: [x, z, y, raio, cor]; a última fica em cima das outras
const FRUTAS = [[0.05, 0.02, 0.052, 0.04, [0.5, 0.06, 0.03]], [-0.04, 0.05, 0.052, 0.04, [0.62, 0.27, 0.03]], [-0.03, -0.045, 0.051, 0.039, [0.3, 0.42, 0.05]], [0.045, -0.055, 0.053, 0.038, [0.62, 0.27, 0.03]], [0.005, 0.005, 0.102, 0.039, [0.5, 0.08, 0.03]]];
const fruteira = peca('Fruteira', 'Jantar', {
  apoio: 'mesa', campos: { cor: cor('Madeira', 'walnut'), frutas: numero('Frutas', 5, 0, 5, true) },
  monta(b, p) {
    b.lathe([[0.0005, 0.001], [0.06, 0.001], [0.12, 0.04], [0.155, 0.085], [0.15, 0.087], [0.115, 0.046], [0.05, 0.01], [0.0005, 0.009]], 40, M.wood, p.cor, { crease: 1.2 });
    for (const [x, z, y, r, c] of FRUTAS.slice(0, p.frutas)) b.sphere([x, y, z], r, M.gloss, c, 18);
  },
});

// ---------- entrada
const banco = peca('Banco de entrada', 'Entrada', {
  frente: 'norte',
  campos: { largura: medida('Largura', 0.9, 0.5, 1.6), profundidade: medida('Profundidade', 0.35, 0.28, 0.5), altura: medida('Altura do banco', 0.45, 0.38, 0.55), prateleira: liga('Prateleira para sapatos', true), almofada: liga('Almofada', true), madeira: cor('Madeira', 'lightOak'), cor: cor('Cor da almofada', [0.3, 0.33, 0.27]) },
  topo: (p) => p.altura + (p.almofada ? 0.045 : 0),
  ocupa: (p) => [[-p.largura / 2 - 0.02, -p.profundidade - 0.02, p.largura / 2 + 0.02, 0]],
  monta(b, p) {
    const x1 = p.largura / 2, x0 = -x1, zf = -p.profundidade, zb = -0.016, h = p.altura, W = p.madeira, o = { r: 0.003, k: 1 }; // zb: folga do rodapé
    b.box([x0, h - 0.03, zf], [x1, h, zb], M.wood, W, o); if (p.prateleira) b.box([x0, 0.14, zf + 0.02], [x1, 0.16, zb], M.wood, W, o);
    for (const x of [x0, x1 - 0.03]) b.box([x, 0, zf], [x + 0.03, h - 0.03, zb], M.wood, W, { ...o, grain: 1 });
    const gasto = assentou(b.seed, 0.016, 0.005);
    if (p.almofada) soft(b, [x0 + 0.03, h, zf + 0.01], [x1 - 0.03, h + 0.043, -0.05], 0.021, M.uphol, p.cor, [0.005, 0.014, 0.012], 18, { vivo: [1, 1], jeito: (m, q) => { const [x, y, z] = gasto(m, q); return [x, Math.max(h, y), z]; } });
  },
});

const cabideiro = peca('Cabideiro', 'Entrada', { // origem no centro da régua
  frente: 'norte', apoio: 'parede', campos: { largura: medida('Largura', 0.9, 0.35, 1.8), madeira: cor('Madeira', 'lightOak'), metal: cor('Ganchos', 'brass') },
  monta(b, p) {
    const x = p.largura / 2, n = Math.max(2, Math.round((p.largura - 0.2) / 0.175) + 1); // um gancho a cada 17 cm, mais ou menos
    b.box([-x, -0.05, -0.022], [x, 0.05, 0], M.wood, p.madeira, { r: 0.003, k: 1, skip: '+z' });
    for (let i = 0; i < n; i++) { const q = lerp(0.1 - x, x - 0.1, i / (n - 1)); b.tube([[q, 0.01, -0.02], [q, 0.002, -0.06], [q, 0.015, -0.075]], 0.007, 8, M.metal, p.metal, { caps: true }); }
  },
});

const bolsa = peca('Bolsa de pano', 'Entrada', { // origem no alto da alça, onde ela se apoia no gancho, no plano da parede
  frente: 'norte', apoio: 'parede', campos: { largura: medida('Largura', 0.32, 0.22, 0.45), altura: medida('Altura', 0.37, 0.25, 0.5), alca: medida('Altura da alça', 0.32, 0.15, 0.45), cor: cor('Cor', [0.62, 0.55, 0.43]), corAlca: cor('Cor da alça', [0.5, 0.42, 0.3]) },
  monta(b, p) {
    const x = p.largura / 2, r = x - 0.085, y = -p.alca;
    b.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return [r * Math.cos(a), y + p.alca * Math.sin(a) ** 0.8, -0.055]; }), 0.006, 6, M.cotton, p.corAlca);
    soft(b, [-x, y + 0.01 - p.altura, -0.1], [x, y + 0.01, -0.03], 0.025, M.cotton, p.cor, [0, 0, 0.02], 10);
  },
});

const sapatos = peca('Par de sapatos', 'Entrada', { // bico para a frente
  frente: 'norte', campos: { cor: cor('Cor', [0.6, 0.58, 0.55]), separacao: medida('Distância entre os pés', 0.12, 0.1, 0.25) },
  monta(b, p) {
    for (const s of [-1, 1]) { const x = s * p.separacao / 2; loft(b, [[0.001, x, 0, 0.04, 0.125, 2.6], [0.02, x, 0, 0.045, 0.13, 2.6], [0.05, x, 0.01, 0.042, 0.115, 2.4], [0.08, x, 0.04, 0.035, 0.07, 2.2], [0.092, x, 0.045, 0.026, 0.05, 2]], 24, 10, M.matte, p.cor); }
  },
});

export default { 'mesa-jantar': mesa, 'cadeira-jantar': cadeira, fruteira, 'banco-entrada': banco, cabideiro, bolsa, sapatos };
