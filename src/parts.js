// Cores e peças reutilizadas nos cômodos.
import { T, V, noise2, fbm, lerp } from './geometry.js';
import { M } from './materials.js';

// Cores em espaço linear
export const C = {
  white: [0.78, 0.76, 0.72], wall: [0.72, 0.68, 0.61], sage: [0.27, 0.32, 0.27], ceil: [0.82, 0.81, 0.79],
  oak: [0.45, 0.3, 0.175], walnut: [0.2, 0.105, 0.055], lightOak: [0.52, 0.36, 0.22],
  sheet: [0.8, 0.78, 0.74], duvet: [0.74, 0.715, 0.67], linen: [0.62, 0.55, 0.45], charcoal: [0.055, 0.055, 0.06],
  black: [0.018, 0.018, 0.02], terracotta: [0.46, 0.17, 0.085], mustard: [0.52, 0.31, 0.08], steel: [0.62, 0.61, 0.6], brass: [0.7, 0.48, 0.22],
  vinho: [0.35, 0.06, 0.04], marinho: [0.05, 0.11, 0.2], areia: [0.55, 0.5, 0.42], mata: [0.08, 0.16, 0.11], ocre: [0.5, 0.28, 0.06], grafite: [0.03, 0.03, 0.035], gelo: [0.62, 0.6, 0.56], ameixa: [0.2, 0.09, 0.13], petroleo: [0.12, 0.25, 0.3], tijolo: [0.45, 0.2, 0.14],
};

export const ridge = (n) => Math.pow(1 - Math.min(1, Math.sqrt(n * n + 0.012)), 3); // crista suave, sem quina

export function pillow(b, w, h, t, mat, tint, seed, fns) {
  b.with(fns, () => {
    for (const s of [1, -1]) b.surface((u, v) => {
      const a = Math.sin((u - 0.5) * Math.PI), c = Math.sin((v - 0.5) * Math.PI);
      const x = (w / 2) * a * (1 - 0.055 * (1 - c * c) * a * a), y = (h / 2) * c * (1 - 0.075 * (1 - a * a) * c * c);
      const e = Math.pow(Math.max(0, (1 - a * a * a * a) * (1 - c * c * c * c)), 0.55);
      const wr = 0.016 * fbm(x * 5 + seed, y * 5, 3, seed) + 0.01 * ridge(noise2(x * 5 + y * 3, y * 6 - x * 2, seed + 9) * 1.8);
      return [x, y, s * e * (t / 2 + wr) * (1 - 0.18 * Math.exp(-(a * a + c * c) * 3) * (s > 0 ? 1 : 0))];
    }, 30, 22, mat, tint, { flip: s < 0, dens: 90, uv: (u, v) => [u * w, v * h] });
  });
}

export function book(b, w, h, t, col, fns) { // deitado: w(x) h(z) t(y)
  b.with(fns, () => {
    b.box([-w / 2, 0, -h / 2], [w / 2, 0.003, h / 2], M.matte, col, { r: 0.001, k: 1 });
    b.box([-w / 2, t - 0.003, -h / 2], [w / 2, t, h / 2], M.matte, col, { r: 0.001, k: 1 });
    b.box([-w / 2, 0.002, -h / 2], [-w / 2 + 0.003, t - 0.002, h / 2], M.matte, col);
    b.box([-w / 2 + 0.003, 0.003, -h / 2 + 0.004], [w / 2 - 0.004, t - 0.003, h / 2 - 0.004], M.matte, [0.7, 0.65, 0.54]);
  });
}
export const BOOKC = [C.vinho, C.marinho, C.areia, C.mata, C.ocre, C.grafite, C.gelo, C.ameixa, C.petroleo, C.tijolo];

export function bookRow(b, x, y, z0, z1, depth) { // livros em pé, lombada para -x
  let z = z0, i = 0;
  while (true) {
    const t = lerp(0.016, 0.042, b.rnd()), h = lerp(0.17, 0.25, b.rnd()), w = lerp(0.12, depth, b.rnd()); if (z + t > z1) break;
    const c = BOOKC[Math.floor(b.rnd() * BOOKC.length)], x0 = x + 0.01 + b.rnd() * 0.012;
    b.box([x0, y, z], [x0 + w, y + h, z + t - 0.0012], M.matte, c, { r: 0.0025, k: 1, skip: '-y' });
    if (b.rnd() > 0.4) { const g = b.rnd() > 0.5 ? C.brass : [0.65, 0.62, 0.55]; for (const q of [0.16, 0.8]) b.box([x0 - 0.0006, y + h * q, z + 0.003], [x0 + 0.002, y + h * q + 0.006, z + t - 0.0042], M.matte, g, { skip: '+x' }); }
    z += t; i++;
  }
  return z;
}

