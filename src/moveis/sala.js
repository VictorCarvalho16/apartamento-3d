// Sala de estar: sofá, manta, mesas de centro, poltrona, rack suspenso, estante e enfeites.
import { T, V, noise2, smooth, lerp, hash } from '../geometry.js';
import { M } from '../materials.js';
import { C, subdivBox, soft } from '../parts.js';
import { peca, medida, numero, cor, liga, opcao, material } from './campos.js';

const TECIDOS = ['uphol', 'cotton', 'knit'];

// ---------- sofá: encosta na parede (z = 0) com 7 cm de folga; a chaise fica do lado +x
const SOFA_FOLGA = 0.07;
function assentos({ largura, chaise, larguraChaise }) { // divisões entre as almofadas do assento
  const a = -largura / 2 + 0.205, c = largura / 2 - 0.205, fim = chaise ? c - Math.min(larguraChaise, (c - a) / 2) : c, n = Math.max(1, Math.round((fim - a) / 0.9));
  const div = Array.from({ length: n + 1 }, (_, i) => lerp(a, fim, i / n)); if (chaise) div.push(c); return div;
}
// marcas de uso, diferentes em cada almofada: o assento afunda perto da frente; o encosto desce, com a barriga embaixo e a borda de cima cedida
const assentou = (s, fundo) => { const dx = lerp(-0.3, 0.3, hash(s * 71)), dz = lerp(-0.35, 0.1, hash(s * 71 + 1)); return ([x, y, z], [a, c, e]) => { const t = (c + 1) / 2, m = (1 - a * a) * (1 - e * e); return [x, y - t * fundo * Math.exp(-((a - dx) ** 2 * 1.5 + (e - dz) ** 2 * 2)) + t * 0.007 * Math.max(0, m) * noise2(x * 4 + s, z * 4, 3), z]; }; };
const encostou = (s, frente) => { const dx = lerp(-0.35, 0.35, hash(s * 53)), k = lerp(0.6, 1.2, hash(s * 53 + 1)); return ([x, y, z], [a, c, e]) => { const t = (c + 1) / 2, f = (e * frente + 1) / 2, m = Math.max(0, 1 - a * a); // vincos: o pano puxado pelo enchimento franze perto dos cantos, em leque
    const u = 1 - Math.abs(a), v = 1 - Math.abs(c), leque = Math.sin(Math.atan2(v, u * 2) * 11 + 3 * noise2(a * 2 + s, c * 2, 8)) * Math.exp(-((u * 2.6) ** 2 + (v * 1.5) ** 2));
    return [x + 0.006 * k * dx * t, y - 0.02 * k * t * t * Math.exp(-((a - dx) ** 2) * 3) * (0.4 + 0.6 * f), z + frente * f * (m * (0.03 * k * (1 - c * c) * (1 - t) - 0.016 * Math.exp(-((a - dx) ** 2 * 2 + (c - 0.3) ** 2 * 4)) + 0.007 * noise2(x * 4 + s, y * 4, 5)) + 0.006 * leque)]; }; };
