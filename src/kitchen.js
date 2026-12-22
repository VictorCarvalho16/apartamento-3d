// Cozinha linear na parede oeste, com geladeira, cooktop, pia e lava e seca.
import { T, V } from './geometry.js';
import { M } from './materials.js';
import { SOC } from './layout.js';
import { C, wallX, loft, pot, bush } from './parts.js';

const BASE = [0.2, 0.245, 0.205], TOP = [0.74, 0.725, 0.7], INOX = [0.6, 0.6, 0.6];
export function kitchen(b) {
  const w = SOC.x0, xf = -4.3, xd = -4.28, o = { r: 0.002, k: 1 };
  const H = (y, z0, z1, x = xd) => { b.box([x + 0.018, y - 0.005, z0], [x + 0.028, y + 0.005, z1], M.metal, C.brass, { r: 0.004, k: 2 }); for (const z of [z0 + 0.015, z1 - 0.015]) b.box([x - 0.001, y - 0.004, z - 0.004], [x + 0.02, y + 0.004, z + 0.004], M.metal, C.brass); };
  const V_ = (z, y0, y1, x) => { b.box([x + 0.022, y0, z - 0.007], [x + 0.036, y1, z + 0.007], M.inox, INOX, { r: 0.006, k: 3 }); for (const y of [y0 + 0.03, y1 - 0.03]) b.box([x - 0.001, y - 0.007, z - 0.005], [x + 0.024, y + 0.007, z + 0.005], M.inox, INOX); };
  // geladeira
  const g0 = 2.64, g1 = 3.33, gx = -4.24, stl = [0.52, 0.525, 0.53];
  b.box([w + 0.03, 0.04, g0], [gx - 0.05, 1.83, g1], M.paint, [0.3, 0.3, 0.31], { r: 0.004, k: 1 }); b.box([w + 0.06, 0, g0 + 0.02], [gx - 0.09, 0.04, g1 - 0.02], M.matte, C.black, { skip: '+y-y' });
  b.box([gx - 0.048, 0.06, g0], [gx, 0.62, g1], M.inox, stl, { r: 0.009, k: 3 }); b.box([gx - 0.048, 0.628, g0], [gx, 1.83, g1], M.inox, stl, { r: 0.009, k: 3 });
  V_(g1 - 0.06, 0.9, 1.45, gx); b.box([gx + 0.022, 0.55, g0 + 0.12], [gx + 0.036, 0.564, g1 - 0.12], M.inox, INOX, { r: 0.006, k: 3 }); for (const z of [g0 + 0.15, g1 - 0.15]) b.box([gx - 0.001, 0.552, z - 0.005], [gx + 0.024, 0.562, z + 0.005], M.inox, INOX);
  b.box([gx - 0.0005, 1.3, 2.95], [gx + 0.0015, 1.42, 3.03], M.black, [0.01, 0.01, 0.012], { skip: '-x' });
  b.box([w, 0, g1 + 0.015], [xd, 2.3, g1 + 0.035], M.wood, C.lightOak, { ...o, grain: 1 }); b.box([w, 1.88, SOC.z0 + 0.06], [xf, 2.3, g1 + 0.014], M.wood, C.lightOak, { ...o, skip: '-x' });
  for (const [a, c] of [[SOC.z0 + 0.062, 2.97], [2.974, g1 + 0.013]]) b.box([xf, 1.884, a], [xd, 2.298, c], M.wood, C.lightOak, { ...o, grain: 1 });
  // armários de baixo
  const z0 = 3.38, z1 = SOC.z1 - 0.01, y0 = 0.1, y1 = 0.858;
  b.box([w + 0.05, 0, z0], [xf - 0.05, y0, 6.48], M.matte, C.black, { skip: '-y+y-z-x' }); b.box([w, y0, z0], [xf - 0.002, y1, 5.18], M.matte, V.mul(BASE, 0.5), { skip: '-x+y' }); b.box([w, y0, 5.18], [xf - 0.002, 0.66, 6.48], M.matte, V.mul(BASE, 0.5), { skip: '-x' });
  b.box([xf - 0.03, 0.66, 5.18], [xf - 0.002, y1, 6.48], M.matte, V.mul(BASE, 0.5), { skip: '+y' }); b.box([w, 0, 6.485], [xd, y1, 6.5], M.paint, BASE, { ...o });
  const front = (a, c, ya, yb) => b.box([xf, ya + 0.0015, a + 0.0015], [xd, yb - 0.0015, c - 0.0015], M.paint, BASE, { r: 0.002, k: 1, dens: 70 });
  const drawers = (a, c, ys) => ys.slice(1).forEach((yb, i) => { front(a, c, ys[i], yb); const m = (a + c) / 2; H(yb - 0.035, m - 0.09, m + 0.09); });
  drawers(z0, 3.98, [y0, 0.38, 0.66, y1]); drawers(4.58, 5.18, [y0, 0.48, y1]);
  front(5.18, 5.62, y0, y1); front(5.62, 6.06, y0, y1); front(6.06, 6.485, y0, y1); H(y1 - 0.035, 5.44, 5.58); H(y1 - 0.035, 5.66, 5.8); H(y1 - 0.035, 6.09, 6.23);
  // forno
  b.box([xf, 0.1015, 3.9815], [xd - 0.002, 0.16, 4.5785], M.inox, INOX, o); b.box([xf, 0.163, 3.9815], [xd + 0.004, 0.735, 4.5785], M.black, [0.012, 0.012, 0.014], { r: 0.003, k: 1 }); b.box([xf, 0.738, 3.9815], [xd, 0.8565, 4.5785], M.inox, INOX, o);
  b.box([xd + 0.032, 0.685, 4.05], [xd + 0.046, 0.699, 4.51], M.inox, INOX, { r: 0.006, k: 3 }); for (const z of [4.08, 4.48]) b.box([xd, 0.687, z - 0.006], [xd + 0.034, 0.697, z + 0.006], M.inox, INOX);
  for (const z of [4.06, 4.14, 4.42, 4.5]) b.with([T.move(xd, 0.797, z), T.rotZ(-Math.PI / 2)], () => b.lathe([[0.017, 0], [0.016, 0.018], [0.013, 0.022], [0.0005, 0.022]], 18, M.plastic, C.black)); b.box([xd, 0.777, 4.21], [xd + 0.0012, 0.817, 4.35], M.black, [0.01, 0.01, 0.012], { skip: '-x' });
  // tampo de quartzo com cuba embutida
  const s = { x0: -4.77, x1: -4.41, z0: 5.3, z1: 5.92, y: 0.72 }, tx = -4.255, ty = 0.9;
  const top = (xa, xb, za, zb) => b.quad([xa, ty, za], [0, 0, zb - za], [xb - xa, 0, 0], M.stone, TOP, { uv0: [za, xa], dens: 90 });
  top(w, tx, 3.365, s.z0); top(w, tx, s.z1, z1); top(w, s.x0, s.z0, s.z1); top(s.x1, tx, s.z0, s.z1);
  b.quad([tx, y1, z1], [0, 0, 3.365 - z1], [0, ty - y1, 0], M.stone, TOP, { uv0: [0, 0.7] }); b.quad([xd - 0.03, y1, 3.365], [0.055, 0, 0], [0, 0, z1 - 3.365], M.stone, TOP);
  const iw = (p, u, v) => b.quad(p, u, v, M.inox, INOX, { dens: 70 }), dz = s.z1 - s.z0, dx = s.x1 - s.x0, dy = ty - s.y;
  iw([s.x0, s.y, s.z0], [0, 0, dz], [dx, 0, 0]); iw([s.x0, s.y, s.z1], [0, 0, -dz], [0, dy, 0]); iw([s.x1, s.y, s.z0], [0, 0, dz], [0, dy, 0]); iw([s.x0, s.y, s.z0], [dx, 0, 0], [0, dy, 0]); iw([s.x1, s.y, s.z1], [-dx, 0, 0], [0, dy, 0]);
  b.with(T.move(-4.6, s.y, 5.61), () => b.lathe([[0.045, 0.0005], [0.042, 0.004], [0.03, 0.002], [0.0005, 0.0015]], 22, M.metal, [0.35, 0.35, 0.35], { crease: 2 }));
  b.with(T.move(-4.82, ty, 5.61), () => { b.lathe([[0.026, 0], [0.024, 0.02], [0.014, 0.024], [0.013, 0.2]], 20, M.metal, C.steel); b.tube(Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1 - i / 16 * 1.06); return [0.095 + 0.095 * Math.cos(a), 0.2 + 0.13 * Math.sin(a), 0]; }).concat([[0.19, 0.15, 0]]), 0.012, 12, M.metal, C.steel, { caps: true }); b.tube([[0, 0.09, 0], [0.005, 0.1, 0.05], [0.01, 0.125, 0.075]], 0.0065, 8, M.metal, C.steel, { caps: true }); });
  // cerâmica, armários de cima, coifa embutida e fita de LED
  b.quad([w + 0.003, 0.9, z1 + 0.01], [0, 0, 3.365 - z1 - 0.01], [0, 0.6, 0], M.subway, [0.7, 0.69, 0.65], { dens: 80 });
  const ux = -4.55, ud = -4.53; b.box([w, 1.5, z0 - 0.015], [ux, 2.3, z1], M.wood, C.lightOak, { ...o, skip: '-x' });
  const cuts = [z0 - 0.015, 3.98, 4.58, 5.08, 5.58, 6.08, 6.58, z1]; for (let i = 0; i < cuts.length - 1; i++) b.box([ux, i === 1 ? 1.62 : 1.485, cuts[i] + 0.0015], [ud, 2.298, cuts[i + 1] - 0.0015], M.wood, V.mul(C.lightOak, 0.94 + 0.12 * b.rnd()), { ...o, grain: 1, dens: 60 });
  b.box([ux - 0.01, 1.485, 3.983], [ud + 0.015, 1.617, 4.577], M.inox, INOX, o); b.box([-4.8, 1.494, 4.02], [-4.6, 1.5, 4.54], M.matte, [0.12, 0.12, 0.12], { skip: '+y' });
  b.quad([-4.67, 1.4965, z0 + 0.04], [0.02, 0, 0], [0, 0, z1 - z0 - 0.09], M.spotK, C.white);
  // cooktop e chaleira
  b.box([-4.8, ty, 3.99], [-4.35, ty + 0.006, 4.57], M.black, [0.012, 0.012, 0.014], { r: 0.002, k: 1, skip: '-y' });
  for (const [x, z, r] of [[-4.68, 4.14, 0.085], [-4.68, 4.42, 0.07], [-4.47, 4.14, 0.07], [-4.47, 4.42, 0.09]]) b.with(T.move(x, ty + 0.0063, z), () => b.lathe([[r, 0], [r - 0.002, 0.0002]], 40, M.matte, [0.2, 0.2, 0.2], { crease: 9 }));
  b.with(T.move(-4.67, ty + 0.007, 4.42), () => {
    b.lathe([[0.0005, 0], [0.085, 0.001], [0.092, 0.012], [0.088, 0.06], [0.07, 0.11], [0.045, 0.13], [0.04, 0.135], [0.012, 0.142], [0.01, 0.15], [0.014, 0.16], [0.0005, 0.168]], 34, M.gloss, C.terracotta, { crease: 1.3 });
    b.tube([[0.07, 0.06, 0.02], [0.11, 0.09, 0.03], [0.13, 0.125, 0.036]], (t) => 0.016 - 0.007 * t, 10, M.gloss, C.terracotta); b.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [0, 0.1 + 0.11 * Math.sin(a), 0.07 * Math.cos(a)]; }), 0.006, 8, M.wood, C.walnut);
  });
  // cafeteira, potes, tábuas, utensílios
  b.with(T.move(-4.68, ty, 3.62), () => { b.box([-0.14, 0, -0.1], [0.12, 0.03, 0.1], M.plastic, C.black, { r: 0.008 }); b.box([-0.14, 0.03, -0.1], [-0.02, 0.32, 0.1], M.plastic, C.black, { r: 0.012 }); b.box([-0.14, 0.24, -0.1], [0.1, 0.34, 0.1], M.inox, INOX, { r: 0.014, k: 3 }); b.lathe([[0.012, 0.2], [0.02, 0.24]], 14, M.plastic, C.black); b.with(T.move(0.05, 0.031, 0), () => b.lathe([[0.0005, 0], [0.026, 0], [0.034, 0.06], [0.031, 0.06], [0.024, 0.006]], 22, M.louca, C.white, { crease: 1.2 })); });
  for (const [z, h, r] of [[4.7, 0.19, 0.052], [4.82, 0.15, 0.05], [4.935, 0.115, 0.046]]) b.with(T.move(-4.76, ty, z), () => { b.lathe([[0.0005, 0], [r, 0.001], [r, h]], 28, M.louca, [0.66, 0.63, 0.57]); b.lathe([[r + 0.002, h], [r + 0.002, h + 0.02], [0.0005, h + 0.021]], 28, M.wood, C.walnut); });
  for (const [z, hh, ww, t, c] of [[5.08, 0.36, 0.24, 0, C.walnut], [5.16, 0.29, 0.19, 0.026, C.lightOak]]) b.with([T.move(-4.83 + t, ty, z), T.rotZ(0.15)], () => b.box([0, 0, -ww / 2], [0.02, hh, ww / 2], M.wood, c, { r: 0.008, k: 2, grain: 1 }));
  b.with(T.move(-4.78, ty, 6.2), () => { b.lathe([[0.0005, 0], [0.05, 0.001], [0.052, 0.13], [0.047, 0.13], [0.045, 0.02]], 26, M.matte, [0.3, 0.33, 0.29], { crease: 1.2 }); [[0.02, 0.3, 0.012], [-0.018, 0.28, -0.015], [0.005, 0.32, -0.02], [-0.02, 0.27, 0.02]].forEach(([dx2, h2, dz2], i) => { b.tube([[dx2 * 0.4, 0.03, dz2 * 0.4], [dx2 * 1.9, h2 - 0.05, dz2 * 1.9]], 0.005, 7, M.wood, i % 2 ? C.lightOak : C.walnut); b.sphere([dx2 * 2, h2 - 0.03, dz2 * 2], 0.02, M.wood, i % 2 ? C.lightOak : C.walnut, 12); }); });
  b.with(T.move(-4.79, ty, 5.985), () => { b.lathe([[0.0005, 0], [0.03, 0.001], [0.031, 0.12], [0.012, 0.135], [0.01, 0.16]], 20, M.gloss, [0.35, 0.16, 0.06], { crease: 0.9 }); b.tube([[0, 0.15, 0], [0, 0.18, 0], [0.04, 0.178, 0]], 0.004, 7, M.metal, C.black); });
  pot(b, -4.72, ty, 6.85, 0.07, 0.12, [0.62, 0.6, 0.56]); bush(b, -4.72, ty + 0.11, 6.85, 24, 0.13, 0.12, [0.14, 0.3, 0.07], 0.95);
  // pano de prato no puxador do forno
  b.surface((u, v) => { const L = 0.3, s2 = v * (2 * L) - L, r = 0.01, zz = 4.2 + 0.16 * (u - 0.5) * (1 - 0.06 * Math.abs(s2)), wv = 0.004 * Math.sin(u * 14) * Math.min(1, Math.abs(s2) * 6), cx = xd + 0.039; const a = Math.max(-1, Math.min(1, s2 / 0.016)) * Math.PI / 2; return [cx + r * Math.sin(a) + wv, 0.692 + r * Math.cos(a) - Math.max(0, Math.abs(s2) - 0.016) * (s2 > 0 ? 1 : 0.8), zz]; }, 18, 44, M.duvet, [0.66, 0.6, 0.5], { dens: 70, uv: (u, v) => [u * 0.16, v * 0.6] });
  // lava e seca
  const m0 = 6.52, m1 = 7.12, mc = (m0 + m1) / 2; b.box([w + 0.02, 0.015, m0], [xd - 0.01, 0.85, m1], M.plastic, [0.76, 0.76, 0.75], { r: 0.008, k: 2 }); b.box([xd - 0.0105, 0.73, m0 + 0.2], [xd - 0.008, 0.82, m1 - 0.03], M.black, [0.015, 0.015, 0.018], { skip: '-x' });
  b.with([T.move(xd - 0.01, 0.4, mc), T.rotZ(-Math.PI / 2)], () => { b.lathe([[0.225, 0], [0.22, 0.03], [0.19, 0.042], [0.165, 0.03]], 48, M.metal, [0.5, 0.5, 0.51], { crease: 1.2 }); b.lathe([[0.166, 0.03], [0.12, 0.045], [0.0005, 0.052]], 44, M.black, [0.02, 0.022, 0.026], { crease: 2 }); });
  b.with([T.move(xd - 0.01, 0.775, m0 + 0.12), T.rotZ(-Math.PI / 2)], () => b.lathe([[0.03, 0], [0.028, 0.02], [0.0005, 0.022]], 26, M.metal, C.steel));
}