export function subdivBox(b, min, max, r, mat, tint, N = 16) { // caixa arredondada com faces subdivididas, para poder curvar
  const c = V.mul(V.add(min, max), 0.5), h = V.mul(V.sub(max, min), 0.5);
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    let u = (a + 1) % 3, v = (a + 2) % 3; if (s < 0) [u, v] = [v, u];
    const f = (t, H) => { const x = (t * 2 - 1), k = r / H; const e = Math.abs(x); // concentra vértices nas bordas
      return Math.sign(x) * (e < 0.6 ? (e / 0.6) * (H - r) : H - r + r * Math.tan((Math.PI / 4) * (e - 0.6) / 0.4)) + 0 * k; };
    b.surface((p, q) => {
      const o = [0, 0, 0]; o[a] = s * h[a]; o[u] = f(p, h[u]); o[v] = f(q, h[v]);
      const inn = o.map((x, d) => Math.max(-(h[d] - r), Math.min(h[d] - r, x))), m = V.norm(V.sub(o, inn));
      return V.add(c, V.add(inn, V.mul(m, r)));
    }, h[u] < 0.05 ? 8 : N, h[v] < 0.05 ? 8 : N, mat, tint, { eps: 2e-3 });
  }
}

export function leaf(b, p, az, el, len, wid, tint, seg = 8, droop = 1.1) {
  const j = 0.8 + 0.4 * b.rnd(), col = V.mul(tint, j), roll = (b.rnd() - 0.5) * 0.7;
  b.surface((u, v) => {
    const w = wid * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.75), s = (u - 0.5) * 2;
    const ang = el - droop * v * v * 0.8, r = len * v, x = s * w, y = -0.18 * Math.abs(s) * -w + 0.03 * len * Math.sin(v * 9 + s * 2) * Math.abs(s);
    const cy = Math.sin(ang) * r + y * Math.cos(roll) + x * Math.sin(roll), cr = Math.cos(ang) * r;
    return [p[0] + Math.cos(az) * cr - Math.sin(az) * x, p[1] + cy, p[2] + Math.sin(az) * cr + Math.cos(az) * x];
  }, 6, seg, M.leaf, col, { uv01: true, dens: 70, eps: 0.02 });
}

export function plant(b, k = 1, pote = [0.62, 0.58, 0.52], folha = [0.065, 0.16, 0.045]) { // o canto das paredes fica em +X e -Z: as folhas encolhem desse lado
  b.with(T.move(0, 0, 0), () => {
    b.lathe([[0.0005, 0.02], [0.125, 0.02], [0.135, 0.03], [0.165, 0.3], [0.168, 0.33], [0.155, 0.332], [0.15, 0.29]], 40, M.matte, pote, { crease: 1.1 });
    b.lathe([[0.1535, 0.29], [0.0005, 0.297]], 24, M.soil, [0.05, 0.032, 0.02]);
    b.lathe([[0.12, 0], [0.12, 0.02]], 24, M.wood, C.walnut);
  });
  const stems = [[0.02, 0.01, 1.22, 0.05, 0.02], [-0.05, 0.03, 0.95, -0.1, 0.09], [0.03, -0.04, 0.78, 0.06, -0.07]];
  let i = 0;
  for (const [ox, oz, H, lx, lz] of stems) {
    const at = (t) => [ox + lx * t * t + 0.012 * Math.sin(t * 7), 0.28 + H * t, oz + lz * t * t + 0.012 * Math.cos(t * 6)];
    b.tube(Array.from({ length: 12 }, (_, k) => at(k / 11)), (t) => 0.011 - 0.006 * t, 8, M.matte, [0.16, 0.1, 0.055]);
    const n = Math.round(H * 15 * k);
    for (let k = 0; k < n; k++, i++) {
      const t = lerp(0.36, 1, k / (n - 1)), p = at(t), az = i * 2.399 + 0.5, toWall = Math.max(0, Math.cos(az)) + Math.max(0, -Math.sin(az));
      const L = lerp(0.27, 0.17, t) * (1 - 0.28 * toWall) * (0.85 + 0.3 * b.rnd());
      leaf(b, V.add(p, [Math.cos(az) * 0.015, 0, Math.sin(az) * 0.015]), az, lerp(0.35, 1.05, t) + 0.35 * toWall, L, L * 0.56, folha, 9);
    }
  }
}