const pontaChaise = (p) => -SOFA_FOLGA - Math.max(p.comprimentoChaise, p.profundidade + 0.25);
const sofa = peca('Sofá', 'Sala', {
  frente: 'norte',
  campos: {
    largura: medida('Largura', 2.3, 1.5, 3.2), profundidade: medida('Profundidade', 0.88, 0.75, 1.1), altura: medida('Altura do encosto', 0.8, 0.7, 1), assento: medida('Altura do assento', 0.455, 0.38, 0.52),
    chaise: liga('Com chaise', true), comprimentoChaise: medida('Comprimento da chaise', 1.62, 1.3, 1.9), larguraChaise: medida('Largura da chaise', 0.935, 0.6, 1.1),
    tecido: material('Tecido', 'uphol', TECIDOS), cor: cor('Cor do tecido', [0.4, 0.375, 0.335]), pes: cor('Pés', 'walnut'),
  },
  topo: (p) => p.assento,
  ocupa: (p) => {
    const x = p.largura / 2, zf = -SOFA_FOLGA - p.profundidade, r = [[-x, zf, x, 0]];
    if (p.chaise) r.push([assentos(p).at(-2) + 0.01, pontaChaise(p) + 0.02, x - 0.19, zf]); return r;
  },
  monta(b, p) {
    const x1 = p.largura / 2, x0 = -x1, zb = -SOFA_FOLGA, zf = zb - p.profundidade, zc = pontaChaise(p), ya = p.assento, F = p.tecido, c = p.cor, div = assentos(p), n = div.length - 1, xc = div[n - 1] + 0.01;
    b.box([x0 + 0.02, 0.1, zf + 0.04], [x1 - 0.02, ya - 0.165, zb - 0.02], F, c, { r: 0.02, k: 2 }); if (p.chaise) b.box([xc, 0.1, zc + 0.04], [x1 - 0.2, ya - 0.165, zf + 0.06], F, c, { r: 0.02, k: 2 });
    for (const x of [x0, x1 - 0.2]) subdivBox(b, [x, 0.1, zf], [x + 0.2, ya + 0.175, zb], 0.06, F, c, 12);
    subdivBox(b, [x0 + 0.17, 0.12, zb - 0.18], [x1 - 0.17, p.altura, zb], 0.06, F, c, 12);
    for (let i = 0; i < n; i++) { const longa = p.chaise && i === n - 1; soft(b, [div[i] + (i ? 0.002 : 0), ya - 0.17, longa ? zc : zf - 0.02], [div[i + 1] - (i < n - 1 ? 0.002 : 0), ya, zb - 0.13], 0.05, F, c, [0, longa ? 0.026 : 0.028, 0.012], 14, { jeito: assentou(b.seed + i, longa ? 0.006 : 0.015), vivo: [1, 1] }); }
    for (let i = 0; i < n; i++) b.with([T.move(0, ya - 0.005, zb - 0.36), T.rotX(0.2)], () => soft(b, [div[i] + (i ? 0 : 0.005), -0.01, -0.035], [div[i + 1] - (i < n - 1 ? 0.01 : 0.005), p.altura - ya + 0.095, 0.17], 0.09, F, c, [0.012, 0.038, 0.075], 18, { jeito: encostou(b.seed + 40 + i, -1), vivo: [2, -1] }));
    const pes = [[x0 + 0.08, zf + 0.1], [x0 + 0.08, zb - 0.08], [x1 - 0.08, zf + 0.1], [x1 - 0.08, zb - 0.08]]; if (p.chaise) pes.push([xc + 0.08, zc + 0.12], [x1 - 0.28, zc + 0.12]); if (p.largura > 2.6) pes.push([0, zf + 0.1], [0, zb - 0.08]);
    for (const [x, z] of pes) b.with(T.move(x, 0.012, z), () => b.lathe([[0.014, 0], [0.02, 0.092]], 12, M.wood, p.pes));
  },
});

