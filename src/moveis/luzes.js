// Luminárias. Cada uma traz a própria luz: cor e força entram no circuito do item, e "luzes" descreve de onde ela sai.
import { T, V } from '../geometry.js';
import { M } from '../materials.js';
import { C, downlight } from '../parts.js';
import { PERFIS } from '../fotometria.js';
import { peca, medida, numero, opcao, cor } from './campos.js';

const MORNA = { cor: [1, 0.67, 0.36], brilho: { cor: [1, 0.66, 0.34], forca: 1.15 } };
const ring = (b, r, y, t) => b.tube(Array.from({ length: 41 }, (_, i) => [r * Math.cos(i / 20 * Math.PI), y, r * Math.sin(i / 20 * Math.PI)]), t, 6, M.matte, [0.5, 0.42, 0.32]);

const plafon = peca('Plafon', 'Luzes', {
  apoio: 'teto', campos: { raio: medida('Raio', 0.25, 0.12, 0.4), aro: cor('Aro', [0.5, 0.49, 0.47]) },
  luz: { nome: 'Teto', alvo: 'luz do teto', cor: [1, 0.86, 0.68], forca: 30, brilho: { cor: [1, 0.88, 0.72], forca: 3.2 } },
  luzes: ({ raio }) => [{ type: 'disk', p: [0, -0.105, 0], d: [0, -1, 0], r: raio * 0.84, n: 32 }], alvos: ({ raio }) => [{ p: [0, -0.07, 0], r: raio + 0.03 }],
  monta(b, { raio: r, aro }) {
    b.lathe([[r - 0.022, -0.094], [r - 0.005, -0.094], [r, -0.089], [r, 0]], 48, M.metal, aro);
    b.lathe([[0.0005, -0.1], [r * 0.32, -0.099], [r * 0.6, -0.0965], [r * 0.8, -0.093], [r - 0.021, -0.088]], 48, M.panel, C.white, { crease: 2 });
  },
});
const embutido = peca('Luz embutida', 'Luzes', {
  apoio: 'teto', campos: { raio: medida('Raio', 0.05, 0.03, 0.2), perfil: opcao('Facho', 'difuso', { difuso: 'espalha por igual', ...Object.fromEntries(Object.entries(PERFIS).map(([k, v]) => [k, v.nome])) }), mira: numero('Inclinação do facho para a frente, em graus (só com um facho escolhido)', 0, 0, 40) },
  luz: { nome: 'Spots', alvo: 'luz', cor: [1, 0.85, 0.66], forca: 125, brilho: { cor: [1, 0.88, 0.72], forca: 7 } },
  luzes: ({ raio: r, perfil, mira }) => [{ ...(perfil !== 'difuso' && { perfil, eixo: [0, -Math.cos(mira * Math.PI / 180), Math.sin(mira * Math.PI / 180)] }), type: 'disk', p: [0, r > 0.08 ? -0.022 : -0.014, 0], d: [0, -1, 0], r, n: r > 0.1 ? 24 : 14 }], alvos: ({ raio: r }) => (r > 0.1 ? [{ p: [0, 0, 0], r: r + 0.07 }] : []),
  monta: (b, { raio }) => downlight(b, 0, 0, 0, raio, M.spot),
});
const pendente = peca('Pendente', 'Luzes', {
  apoio: 'teto', campos: { fio: medida('Fio', 1.03, 0.3, 2), raio: medida('Raio', 0.17, 0.1, 0.3), fora: cor('Cúpula por fora', [0.035, 0.05, 0.045]), dentro: cor('Cúpula por dentro', [0.62, 0.5, 0.33]), metal: cor('Metal', 'brass') },
  luz: { nome: 'Pendentes', alvo: 'pendentes', cor: [1, 0.72, 0.42], forca: 0.75, brilho: { cor: [1, 0.74, 0.45], forca: 9 } },
  luzes: ({ fio, raio }) => [{ type: 'bulb', p: [0, 0.07 * raio / 0.17 - fio, 0], r: 0.035, n: 20 }], alvos: ({ fio, raio }) => [{ p: [0, 0.08 - fio, 0], r: raio + 0.03 }],
  monta(b, { fio, raio, fora, dentro, metal }) {
    const k = raio / 0.17, s = (list) => list.map(([r, y]) => [r > 0.001 ? r * k : r, y * k]);
    b.with(T.move(0, -fio, 0), () => {
      b.lathe(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 1.42; return [0.17 * k * Math.cos(a), 0.172 * k * Math.sin(a)]; }), 56, M.matte, fora, { crease: 3 }); b.lathe(s([[0.026, 0.168], [0.022, 0.2], [0.0005, 0.205]]), 24, M.metal, metal);
      b.surface((u, v) => { const a = u * Math.PI * 2, t = v * 1.45; return [0.167 * k * Math.cos(t) * Math.cos(a), (0.001 + 0.16 * Math.sin(t)) * k, 0.167 * k * Math.cos(t) * Math.sin(a)]; }, 56, 12, M.matte, dentro, {});
      b.lathe(s([[0.167, 0.001], [0.17, 0]]), 56, M.metal, metal); b.sphere([0, 0.07 * k, 0], 0.037, M.bulb, C.white, 16); b.lathe(s([[0.02, 0.1], [0.02, 0.16]]), 12, M.metal, metal);
      b.tube([[0, 0.2 * k, 0], [0, fio - 0.02, 0]], 0.003, 6, M.matte, C.black); b.lathe([[0.0005, fio - 0.025], [0.05, fio - 0.025], [0.05, fio]], 24, M.matte, C.black);
    });
  },
});