// ---------- paredes com vãos. face: +1 ou -1 (lado para onde a parede olha); vãos: [a0, a1, y0, y1]
function wall(put, face, a0, a1, h, holes) {
  const seg = (p, q, y0, y1) => { if (q - p > 1e-4 && y1 - y0 > 1e-4) put(p, q, y0, y1); };
  // acima da porta sai junto; abaixo e acima da janela ficam para o fim. Mudar a ordem invalida a luz já calculada
  let a = a0; const late = []; for (const [p, q, y0, y1] of holes) { seg(a, p, 0, h); if (y0 > 0) late.push([p, q, 0, y0], [p, q, y1, h]); else seg(p, q, y1, h); a = q; } seg(a, a1, 0, h); for (const l of late) seg(...l);
}
export const wallZ = (b, z, face, x0, x1, h, holes, mat, tint, o = {}) => wall((p, q, y0, y1) => (face > 0
  ? b.quad([p, y0, z], [q - p, 0, 0], [0, y1 - y0, 0], mat, tint, { ...o, uv0: [p - x0, y0] }) : b.quad([q, y0, z], [p - q, 0, 0], [0, y1 - y0, 0], mat, tint, { ...o, uv0: [x1 - q, y0] })), face, x0, x1, h, holes);
export const wallX = (b, x, face, z0, z1, h, holes, mat, tint, o = {}) => wall((p, q, y0, y1) => (face < 0
  ? b.quad([x, y0, p], [0, 0, q - p], [0, y1 - y0, 0], mat, tint, { ...o, uv0: [p - z0, y0] }) : b.quad([x, y0, q], [0, 0, p - q], [0, y1 - y0, 0], mat, tint, { ...o, uv0: [z1 - q, y0] })), face, z0, z1, h, holes);

