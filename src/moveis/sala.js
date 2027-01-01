import { assentar, topoAssento, ceder, apertar } from '../tecido.js';
// Sala de estar: sofá, manta, mesas de centro, poltrona, rack suspenso, estante e enfeites.
import { T, V, noise2, smooth, lerp, hash } from '../geometry.js';
import { M } from '../materials.js';
import { C, subdivBox, soft, assentou, encostou } from '../parts.js';
import { peca, medida, numero, cor, liga, opcao, material } from './campos.js';

const TECIDOS = ['uphol', 'cotton', 'knit'];

// ---------- sofá: encosta na parede (z = 0) com 7 cm de folga; a chaise fica do lado +x
const SOFA_FOLGA = 0.07;
function assentos({ largura, chaise, larguraChaise }) { // divisões entre as almofadas do assento
  const a = -largura / 2 + 0.205, c = largura / 2 - 0.205, fim = chaise ? c - Math.min(larguraChaise, (c - a) / 2) : c, n = Math.max(1, Math.round((fim - a) / 0.9));
  const div = Array.from({ length: n + 1 }, (_, i) => lerp(a, fim, i / n)); if (chaise) div.push(c); return div;
}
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
    const base = b.patches.length; b.box([x0 + 0.02, 0.1, zf + 0.04], [x1 - 0.02, ya - 0.165, zb - 0.02], F, c, { r: 0.02, k: 2 }); if (p.chaise) b.box([xc, 0.1, zc + 0.04], [x1 - 0.2, ya - 0.165, zf + 0.06], F, c, { r: 0.02, k: 2 });
    // bainha da base: um cordão em cada lado à vista, com a luz da face em que está
    const bainha = (face, de, ate, n) => b.detalhe((d) => d.tube(Array.from({ length: 9 }, (_, i) => [0, 1, 2].map((e) => lerp(de[e], ate[e], i / 8))), 0.0036, 4, F, V.mul(c, 0.94), { dens: 25, fora: Array(9).fill(n) }), b.patches[base + face]);
    bainha(4, [x0 + 0.2, 0.125, zf + 0.04], [p.chaise ? xc : x1 - 0.2, 0.125, zf + 0.04], [0, 0, -1]);
    if (p.chaise) { bainha(10, [xc + 0.02, 0.125, zc + 0.04], [x1 - 0.22, 0.125, zc + 0.04], [0, 0, -1]); bainha(6, [xc, 0.125, zc + 0.06], [xc, 0.125, zf + 0.04], [-1, 0, 0]); }
    // braços: o meio na medida e as bordas recuadas, topo cedido onde o antebraço apoia e um cordão em volta do painel da frente
    for (const [k, x] of [x0, x1 - 0.2].entries()) { const fora = k ? 1 : -1, uso = lerp(-0.45, 0.05, hash(b.seed * 31 + k)); soft(b, [x, 0.1, zf], [x + 0.2, ya + 0.175, zb], 0.06, F, c, [0, 0, 0], 12, { reto: true, costuras: [[2, -1]], jeito: ([x, y, z], [u, v, w]) => {
      const t = Math.max(0, v), g = (1 - v * v) * (1 - w * w); return [x - fora * 0.012 * (1 - g) * Math.max(0, u * fora), y - 0.011 * t * Math.exp(-((w - uso) ** 2) * 4) * (1 - 0.4 * u * u) + 0.004 * t * noise2(z * 5, k * 3 + b.seed, 6), z + 0.01 * Math.max(0, -w) * (1 - (1 - u * u) * (1 - v * v))]; } }); }
    soft(b, [x0 + 0.17, 0.12, zb - 0.18], [x1 - 0.17, p.altura, zb], 0.06, F, c, [0, 0, 0], 12, { reto: true, jeito: ([x, y, z], [u, v, w]) => [x, y - 0.005 * Math.max(0, v) * (1 - u * u), z - 0.012 * Math.max(0, w) * (1 - (1 - u * u) * (1 - v * v))] });
    const inicio = b.patches.length;
    for (let i = 0; i < n; i++) { const longa = p.chaise && i === n - 1; soft(b, [div[i] + (i ? 0.002 : 0), ya - 0.17, longa ? zc : zf - 0.02], [div[i + 1] - (i < n - 1 ? 0.002 : 0), ya, zb - 0.13], 0.05, F, c, [0, longa ? 0.026 : 0.028, 0.012], 14, { jeito: assentou(b.seed + i, longa ? 0.006 : 0.015), vivo: [1, 1] }); }
    for (const face of b.patches.slice(inicio)) face.assento = true;
    const estofado = (de, passo, face) => { for (let i = 0; i < n; i++) { const partes = b.patches.slice(de + i * passo, de + (i + 1) * passo), id = `${b.part}/${de}/${i}`; for (const q of partes) q.cede = id; partes[face].refina = 2; } }; // cada almofada cede sozinha e só ganha pontos se algo pesar nela
    estofado(inicio, 7, 3); const encosto = b.patches.length;
    for (let i = 0; i < n; i++) b.with([T.move(0, ya - 0.005, zb - 0.36), T.rotX(0.2)], () => soft(b, [div[i] + (i ? 0 : 0.005), -0.01, -0.035], [div[i + 1] - (i < n - 1 ? 0.01 : 0.005), p.altura - ya + 0.095, 0.17], 0.09, F, c, [0.012, 0.038, 0.075], 18, { jeito: encostou(b.seed + 40 + i, -1), vivo: [2, -1] }));
    estofado(encosto, 7, 4);
    const pes = [[x0 + 0.08, zf + 0.1], [x0 + 0.08, zb - 0.08], [x1 - 0.08, zf + 0.1], [x1 - 0.08, zb - 0.08]]; if (p.chaise) pes.push([xc + 0.08, zc + 0.12], [x1 - 0.28, zc + 0.12]); if (p.largura > 2.6) pes.push([0, zf + 0.1], [0, zb - 0.08]);
    for (const [x, z] of pes) b.with(T.move(x, 0.012, z), () => b.lathe([[0.014, 0], [0.02, 0.092]], 12, M.wood, p.pes));
  },
});