const abajur = peca('Abajur', 'Luzes', {
  apoio: 'mesa', campos: { altura: medida('Altura', 0.445, 0.3, 0.7), base: cor('Base', [0.5, 0.46, 0.4]), cupula: cor('Cúpula', [0.75, 0.68, 0.56]), metal: cor('Metal', 'brass') },
  luz: { nome: 'Abajures', alvo: 'abajures', forca: 0.42, ...MORNA },
  luzes({ altura }) { const k = altura / 0.445; return [{ type: 'bulb', p: [0, 0.35 * k, 0], r: 0.026 * k, n: 20, shade: { r0: 0.145 * k, r1: 0.105 * k, y0: 0.255 * k, y1: altura, k: 5.5 } }]; },
  alvos: ({ altura }) => [{ p: [0, altura * 0.72, 0], r: altura * 0.45 }],
  monta(b, { altura, base, cupula, metal }) {
    const k = altura / 0.445, s = (list) => list.map(([r, y]) => [r > 0.001 ? r * k : r, y * k]), rim = [[0.145 * k, 0.255 * k], [0.105 * k, altura]];
    b.lathe(s([[0.0005, 0.001], [0.05, 0.001], [0.056, 0.006], [0.064, 0.03], [0.07, 0.06], [0.071, 0.085], [0.066, 0.115], [0.052, 0.145], [0.033, 0.168], [0.02, 0.183], [0.015, 0.196], [0.014, 0.205], [0.0005, 0.206]]), 32, M.gloss, base, { dens: 110 });
    b.lathe(s([[0.007, 0.2], [0.007, 0.32]]), 10, M.metal, metal); b.lathe(s([[0.012, 0.3], [0.012, 0.322]]), 12, M.metal, metal);
    b.sphere([0, 0.35 * k, 0], 0.028 * k, M.bulb, C.white, 14); b.lathe(rim, 48, M.shade, cupula); for (const [r, y] of rim) ring(b, r, y, 0.0022);
  },
});
const luminariaPiso = peca('Luminária de piso', 'Luzes', {
  campos: { altura: medida('Altura', 1.62, 1.2, 2), raio: medida('Raio da cúpula', 0.21, 0.14, 0.3), cupula: cor('Cúpula', [0.75, 0.68, 0.56]), metal: cor('Metal', 'brass') },
  luz: { nome: 'Luminária', alvo: 'luminária', forca: 1.05, ...MORNA }, ocupa: () => [[-0.14, -0.14, 0.14, 0.14]],
  luzes: ({ altura, raio }) => [{ type: 'bulb', p: [0, altura - 0.13, 0], r: 0.028, n: 20, shade: { r0: raio, r1: raio - 0.04, y0: altura - 0.26, y1: altura, k: 3 } }], alvos: ({ altura, raio }) => [{ p: [0, altura - 0.13, 0], r: raio + 0.03 }],
  monta(b, { altura: h, raio: r, cupula, metal }) {
    b.lathe([[0.0005, 0.001], [0.135, 0.001], [0.14, 0.006], [0.138, 0.018], [0.02, 0.024], [0.011, 0.04]], 36, M.metal, metal, { crease: 1 }); b.lathe([[0.011, 0.04], [0.011, h - 0.22]], 12, M.metal, metal);
    b.sphere([0, h - 0.13, 0], 0.03, M.bulb, C.white, 14); b.lathe([[r, h - 0.26], [r - 0.04, h]], 48, M.shade, cupula);
    ring(b, r, h - 0.26, 0.0025); ring(b, r - 0.04, h, 0.0025);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.tube([[0, h - 0.235, 0], [(r - 0.004) * Math.cos(a), h - 0.235, (r - 0.004) * Math.sin(a)]], 0.002, 5, M.metal, metal); }
  },
});