// guarnição de porta em parede Z; s = lado para onde a parede olha
export function casing(b, d, z, s, tint = C.white) {
  const w = 0.07, t = 0.035, [za, zb] = s > 0 ? [z, z + t] : [z - t, z], sk = (s > 0 ? '-z' : '+z') + '-y';
  for (const [a, c] of [[[d.x0 - w, 0, za], [d.x0, d.h + w, zb]], [[d.x1, 0, za], [d.x1 + w, d.h + w, zb]], [[d.x0, d.h, za], [d.x1, d.h + w, zb]]]) b.box(a, c, M.paint, tint, { r: 0.006, k: 2, skip: sk });
}
export function jamb(b, d, za, zb, sill, sillTint) {
  const t = zb - za, w = d.x1 - d.x0, o = { dens: 60 };
  b.quad([d.x0, 0, zb], [0, 0, -t], [0, d.h, 0], M.paint, C.white, o); b.quad([d.x1, 0, za], [0, 0, t], [0, d.h, 0], M.paint, C.white, o);
  b.quad([d.x0, d.h, za], [w, 0, 0], [0, 0, t], M.paint, C.white, o); b.quad([d.x0, 0, za], [0, 0, t], [w, 0, 0], sill, sillTint, o);
}
export function handle(b, x, y, z, s, dir = -1) { // s: lado da folha; dir: para onde aponta a alavanca
  b.with(T.move(x, y, z), () => {
    b.with(T.rotX(s * Math.PI / 2), () => b.lathe([[0.026, 0], [0.026, 0.006], [0.022, 0.009], [0.009, 0.01], [0.009, 0.045]], 20, M.metal, C.steel));
    const [za, zb] = s > 0 ? [0.043, 0.057] : [-0.057, -0.043], [xa, xb] = dir < 0 ? [-0.115, 0.011] : [-0.011, 0.115];
    b.box([xa, -0.009, za], [xb, 0.009, zb], M.metal, C.steel, { r: 0.006, k: 3 });
  });
}
export function doorLeaf(b, w, h, tint = C.white, mat = M.paint, sides = [1, -1]) { // dobradiça na origem, folha em +X, espessura em +Z
  const t = 0.035, y0 = 0.008; b.box([0, y0, 0], [w, h, t], mat, tint, { r: 0.002, k: 1, grain: 1 });
  for (const s of sides) {
    const f = (e) => (s > 0 ? [t, t + e] : [-e, 0]), sk = { skip: s > 0 ? '-z' : '+z', grain: 1 };
    for (const [ya, yb] of [[0.2, 0.92], [1.08, h - 0.16]]) {
      const [a, c] = f(0.007), [e, g] = f(0.012);
      b.box([0.13, ya, a], [w - 0.13, yb, c], mat, tint, { r: 0.007, k: 3, ...sk }); b.box([0.17, ya + 0.04, e], [w - 0.17, yb - 0.04, g], mat, tint, { r: 0.005, k: 2, ...sk });
    }
    handle(b, w - 0.07, 1.02, s > 0 ? t : 0, s);
  }
}
export function frameX(b, x, za, zb, y0, y1, t, tint, d = 0.03) { // quadro de esquadria no plano X
  const k = { r: 0.004, k: 1 };
  b.box([x, y0, za], [x + d, y1, za + t], M.paint, tint, k); b.box([x, y0, zb - t], [x + d, y1, zb], M.paint, tint, k);
  b.box([x, y0, za + t], [x + d, y0 + t, zb - t], M.paint, tint, k); b.box([x, y1 - t, za + t], [x + d, y1, zb - t], M.paint, tint, k);
}
export const baseboard = (b, a, c) => b.box(a, c, M.paint, C.white, { r: 0.004, k: 1, skip: '-y' });
export const crown = (b, a, c) => b.box(a, c, M.paint, C.ceil, { r: 0.02, k: 3, skip: '+y' });
export function plate(b, x, y, z, s, verso = false) { // verso: desenha também o fundo da tecla
  const f = (e, g) => (s > 0 ? [z + e, z + g] : [z - g, z - e]), [a, c] = f(0, 0.008), [d, e] = f(0.008, 0.013), sk = s > 0 ? '-z' : '+z';
  b.box([x - 0.036, y - 0.058, a], [x + 0.036, y + 0.058, c], M.plastic, C.white, { r: 0.004, skip: sk }); b.box([x - 0.013, y - 0.025, d], [x + 0.013, y + 0.025, e], M.plastic, C.white, { r: 0.002, k: 1, skip: verso ? '' : sk }); }

export function curtainPanel(b, x, y1, za, zb, folds, seed, mat, tint, dens = 65) {
  const at = (u, v) => {
    const y = 0.012 + (y1 - 0.035 - 0.012) * v, tight = lerp(1, 0.94, v), zc = (za + zb) / 2;
    const ph = u * folds * Math.PI * 2 + 0.5 * noise2(u * 6, v * 1.6, seed) * (1.2 - v);
    const A = 0.034 * (0.8 + 0.45 * noise2(u * folds * 0.7, 3.3, seed + 1)) * lerp(1.12, 0.85, v);
    return [x + A * Math.sin(ph) + 0.01 * noise2(u * 9, v * 3, seed + 2) * (1 - v), y, zc + (lerp(za, zb, u) - zc) * tight + 0.007 * Math.sin(ph * 2) + 0.012 * noise2(u * 3, v * 2, seed + 4) * (1 - v)];
  };
  b.surface(at, folds * 14, 26, mat, tint, { dens, uv: (u, v) => [u * (zb - za) * 1.9, v * 2.4] });
  for (let i = 0; i < folds; i++) { const p = at((i + 0.25) / folds, 1); b.tube(Array.from({ length: 13 }, (_, k) => { const a = k / 12 * Math.PI * 2; return [x + 0.017 * Math.cos(a), y1 - 0.004 + 0.018 * Math.sin(a), p[2]]; }), 0.002, 6, M.metal, C.brass); }
}
export function curtainRod(b, x, y, z0, z1, wallX) {
  b.tube([[x, y, z0], [x, y, z1]], 0.011, 12, M.metal, C.brass); for (const z of [z0 - 0.01, z1 + 0.01]) b.sphere([x, y, z], 0.02, M.metal, C.brass, 14);
  for (const z of [z0 + 0.1, z1 - 0.02]) b.tube([[x, y, z], [wallX, y, z]], 0.007, 8, M.metal, C.brass);
}