// manta caída na borda da frente do assento (z = 0); a parte solta para antes de encostar no chão. Fora da chaise, o assento livre tem uns 50 cm: diminua "sobre"
const manta = peca('Manta', 'Sala', {
  frente: 'norte', apoio: 'mesa',
  campos: { largura: medida('Largura', 0.6, 0.35, 0.8), comprimento: medida('Comprimento', 1.05, 0.7, 1.3), sobre: medida('Parte sobre o assento', 0.62, 0.3, 0.9), tecido: material('Tecido', 'knit', ['knit', 'cotton', 'uphol']), cor: cor('Cor', [0.5, 0.36, 0.14]) },
  monta(b, p, { altura }) {
    const top = p.sobre, r = 0.06, L = Math.min(p.comprimento, top + r * Math.PI / 2 + Math.max(0, altura - 0.06)), z0 = top - 0.03, h = p.largura / 2;
    // pregas soltas: cada uma nasce em um ponto, serpenteia e morre. Só somam altura, então o tecido nunca entra no assento
    const pregas = [[0.1, 0.03, 0.9, 0.1], [0.27, 0.019, 0.55, 0.45], [0.43, 0.04, 1.1, 0.25], [0.63, 0.022, 0.6, 0], [0.76, 0.034, 0.8, 0.5], [0.93, 0.024, 0.7, 0.3]];
    const prega = (u, s) => pregas.reduce((t, [c, l, k, n], i) => t + k * smooth(n * top, n * top + 0.35, s) * (0.75 + 0.5 * noise2(s * 2.4, i * 3.7, 9)) * Math.exp(-(((u - c - 0.045 * noise2(s * 2.1, i * 2.3, 4)) * p.largura / l) ** 2)), 0);
    const at = (u, v) => {
      const s = v * L * (1 - 0.05 * u * smooth(0.5, 1, v)), g = prega(u, s), x = lerp(-h, h, u) * (1 - 0.05 * smooth(top, L, s)) + 0.02 * noise2(v * 3, 0.4, 5) + 0.04 * v + 0.012 * noise2(u * 2, s * 5, 6);
      const y0 = 0.034 - 0.011 * (2 * u - 1) ** 2 + 0.005 * noise2(u * 4, s * 5, 11), zi = z0 - 0.03 * u * (1 - v) - 0.014 * (1 + noise2(u * 3, 1.3, 7)) * (1 - v); if (s < top) return [x, y0 + 0.011 * g, zi - s]; const a = Math.min(Math.PI / 2, (s - top) / r), d = Math.max(0, s - top - r * Math.PI / 2);
      return [x, y0 - r * (1 - Math.cos(a)) - d + 0.011 * g * Math.cos(a), zi - top - r * Math.sin(a) - 0.012 * smooth(0, 0.2, d) - g * Math.sin(a) * (0.012 + 0.016 * smooth(0, 0.3, d))];
    };
    b.surface(at, 60, 46, p.tecido, p.cor, { dens: 70, flip: false, uv: (u, v) => [u * p.largura, v * L] });
    for (const f of [(t) => at(0, t), (t) => at(1, t), (t) => at(t, 0), (t) => at(t, 1)]) b.tube(Array.from({ length: 37 }, (_, i) => f(i / 36)), 0.0038, 5, p.tecido, p.cor, { dens: 25 }); // barra
  },
});

const mesaCentro = peca('Mesa de centro', 'Sala', {
  campos: { raio: medida('Raio', 0.4, 0.2, 0.6), altura: medida('Altura', 0.36, 0.25, 0.6), material: material('Material do tampo', 'stone', ['stone', 'wood']), cor: cor('Cor do tampo', [0.66, 0.645, 0.62]), pes: numero('Pés', 4, 3, 6, true), metal: cor('Cor dos pés', 'black') },
  topo: (p) => p.altura,
  ocupa: (p) => { const r = p.raio * 0.85; return [[-r, -r, r, r]]; },
  monta(b, p) {
    const { raio: r, altura: h } = p, q = r * 0.82;
    b.lathe([[0.0005, h - 0.024], [r - 0.004, h - 0.024], [r, h - 0.02], [r, h - 0.004], [r - 0.004, h], [0.0005, h]], 56, p.material, p.cor, { dens: 90 });
    for (let i = 0; i < p.pes; i++) { const a = i / p.pes * Math.PI * 2 + 0.5, x = q * Math.cos(a), z = q * Math.sin(a); b.tube([[x, h - 0.024, z], [x, 0.006, z]], 0.009, 8, M.matte, p.metal); }
    b.tube(Array.from({ length: 41 }, (_, i) => [q * Math.cos(i / 20 * Math.PI), 0.007, q * Math.sin(i / 20 * Math.PI)]), 0.007, 8, M.matte, p.metal);
  },
});

const tigela = peca('Tigela', 'Sala', {
  apoio: 'mesa', campos: { raio: medida('Raio', 0.1, 0.06, 0.16), altura: medida('Altura', 0.056, 0.04, 0.09), cor: cor('Cor', [0.2, 0.23, 0.2]) },
  monta(b, p) {
    const k = p.raio / 0.1, e = p.altura - 0.056, P = [[0.0005, 0.001], [0.045, 0.001], [0.085, 0.03 + e * 0.5], [0.1, 0.055 + e], [0.096, 0.056 + e], [0.08, 0.034 + e * 0.5], [0.04, 0.008], [0.0005, 0.007]];
    b.lathe(P.map(([r, y]) => [r * k, y]), 30, M.matte, p.cor, { crease: 1.2 });
  },
});