// braço articulado: base na origem, foco virado para baixo e um pouco para o lado
const FOCO = { p: [-0.26, 0.45, -0.16], d: V.norm([-0.12, -1, -0.28]) };
const luminariaMesa = peca('Luminária de mesa', 'Luzes', {
  frente: 'oeste', apoio: 'mesa', campos: { cor: cor('Cor', [0.05, 0.05, 0.052]), metal: cor('Articulações', 'brass') },
  luz: { nome: 'Mesa', alvo: 'luminária da mesa', cor: [1, 0.8, 0.55], forca: 26, brilho: { cor: [1, 0.82, 0.6], forca: 7 } },
  luzes: () => [{ type: 'disk', ...FOCO, r: 0.035, n: 24 }], alvos: () => [{ p: [-0.19, 0.45, -0.09], r: 0.18 }],
  monta(b, { cor: mt, metal }) {
    const L = FOCO, j1 = [0.07, 0.38, 0.06], j2 = [-0.15, 0.58, -0.105], head = V.sub(L.p, V.mul(L.d, 0.085));
    b.lathe([[0.0005, 0.001], [0.085, 0.001], [0.088, 0.006], [0.085, 0.017], [0.02, 0.021], [0.011, 0.025], [0.011, 0.05], [0.0005, 0.051]], 36, M.matte, mt);
    b.tube([[0, 0.04, 0], j1], 0.0065, 10, M.matte, mt); b.tube([j1, j2], 0.0065, 10, M.matte, mt); b.tube([j2, head], 0.0055, 8, M.matte, mt);
    b.sphere(j1, 0.014, M.metal, metal, 12); b.sphere(j2, 0.014, M.metal, metal, 12);
    const ax = V.mul(L.d, -1), sx = V.norm(V.cross([0, 0, 1], ax)), sz = V.cross(sx, ax);
    b.with([T.move(...L.p), (p) => V.add(V.add(V.mul(sx, p[0]), V.mul(ax, p[1])), V.mul(sz, p[2]))], () => {
      b.lathe([[0.068, -0.012], [0.062, 0.015], [0.045, 0.05], [0.027, 0.075], [0.018, 0.09], [0.0005, 0.092]], 32, M.matte, mt, { crease: 2 });
      b.lathe([[0.0005, 0.07], [0.026, 0.066], [0.043, 0.046], [0.0605, 0.013], [0.0665, -0.012]], 32, M.bulb, [0.22, 0.21, 0.19], { crease: 2 });
      b.sphere([0, 0.024, 0], 0.024, M.bulb, C.white, 14);
    });
  },
});
export default { plafon, embutido, pendente, abajur, 'luminaria-piso': luminariaPiso, 'luminaria-mesa': luminariaMesa };