// almofada: caixa macia e estufada
export function soft(b, min, max, r, mat, tint, puff = [0, 0.02, 0], N = 10) {
  const c = V.mul(V.add(min, max), 0.5), h = V.mul(V.sub(max, min), 0.5);
  b.with((p) => { const q = [0, 1, 2].map((k) => (p[k] - c[k]) / h[k]), f = q.map((x) => Math.max(0, 1 - x * x)); return [p[0] + puff[0] * q[0] * f[1] * f[2], p[1] + puff[1] * q[1] * f[0] * f[2], p[2] + puff[2] * q[2] * f[0] * f[1]]; }, () => subdivBox(b, min, max, r, mat, tint, N));
}
const catmull = (a, t) => { const n = a.length - 1, x = Math.min(n - 1e-9, Math.max(0, t * n)), i = Math.floor(x), f = x - i, g = (k) => a[Math.min(n, Math.max(0, k))];
  return a[0].map((_, c) => { const p = g(i - 1)[c], q = g(i)[c], r = g(i + 1)[c], s = g(i + 2)[c]; return 0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f * f * f); }); };
export const spline = catmull;
// seções empilhadas em Y: [y, cx, cz, rx, rz, n]  (n = expoente: 2 elipse, 4+ quase retângulo)
export function loft(b, secs, segs, nv, mat, tint, o = {}) {
  b.surface((u, v) => {
    const [y, cx, cz, rx, rz, n] = o.sharp ? secs[Math.round(v * (secs.length - 1))] : catmull(secs, v), a = -u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / n;
    return [cx + rx * Math.sign(c) * Math.abs(c) ** e, y, cz + rz * Math.sign(s) * Math.abs(s) ** e];
  }, segs, nv, mat, tint, { eps: 2e-3, ...o });
}
export function frame(b, w, h, mat, wood = C.lightOak, d = 0.028) { // quadro na parede, virado para +Z
  const f = 0.018, F = (a, c) => b.box(a, c, M.wood, wood, { r: 0.002, k: 1, grain: c[0] - a[0] > 0.1 ? 0 : 1 });
  F([-w / 2, -h / 2, 0], [-w / 2 + f, h / 2, d]); F([w / 2 - f, -h / 2, 0], [w / 2, h / 2, d]); F([-w / 2 + f, -h / 2, 0], [w / 2 - f, -h / 2 + f, d]); F([-w / 2 + f, h / 2 - f, 0], [w / 2 - f, h / 2, d]);
  b.quad([-w / 2 + f, -h / 2 + f, 0.012], [w - 2 * f, 0, 0], [0, h - 2 * f, 0], mat, [0.4, 0.38, 0.35], { uv01: true });
}
export function downlight(b, x, y, z, r, mat) {
  b.with(T.move(x, y, z), () => { b.lathe([[0.0005, -0.006], [r, -0.006]], 28, mat, C.white); b.lathe([[r, -0.007], [r + 0.012, -0.007], [r + 0.015, 0]], 28, M.paint, C.white, { crease: 0.4 }); });
}
export function pot(b, x, y, z, r, h, tint, mat = M.matte) {
  b.with(T.move(x, y, z), () => { b.lathe([[0.0005, 0.001], [r * 0.76, 0.001], [r, h], [r * 0.92, h], [r * 0.88, h * 0.85]], 26, mat, tint, { crease: 1.1 }); b.lathe([[r * 0.9, h * 0.86], [0.0005, h * 0.88]], 16, M.soil, [0.05, 0.03, 0.02]); });
}
export function bush(b, x, y, z, n, L, spread, tint, up = 0.8) { // folhagem baixa
  for (let i = 0; i < n; i++) { const a = i * 2.4 + b.rnd() * 0.5, t = b.rnd(); leaf(b, [x + Math.cos(a) * spread * 0.15, y, z + Math.sin(a) * spread * 0.15], a, lerp(up * 0.45, up * 1.75, t), L * (0.75 + 0.5 * b.rnd()), L * 0.42, tint, 6); }
}