const poltrona = peca('Poltrona', 'Sala', {
  campos: { largura: medida('Largura', 0.72, 0.62, 0.95), profundidade: medida('Profundidade', 0.72, 0.64, 0.85), assento: medida('Altura do assento', 0.43, 0.36, 0.5), tecido: material('Tecido', 'uphol', TECIDOS), cor: cor('Cor do tecido', [0.4, 0.17, 0.08]), madeira: cor('Madeira', 'walnut') },
  topo: (p) => p.assento,
  ocupa: (p) => { const x = p.largura / 2 - 0.02, z = p.profundidade / 2 - 0.02; return [[-x, -z, x, z]]; },
  monta(b, p) {
    const x = p.largura / 2 - 0.03, f = p.profundidade / 2, t = -f, y = p.assento - 0.43, W = p.madeira, c = p.cor; // f: frente, t: trás
    for (const s of [-1, 1]) {
      b.tube([[s * x, 0, f - 0.05], [s * x, 0.3 + y, f - 0.06], [s * x, 0.55 + y, f - 0.07]], 0.017, 10, M.wood, W, { caps: true }); b.tube([[s * x, 0, t], [s * x, 0.3 + y, t + 0.05], [s * x, 0.56 + y, t + 0.06]], 0.017, 10, M.wood, W, { caps: true });
      b.box([s * x - 0.03, 0.55 + y, t], [s * x + 0.03, 0.575 + y, f], M.wood, W, { r: 0.01, k: 3, grain: 2 }); b.box([s * x - 0.012, 0.25 + y, t + 0.05], [s * x + 0.012, 0.29 + y, f - 0.05], M.wood, W, { r: 0.004, grain: 2 });
    }
    for (const z of [t + 0.07, f - 0.08]) b.box([-x, 0.25 + y, z - 0.015], [x, 0.29 + y, z + 0.015], M.wood, W, { r: 0.004 });
    b.with([T.move(0, 0.29 + y, 0), T.rotX(-0.07)], () => soft(b, [0.03 - x, 0, t + 0.08], [x - 0.03, 0.14, f - 0.03], 0.05, p.tecido, c, [0, 0.03, 0.01], 14, { jeito: assentou(b.seed, 0.012), vivo: [1, 1] }));
    b.with([T.move(0, 0.4 + y, t + 0.09), T.rotX(-0.28)], () => soft(b, [0.03 - x, 0, -0.08], [x - 0.03, 0.52, 0.06], 0.05, p.tecido, c, [0, 0.01, 0.035], 14, { jeito: encostou(b.seed + 1, 1), vivo: [2, 1] }));
  },
});