// manta caída na borda da frente do assento (z = 0); a parte solta para antes de encostar no chão. Fora da chaise, o assento livre tem uns 50 cm: diminua "sobre"
const manta = peca('Manta', 'Sala', {
  frente: 'norte', apoio: 'mesa',
  campos: { largura: medida('Largura', 0.6, 0.35, 0.8), comprimento: medida('Comprimento', 1.05, 0.7, 1.3), sobre: medida('Parte sobre o assento', 0.62, 0.3, 0.9), tecido: material('Tecido', 'knit', ['knit', 'cotton', 'uphol']), cor: cor('Cor', [0.5, 0.36, 0.14]) },
  monta(b, p, { altura }) {
    const top = p.sobre, r = 0.06, L = Math.min(p.comprimento, top + r * Math.PI / 2 + Math.max(0, altura - 0.06)), z0 = top + 0.045, h = p.largura / 2;
    // pregas soltas: cada uma nasce em um ponto, serpenteia e morre. Só somam altura, então o tecido nunca entra no assento
    const pregas = [[0.1, 0.03, 0.9, 0.1], [0.27, 0.019, 0.55, 0.45], [0.43, 0.04, 1.1, 0.25], [0.63, 0.022, 0.6, 0], [0.76, 0.034, 0.8, 0.5], [0.93, 0.024, 0.7, 0.3]];
    const prega = (u, s) => pregas.reduce((t, [c, l, k, n], i) => t + k * smooth(n * top, n * top + 0.35, s) * (0.75 + 0.5 * noise2(s * 2.4, i * 3.7, 9)) * Math.exp(-(((u - c - 0.045 * noise2(s * 2.1, i * 2.3, 4)) * p.largura / l) ** 2)), 0);
    const antes = topoAssento(b), marca = []; // o assento cede 3 mm sob a manta dobrada
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 14; j++) { const x = lerp(0.04 - h, h - 0.04, i / 12), z = lerp(-0.05, 0.09 - top, j / 14), y = antes(x, z); if (y !== null) marca.push([b.stack.reduceRight((q, f) => f(q), [x, y, z]), [0, -0.003, 0]]); }
    ceder(b.patches.filter((q) => q.assento), marca, 0.03, 0.03);
    const apoio = topoAssento(b);
    const at = assentar(60, 46, (u, v) => {
      const s = v * L * (1 - 0.05 * u * smooth(0.5, 1, v)), g = prega(u, s), x = lerp(-h, h, u) * (1 - 0.05 * smooth(top, L, s)) + 0.02 * noise2(v * 3, 0.4, 5) + 0.04 * v + 0.012 * noise2(u * 2, s * 5, 6);
      const z = z0 - s - (0.03 * u + 0.014 * (1 + noise2(u * 3, 1.3, 7))) * (1 - smooth(0, top, s));
      if (s < top) {
        const limite = (apoio(x,z) ?? 0) + .0038;
        return { p:[x, limite + .008 + .012*g, z], n:[0,1,0], limite };
      }
      const a = Math.min(Math.PI/2,(s-top)/r), d = Math.max(0,s-top-r*Math.PI/2);
      const n = [0, Math.cos(a), -Math.sin(a)];
      const p = [x, .006-r*(1-Math.cos(a))-d, .045-r*Math.sin(a)-.012*smooth(0,.2,d)];
      // O tecido livre se abre sob a quina, com pregas de comprimentos diferentes.
      const livre = smooth(0,.22,d);
      p[1] += livre * (.023 * noise2(u*5,1,23) + .024*g - .018*Math.sin(u*5));
      return {p:V.add(p,V.mul(n,(.014+.058*livre)*g)), n, limite:V.dot(p,n)};
    }, {gramatura:450, atrito:.95});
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
    // o assento se apoia nas duas travessas: a espuma sobe sobre elas em vez de atravessar
    const travessas = ([px, py, pz]) => { const falta = 0.2915 + y - py; if (falta <= 0) return [px, py, pz]; const k = Math.max(...[t + 0.07, f - 0.08].map((z) => 1 - smooth(0.018, 0.06, Math.abs(pz - z)))); return [px, py + falta * k, pz]; };
    const inicio = b.patches.length;
    b.with([travessas, T.move(0, 0.29 + y, 0), T.rotX(-0.07)], () => soft(b, [0.03 - x, 0, t + 0.08], [x - 0.03, 0.14, f - 0.03], 0.065, p.tecido, c, [0.006, 0.03, 0.014], 16, { jeito: assentou(b.seed, 0.026, 0.006), vivo: [1, 1], costuras: [[1, -1]] }));
    const encosto = b.patches.length;
    b.with([T.move(0, 0.4 + y, t + 0.09), T.rotX(-0.28)], () => soft(b, [0.034 - x, 0, -0.08], [x - 0.034, 0.52, 0.06], 0.064, p.tecido, c, [0.003, 0.016, 0.05], 18, { jeito: encostou(b.seed + 1, 1, 0.012), vivo: [2, 1], costuras: [[2, -1]] }));
    apertar(b.patches.slice(inicio, encosto), b.patches.slice(encosto)); // o encosto pesa no assento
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
      b.detalhe(d => {
        // Contraface de 12 mm atrás das ripas, sem fechar as juntas do perímetro.
        if (n > 1) d.box([q0 + .004, ya + .005, z - .032], [q1 - .004, yb - .005, z - .020], M.wood, V.mul(W, .36), { grain: 1 });
        // Pega dobrada sobre a borda superior, junto ao nicho central.
        const x = q0 < 0 ? q1 - .124 : q0 + .024;
        d.box([x, yb - .004, z - .016], [x + .1, yb - .002, z + .004], M.escovado, C.brass, { r: .0008, k: 1 });
        d.box([x, yb - .013, z + .002], [x + .1, yb - .003, z + .004], M.escovado, C.brass, { r: .0008, k: 1 });
      });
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
    // Pequenos anéis de apoio impedem que as esferas rolem. A distância
    // entre centros considera os dois raios, inclusive no par maior.
    for (let i = 0; i < p.quantidade; i++) {
      const r = (.045 - i * .008) * k, x = (i - m) * .078 * k, z = [0, .038, -.019, .014][i] * k;
      b.sphere([x, r, z], r, M.wood, i % 2 ? p.madeira2 : p.madeira1, 18);
      b.detalhe(d => d.with(T.move(x, 0, z), () => {
        d.lathe([[r * .38, 0], [r * .38, r * .06], [r * .33, r * .06], [r * .33, 0]], 20, M.metal, C.brass);
      }));
    }
  },
});

export default { sofa, manta, 'mesa-centro': mesaCentro, tigela, poltrona, 'rack-suspenso': rack, estante, esferas };
