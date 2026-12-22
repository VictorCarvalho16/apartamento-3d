// Banheiro: bancada com cuba e espelho, vaso e box de vidro.
import { T, noise2, lerp } from './geometry.js';
import { M } from './materials.js';
import { BATH, BATH_MIRROR, DOOR_BATH, SHOWER } from './layout.js';
import { C, wallZ, wallX, casing, doorLeaf, loft, downlight, pot, bush, plate, subdivBox } from './parts.js';

const TILE = [0.7, 0.685, 0.655], GREEN = [0.13, 0.2, 0.165], BLK = [0.025, 0.025, 0.027];
export function bathroom(b) {
  const { x0, x1, z0, z1, h } = BATH, S = SHOWER;
  b.quad([x0, 0, z0], [0, 0, z1 - z0], [x1 - x0, 0, 0], M.tileFloor, [0.36, 0.345, 0.32], { dens: 80 }); b.quad([x0, h, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], M.ceil, C.ceil, { dens: 45 });
  wallZ(b, z0, 1, x0, x1, h, [], M.subway, GREEN, { dens: 70 }); wallZ(b, z1, -1, x0, x1, h, [[DOOR_BATH.x0, DOOR_BATH.x1, 0, DOOR_BATH.h]], M.tileWall, TILE, { dens: 60 });
  wallX(b, x0, 1, z0, z1, h, [], M.tileWall, TILE, { dens: 70 }); wallX(b, x1, -1, z0, z1, h, [], M.tileWall, TILE, { dens: 60 });
  casing(b, DOOR_BATH, z1, -1); b.with([T.move(DOOR_BATH.x1, 0, z1 - 0.04), T.rotY(Math.PI / 2)], () => doorLeaf(b, 0.735, DOOR_BATH.h)); plate(b, -3.6, 1.1, z1, -1);
  downlight(b, -3.5, h, 1.4, 0.15, M.spotB); downlight(b, -4.3, h, 0.3, 0.09, M.spotB);

  // bancada suspensa
  const v0 = 1.22, v1 = 2.26, vx = -4.42, o = { r: 0.002, k: 1 };
  b.box([x0, 0.48, v0], [vx, 0.82, v1], M.wood, C.lightOak, { ...o, skip: '-x' });
  for (const [a, c] of [[0.482, 0.648], [0.652, 0.818]]) { b.box([vx, a, v0 + 0.002], [vx + 0.018, c, v1 - 0.002], M.wood, C.lightOak, { ...o, grain: 2 }); b.box([vx + 0.034, c - 0.045, 1.6], [vx + 0.043, c - 0.036, 1.88], M.matte, BLK, { r: 0.003 }); for (const z of [1.62, 1.86]) b.box([vx + 0.017, c - 0.044, z - 0.004], [vx + 0.036, c - 0.037, z + 0.004], M.matte, BLK); }
  b.box([x0, 0.82, v0 - 0.01], [vx + 0.03, 0.85, v1 + 0.01], M.stone, [0.64, 0.625, 0.6], { r: 0.003, k: 1, skip: '-x', dens: 90 }); b.box([x0, 0.85, v0 - 0.01], [x0 + 0.015, 0.93, v1 + 0.01], M.stone, [0.64, 0.625, 0.6], { r: 0.002, k: 1, skip: '-x-y' });
  // cuba de apoio e torneira
  const cx = -4.62, cz = 1.74, y = 0.85, W = C.white;
  loft(b, [[y, cx, cz, 0.12, 0.17, 2.6], [y + 0.02, cx, cz, 0.14, 0.195, 2.7], [y + 0.07, cx, cz, 0.16, 0.225, 2.8], [y + 0.12, cx, cz, 0.17, 0.24, 2.9]], 48, 10, M.louca, W, { dens: 70 });
  loft(b, [[y + 0.12, cx, cz, 0.17, 0.24, 2.9], [y + 0.124, cx, cz, 0.166, 0.236, 2.9], [y + 0.12, cx, cz, 0.161, 0.231, 2.9]], 48, 4, M.louca, W, { dens: 70 });
  loft(b, [[y + 0.12, cx, cz, 0.161, 0.231, 2.9], [y + 0.075, cx, cz, 0.15, 0.215, 2.8], [y + 0.035, cx, cz, 0.12, 0.175, 2.6], [y + 0.02, cx, cz, 0.06, 0.09, 2.2], [y + 0.018, cx, cz, 0.002, 0.002, 2]], 48, 14, M.louca, W, { dens: 70 });
  b.with(T.move(cx, y + 0.019, cz), () => b.lathe([[0.024, 0], [0.022, 0.004], [0.0005, 0.005]], 18, M.metal, C.steel));
  b.with(T.move(-4.845, y, cz), () => { b.lathe([[0.024, 0], [0.024, 0.008], [0.015, 0.01], [0.015, 0.25]], 20, M.matte, BLK); b.tube([[0, 0.24, 0], [0.06, 0.25, 0], [0.12, 0.248, 0], [0.135, 0.235, 0], [0.137, 0.222, 0]], 0.011, 12, M.matte, BLK, { caps: true }); b.tube([[0, 0.25, 0], [0, 0.27, 0], [-0.0, 0.285, 0.035]], 0.006, 8, M.matte, BLK, { caps: true }); });
  // espelho
  const m = BATH_MIRROR, f = 0.014, F = (a, c) => b.box(a, c, M.matte, BLK, { r: 0.003, k: 1, skip: '-x' });
  b.quad([m.x, m.y0, m.z1], [0, 0, m.z0 - m.z1], [0, m.y1 - m.y0, 0], M.mirror, [0.9, 0.9, 0.9]);
  F([x0, m.y0 - f, m.z0 - f], [m.x + 0.006, m.y1 + f, m.z0]); F([x0, m.y0 - f, m.z1], [m.x + 0.006, m.y1 + f, m.z1 + f]); F([x0, m.y0 - f, m.z0], [m.x + 0.006, m.y0, m.z1]); F([x0, m.y1, m.z0], [m.x + 0.006, m.y1 + f, m.z1]);
  // objetos da bancada
  const L = (x, z, p, mat, c, n = 24, cr = 1.2) => b.with(T.move(x, y, z), () => b.lathe(p, n, mat, c, { crease: cr }));
  L(-4.77, 1.36, [[0.0005, 0], [0.032, 0.001], [0.034, 0.1], [0.03, 0.1], [0.028, 0.01]], M.matte, [0.32, 0.36, 0.31]);
  for (const [dx, dz, c] of [[0.02, 0.012, [0.1, 0.25, 0.3]], [-0.015, -0.018, [0.55, 0.22, 0.12]]]) { b.tube([[-4.77 + dx * 0.4, y + 0.012, 1.36 + dz * 0.4], [-4.77 + dx * 1.5, y + 0.17, 1.36 + dz * 1.5]], 0.0036, 7, M.plastic, c); b.box([-4.774 + dx * 1.55, y + 0.165, 1.355 + dz * 1.55], [-4.762 + dx * 1.55, y + 0.19, 1.365 + dz * 1.55], M.plastic, C.white, { r: 0.002 }); }
  L(-4.76, 2.06, [[0.0005, 0], [0.034, 0.001], [0.034, 0.12], [0.012, 0.135], [0.01, 0.15]], M.gloss, [0.36, 0.17, 0.06], 24, 0.9); b.tube([[-4.76, y + 0.14, 2.06], [-4.76, y + 0.175, 2.06], [-4.72, y + 0.173, 2.06]], 0.0045, 7, M.matte, BLK);
  pot(b, -4.74, y, 2.18, 0.04, 0.065, [0.62, 0.6, 0.56]); bush(b, -4.74, y + 0.06, 2.18, 14, 0.09, 0.05, [0.14, 0.28, 0.08], 0.9);
  // cesto com toalhas embaixo da bancada
  b.with(T.move(-4.72, 0, 1.5), () => { b.lathe([[0.0005, 0.003], [0.13, 0.003], [0.15, 0.12], [0.145, 0.3], [0.135, 0.3], [0.135, 0.04]], 34, M.knit, [0.46, 0.35, 0.22], { crease: 1.1 }); });
  for (let i = 0; i < 3; i++) { const a = i * 2.1; b.with([T.move(-4.72 + 0.055 * Math.cos(a), 0.3, 1.5 + 0.055 * Math.sin(a)), T.rotX(0.15 * Math.sin(a)), T.rotZ(-0.15 * Math.cos(a))], () => b.lathe([[0.046, -0.14], [0.052, 0.04], [0.044, 0.058], [0.0005, 0.05]], 20, M.towel, i === 1 ? [0.3, 0.35, 0.29] : [0.72, 0.7, 0.66], { crease: 2 })); }

  // vaso com caixa acoplada: frente em +X
  b.with([T.move(x0, 0, 0.93), T.rotY(Math.PI / 2)], () => { // local: +z afasta da parede
    const q = { dens: 60 };
    loft(b, [[0, 0, 0.36, 0.12, 0.24, 2.6], [0.03, 0, 0.36, 0.118, 0.235, 2.6], [0.16, 0, 0.37, 0.12, 0.235, 2.4], [0.28, 0, 0.4, 0.155, 0.255, 2.3], [0.36, 0, 0.415, 0.178, 0.262, 2.3], [0.39, 0, 0.42, 0.182, 0.265, 2.3]], 48, 18, M.louca, W, q);
    loft(b, [[0.39, 0, 0.42, 0.182, 0.265, 2.3], [0.396, 0, 0.42, 0.18, 0.263, 2.3], [0.396, 0, 0.42, 0.13, 0.2, 2.2]], 48, 6, M.louca, W, q);
    // assento e tampa fechados
    loft(b, [[0.398, 0, 0.42, 0.18, 0.262, 2.3], [0.404, 0, 0.42, 0.185, 0.267, 2.3], [0.414, 0, 0.42, 0.185, 0.267, 2.3]], 48, 5, M.louca, W, q); loft(b, [[0.417, 0, 0.42, 0.184, 0.266, 2.3], [0.428, 0, 0.42, 0.184, 0.266, 2.3], [0.437, 0, 0.42, 0.172, 0.25, 2.3], [0.441, 0, 0.42, 0.1, 0.15, 2.2], [0.442, 0, 0.42, 0.002, 0.002, 2]], 48, 14, M.louca, W, q);
    subdivBox(b, [-0.185, 0.38, 0.012], [0.185, 0.76, 0.18], 0.03, M.louca, W, 10); subdivBox(b, [-0.192, 0.762, 0.008], [0.192, 0.79, 0.188], 0.011, M.louca, W, 10); b.box([-0.1, 0.1, 0.012], [0.1, 0.38, 0.2], M.louca, W, { r: 0.03, k: 3 });
    b.with(T.move(0, 0.79, 0.095), () => b.lathe([[0.024, 0], [0.024, 0.004], [0.0005, 0.005]], 22, M.metal, C.steel));
  });
  // papeleira na lateral da bancada
  b.tube([[-4.62, 0.7, v0], [-4.62, 0.7, v0 - 0.075], [-4.61, 0.7, v0 - 0.08], [-4.49, 0.7, v0 - 0.08]], 0.006, 8, M.matte, BLK, { caps: true }); b.with([T.move(-4.6, 0.7, v0 - 0.08), T.rotZ(-Math.PI / 2)], () => b.lathe([[0.02, 0], [0.052, 0], [0.052, 0.1], [0.02, 0.1]], 28, M.cotton, C.white, { crease: 0.6 }));
  // box: perfis, chuveiro, registro, nicho
  b.box([x0, 0, S.z - 0.012], [S.x1, 0.03, S.z + 0.012], M.matte, BLK, { skip: '-y-x' }); b.box([x0, S.h, S.z - 0.012], [S.x1, S.h + 0.025, S.z + 0.012], M.matte, BLK, { skip: '-x' }); b.box([S.x1 - 0.008, 0.03, S.z - 0.01], [S.x1 + 0.01, S.h, S.z + 0.01], M.matte, BLK); b.box([x0, 0.03, S.z - 0.01], [x0 + 0.02, S.h, S.z + 0.01], M.matte, BLK, { skip: '-x' });
  b.tube([[S.x1, S.h + 0.012, S.z], [x1, S.h + 0.012, S.z]], 0.009, 8, M.matte, BLK);
  b.box([S.x1 + 0.01, 0, S.z - 0.03], [x1, 0.012, S.z + 0.03], M.stone, [0.6, 0.585, 0.56], { r: 0.002, k: 1, skip: '-y' });
  const sz = 0.2; b.tube([[x0, 2.1, sz], [x0 + 0.2, 2.12, sz], [x0 + 0.36, 2.12, sz], [x0 + 0.38, 2.1, sz], [x0 + 0.38, 2.06, sz]], 0.01, 10, M.matte, BLK); b.with(T.move(x0 + 0.38, 2.04, sz), () => b.lathe([[0.0005, 0], [0.12, 0], [0.122, 0.006], [0.115, 0.012], [0.02, 0.02], [0.012, 0.03]], 40, M.matte, BLK, { crease: 1 }));
  for (const yy of [1.02, 1.2]) b.with([T.move(x0, yy, sz), T.rotZ(-Math.PI / 2)], () => b.lathe([[0.04, 0], [0.04, 0.008], [0.02, 0.01], [0.02, 0.05], [0.0005, 0.052]], 26, M.matte, BLK)); b.box([x0 + 0.04, 1.01, sz - 0.005], [x0 + 0.05, 1.03, sz + 0.06], M.matte, BLK, { r: 0.003 });
  b.box([-3.95, 1.05, z0], [-3.35, 1.07, z0 + 0.12], M.stone, [0.6, 0.585, 0.56], { r: 0.003, k: 1, skip: '-z' });
  for (const [x, hh, c] of [[-3.86, 0.2, [0.62, 0.6, 0.56]], [-3.76, 0.17, [0.36, 0.17, 0.06]], [-3.6, 0.12, [0.3, 0.36, 0.3]]]) b.with(T.move(x, 1.07, z0 + 0.06), () => b.lathe([[0.0005, 0], [0.032, 0.001], [0.032, hh - 0.03], [0.014, hh - 0.018], [0.014, hh], [0.0005, hh + 0.001]], 22, M.gloss, c, { crease: 0.8 }));
  b.box([-3.95, 0.0005, z0 + 0.06], [-3.35, 0.003, z0 + 0.12], M.metal, [0.4, 0.4, 0.4], { skip: '-y' });
  // toalheiro
  const rx = x1 - 0.07, ry = 1.25; b.tube([[x1, ry, 0.8], [rx, ry, 0.8], [rx, ry, 1.42], [x1, ry, 1.42]], 0.008, 8, M.matte, BLK);
  b.surface((u, v) => { const L1 = 0.62, L2 = 0.42, s = lerp(-L2, L1, v), r = 0.017, a = Math.max(-1, Math.min(1, s / 0.026)) * Math.PI / 2, d = Math.max(0, Math.abs(s) - 0.026), wv = 0.006 * Math.sin(u * 11 + 2 * noise2(u * 2, v * 2, 4)) * Math.min(1, d * 5); return [rx - r * Math.sin(a) - (s > 0 ? wv : -Math.abs(wv) * 0.3), ry + r * Math.cos(a) - d, lerp(0.88, 1.34, u) + 0.006 * noise2(v * 4, u, 7)]; }, 30, 60, M.towel, [0.68, 0.66, 0.61], { dens: 70, flip: true, uv: (u, v) => [u * 0.46, v * 1.04] });
  // tapete
  b.box([-3.5, 0, 0.72], [-2.78, 0.016, 1.17], M.towel, [0.42, 0.47, 0.4], { r: 0.007, k: 2, skip: '-y', dens: 80 });
}