// ---------- rack suspenso: vão aberto no meio e uma porta de cada lado
const rack = peca('Rack suspenso', 'Sala', {
  campos: {
    largura: medida('Largura', 2, 1.2, 2.8), altura: medida('Altura do móvel', 0.3, 0.2, 0.5), profundidade: medida('Profundidade', 0.4, 0.3, 0.5), piso: medida('Distância do chão', 0.24, 0.1, 0.6),
    vao: medida('Vão aberto do meio', 0.66, 0.4, 1), portas: opcao('Portas', 'ripadas', { ripadas: 'Ripadas', lisas: 'Lisas' }), madeira: cor('Madeira', 'walnut'),
  },
  topo: (p) => p.piso + p.altura,
  ocupa: (p) => [[-p.largura / 2 - 0.02, 0, p.largura / 2 + 0.02, p.profundidade + 0.02]],
  monta(b, p) {
    const a1 = p.largura / 2, a0 = -a1, z = p.profundidade, y0 = p.piso, y1 = y0 + p.altura, ya = y0 + 0.022, yb = y1 - 0.022, v = Math.min(p.vao, p.largura - 0.6) / 2, W = p.madeira, o = { r: 0.004, k: 1, skip: '-z' };
    b.box([a0, y0, 0], [a1, ya, z], M.wood, W, o); b.box([a0, yb, 0], [a1, y1, z], M.wood, W, { ...o, dens: 90 });
    for (const x of [a0, -v - 0.02, v, a1 - 0.02]) b.box([x, ya, 0], [x + 0.02, yb, z - 0.004], M.wood, W, { ...o, grain: 1 });
    b.box([a0 + 0.02, ya, 0], [a1 - 0.02, yb, 0.01], M.matte, V.mul(W, 0.5), { skip: '-z-y+y-x+x' });
    for (const [q0, q1] of [[a0 + 0.022, -v - 0.022], [v + 0.022, a1 - 0.022]]) {
      const n = p.portas === 'ripadas' ? Math.round((q1 - q0) / 0.0391) : 1, s = (q1 - q0) / n; // uma ripa a cada 4 cm, mais ou menos
      for (let i = 0; i < n; i++) b.box([q0 + i * s + 0.002, ya + 0.004, z - 0.02], [q0 + (i + 1) * s - 0.002, yb - 0.004, z - 0.002], M.wood, V.mul(W, 1.05 + 0.25 * b.rnd()), { r: 0.005, k: 1, grain: n > 1 ? 1 : 0, dens: 40, skip: '-z' });
    }
  },
});

// ---------- estante aberta: o primeiro nível fica a 10 cm do chão e o último na altura do móvel; entre eles, vãos iguais (de 2 em 2 cm)
function niveis({ altura, niveis }) {
  const n = Math.min(niveis, 1 + Math.floor((altura - 0.1) / 0.22)), s = Math.round((altura - 0.1) / (n - 1) / 0.02 + 1e-6) * 0.02; return Array.from({ length: n }, (_, i) => (i === n - 1 ? altura : 0.1 + i * s));
}
const estante = peca('Estante aberta', 'Sala', {
  campos: { largura: medida('Largura', 0.75, 0.4, 1.4), altura: medida('Altura', 2.05, 0.7, 2.4), profundidade: medida('Profundidade', 0.32, 0.22, 0.45), niveis: numero('Níveis', 6, 2, 8, true), madeira: cor('Prateleiras', 'lightOak'), metal: cor('Estrutura', 'black') },
  topo: (p) => p.altura + 0.026,
  ocupa: (p) => [[-p.largura / 2 - 0.02, 0, p.largura / 2 + 0.02, p.profundidade + 0.01]],
  monta(b, p) {
    const s1 = p.largura / 2, s0 = -s1, d = p.profundidade;
    for (const x of [s0, s1 - 0.022]) for (const z of [0.02, d - 0.026]) b.box([x, 0, z], [x + 0.022, p.altura, z + 0.022], M.matte, p.metal, { r: 0.002, k: 1, skip: '-y' });
    for (const y of niveis(p)) b.box([s0 - 0.004, y, 0.014], [s1 + 0.004, y + 0.026, d], M.wood, p.madeira, { r: 0.003, k: 1, dens: 70 });
  },
});

const esferas = peca('Esferas de madeira', 'Sala', {
  apoio: 'mesa', campos: { raio: medida('Raio da maior', 0.045, 0.03, 0.07), quantidade: numero('Quantidade', 3, 1, 4, true), madeira1: cor('Madeira 1', 'walnut'), madeira2: cor('Madeira 2', 'lightOak') },
  monta(b, p) {
    const k = p.raio / 0.045, m = (p.quantidade - 1) / 2;
    for (let i = 0; i < p.quantidade; i++) { const r = (0.045 - i * 0.008) * k; b.sphere([(i - m) * 0.075 * k, r, (i - m) * 0.02 * k], r, M.wood, i % 2 ? p.madeira2 : p.madeira1, 18); }
  },
});

export default { sofa, manta, 'mesa-centro': mesaCentro, tigela, poltrona, 'rack-suspenso': rack, estante, esferas };
