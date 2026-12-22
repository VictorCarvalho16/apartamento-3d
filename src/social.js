// Ambiente social: sala de estar, jantar, entrada e varanda.
import { T, V, noise2, smooth, lerp } from './geometry.js';
import { M } from './materials.js';
import { SOC, BALC, OPENING, DOOR_BED, DOOR_BATH, DOOR_IN, TV2, FLOOR_LAMP, PENDANTS, SPOTS, Z } from './layout.js';
import { C, BOOKC, pillow, book, bookRow, subdivBox, leaf, plant, wallZ, wallX, casing, jamb, doorLeaf, handle, frameX, baseboard, crown, plate, curtainPanel, curtainRod, soft, loft, spline, frame, downlight, pot, bush } from './parts.js';

const ALU = [0.75, 0.75, 0.74];
export function shell(b) {
  const { x0, x1, z0, z1, h } = SOC, wx = x1 - x0, wz = z1 - z0, O = OPENING;
  b.quad([x0, 0, z0], [0, 0, wz], [wx, 0, 0], M.floor, C.oak, { dens: 80 });
  b.quad([x0, h, z0], [wx, 0, 0], [0, 0, wz], M.ceil, C.ceil, { dens: 40 });
  const hd = (d) => [d.x0, d.x1, 0, d.h], xc = -0.35;
  wallZ(b, z0, 1, x0, xc, h, [hd(DOOR_BATH), hd(DOOR_BED)], M.wall, C.wall, { dens: 60 }); wallZ(b, z0, 1, xc, x1, h, [], M.concrete, [0.42, 0.405, 0.385], { dens: 60 });
  wallZ(b, z1, -1, x0, x1, h, [hd(DOOR_IN)], M.wall, C.wall, { dens: 60 }); wallX(b, x0, 1, z0, z1, h, [], M.wall, C.wall, { dens: 50 });
  wallX(b, x1, -1, z0, z1, h, [[O.z0, O.z1, 0, O.h]], M.wall, C.wall, { dens: 60 });
  jamb(b, DOOR_BED, 2.4, z0, M.floor, C.oak); jamb(b, DOOR_BATH, 2.4, z0, M.stone, [0.62, 0.6, 0.57]); casing(b, DOOR_BED, z0, 1); casing(b, DOOR_BATH, z0, 1);
  // porta de entrada
  casing(b, DOOR_IN, z1, -1, C.walnut); b.with(T.move(DOOR_IN.x0, 0, z1 - 0.02), () => doorLeaf(b, DOOR_IN.x1 - DOOR_IN.x0, DOOR_IN.h, V.mul(C.walnut, 1.5), M.wood, [-1]));
  b.with([T.move(DOOR_IN.x1 - 0.07, 1.16, z1 - 0.02), T.rotX(-Math.PI / 2)], () => b.lathe([[0.024, 0], [0.024, 0.008], [0.0005, 0.01]], 20, M.metal, C.steel));
  b.with([T.move((DOOR_IN.x0 + DOOR_IN.x1) / 2, 1.55, z1 - 0.032), T.rotX(-Math.PI / 2)], () => b.lathe([[0.012, 0], [0.011, 0.004], [0.0005, 0.005]], 14, M.metal, C.brass));
  plate(b, -1.0, 1.1, z1, -1); plate(b, -2.45, 1.1, z0, 1); plate(b, -1.27, 1.1, z0, 1); plate(b, 1.95, 0.35, z0, 1);
  // rodapés e moldura
  const t = 0.014, H = 0.09, q = 0.05, bz = (a, c, s) => baseboard(b, [a, 0, s > 0 ? z0 : z1 - t], [c, H, s > 0 ? z0 + t : z1]);
  bz(x0, DOOR_BATH.x0 - 0.07, 1); bz(DOOR_BATH.x1 + 0.07, DOOR_BED.x0 - 0.07, 1); bz(DOOR_BED.x1 + 0.07, x1, 1); bz(-4.26, DOOR_IN.x0 - 0.07, -1); bz(DOOR_IN.x1 + 0.07, x1, -1);
  baseboard(b, [x1 - t, 0, z0 + t], [x1, H, O.z0]); baseboard(b, [x1 - t, 0, O.z1], [x1, H, z1 - t]);
  crown(b, [x0, h - q, z0], [x1, h, z0 + q]); crown(b, [x0, h - q, z1 - q], [x1, h, z1]); crown(b, [x0, h - q, z0 + q], [x0 + q, h, z1 - q]); crown(b, [x1 - q, h - q, z0 + q], [x1, h, z1 - q]);
  for (const [x, z] of SPOTS.liv) downlight(b, x, h, z, 0.05, M.spotL); for (const [x, z] of SPOTS.kit) downlight(b, x, h, z, 0.05, M.spotK);
}

function lounge(b) {
  const fab = [0.4, 0.375, 0.335], x0 = -0.35, x1 = 1.95, F = M.uphol;
  // sofá com chaise, encostado na parede sul
  b.box([x0 + 0.02, 0.1, 6.24], [x1 - 0.02, 0.29, 7.06], F, fab, { r: 0.02, k: 2 }); b.box([0.82, 0.1, 5.5], [1.75, 0.29, 6.26], F, fab, { r: 0.02, k: 2 });
  subdivBox(b, [x0, 0.1, 6.2], [x0 + 0.2, 0.63, 7.08], 0.06, F, fab, 12); subdivBox(b, [x1 - 0.2, 0.1, 6.2], [x1, 0.63, 7.08], 0.06, F, fab, 12);
  subdivBox(b, [x0 + 0.17, 0.12, 6.9], [x1 - 0.17, 0.8, 7.08], 0.06, F, fab, 12);
  soft(b, [-0.145, 0.285, 6.18], [0.808, 0.455, 6.95], 0.05, F, fab, [0, 0.028, 0.012], 14); soft(b, [0.812, 0.285, 5.46], [1.745, 0.455, 6.95], 0.05, F, fab, [0, 0.026, 0.012], 14);
  for (const [a, c] of [[-0.14, 0.8], [0.81, 1.74]]) b.with([T.move(0, 0.45, 6.72), T.rotX(0.2)], () => soft(b, [a, -0.01, -0.02], [c, 0.44, 0.17], 0.07, F, fab, [0.01, 0.03, 0.045], 14));
  for (const [x, z] of [[-0.27, 6.3], [-0.27, 7.0], [1.87, 6.3], [1.87, 7.0], [0.9, 5.58], [1.67, 5.58]]) b.with(T.move(x, 0.012, z), () => b.lathe([[0.014, 0], [0.02, 0.092]], 12, M.wood, C.walnut));
  pillow(b, 0.5, 0.5, 0.17, M.cotton, C.terracotta, 61, [T.move(0.06, 0.69, 6.55), T.rotY(0.25), T.rotX(0.3), T.rotZ(0.06)]);
  pillow(b, 0.45, 0.45, 0.16, M.knit, [0.6, 0.55, 0.46], 67, [T.move(0.42, 0.66, 6.5), T.rotY(-0.12), T.rotX(0.34)]);
  pillow(b, 0.5, 0.5, 0.17, M.cotton, C.sage, 71, [T.move(1.49, 0.69, 6.54), T.rotY(-0.3), T.rotX(0.3), T.rotZ(-0.05)]);
  // manta caída na ponta da chaise
  b.surface((u, v) => {
    const s = v * 1.05, top = 0.62, r = 0.06, x = lerp(0.98, 1.58, u) + 0.02 * noise2(v * 3, 0.4, 5) + 0.04 * v, w = 0.007 * noise2(u * 6, v * 3, 9) + 0.004 * Math.sin(u * 40 + 3 * noise2(u * 3, v * 2, 2));
    const y0 = 0.492 - 0.012 * (2 * u - 1) ** 2; if (s < top) return [x, y0 + w, 6.05 - s]; const a = Math.min(Math.PI / 2, (s - top) / r), d = Math.max(0, s - top - r * Math.PI / 2);
    return [x, y0 - r * (1 - Math.cos(a)) - d + w * Math.cos(a), 6.05 - top - r * Math.sin(a) - 0.02 * smooth(0, 0.2, d) - w * Math.sin(a) * 2.4];
  }, 60, 46, M.knit, [0.5, 0.36, 0.14], { dens: 70, flip: false, uv: (u, v) => [u * 0.6, v * 1.05] });
  // tapete e mesas de centro
  b.box([-0.8, 0, 3.95], [2.02, 0.013, 6.45], M.rug, [0.56, 0.52, 0.46], { r: 0.006, k: 2, skip: '-y', dens: 70 });
  for (const s of [0, 1]) b.box([-0.62 + s * 2.4, 0.0125, 4.1], [-0.56 + s * 2.4, 0.0136, 6.3], M.rug, [0.2, 0.16, 0.12], { skip: '-y' });
  const table = (x, z, r, h, mat, tint, legs) => b.with(T.move(x, 0.013, z), () => {
    b.lathe([[0.0005, h - 0.024], [r - 0.004, h - 0.024], [r, h - 0.02], [r, h - 0.004], [r - 0.004, h], [0.0005, h]], 56, mat, tint, { dens: 90 });
    for (let i = 0; i < legs; i++) { const a = i / legs * Math.PI * 2 + 0.5; b.tube([[r * 0.82 * Math.cos(a), h - 0.024, r * 0.82 * Math.sin(a)], [r * 0.82 * Math.cos(a), 0.006, r * 0.82 * Math.sin(a)]], 0.009, 8, M.matte, C.black); }
    b.tube(Array.from({ length: 41 }, (_, i) => [r * 0.82 * Math.cos(i / 20 * Math.PI), 0.007, r * 0.82 * Math.sin(i / 20 * Math.PI)]), 0.007, 8, M.matte, C.black);
  });
  table(0.18, 5.3, 0.4, 0.36, M.stone, [0.66, 0.645, 0.62], 4); table(0.74, 4.78, 0.27, 0.47, M.wood, C.walnut, 3);
  book(b, 0.24, 0.31, 0.034, BOOKC[6], [T.move(0.08, 0.373, 5.22), T.rotY(0.4)]); book(b, 0.2, 0.27, 0.026, BOOKC[0], [T.move(0.085, 0.407, 5.225), T.rotY(0.62)]);
  b.with(T.move(0.37, 0.373, 5.42), () => b.lathe([[0.0005, 0.001], [0.045, 0.001], [0.085, 0.03], [0.1, 0.055], [0.096, 0.056], [0.08, 0.034], [0.04, 0.008], [0.0005, 0.007]], 30, M.matte, [0.2, 0.23, 0.2], { crease: 1.2 }));
  b.with(T.move(0.74, 0.483, 4.78), () => { b.lathe([[0.0005, 0.001], [0.04, 0.001], [0.062, 0.05], [0.055, 0.11], [0.028, 0.15], [0.032, 0.18], [0.028, 0.179], [0.024, 0.15]], 28, M.gloss, C.sage, { crease: 1.5 }); });
  bush(b, 0.74, 0.65, 4.78, 9, 0.2, 0.1, [0.1, 0.19, 0.07], 0.85);
  // poltrona
  b.with([T.move(-0.52, 0.013, 4.5), T.rotY(Math.PI / 2 - 0.35)], () => {
    const c = [0.4, 0.17, 0.08];
    for (const s of [-1, 1]) {
      b.tube([[s * 0.33, 0, 0.31], [s * 0.33, 0.3, 0.3], [s * 0.33, 0.55, 0.29]], 0.017, 10, M.wood, C.walnut, { caps: true }); b.tube([[s * 0.33, 0, -0.36], [s * 0.33, 0.3, -0.31], [s * 0.33, 0.56, -0.3]], 0.017, 10, M.wood, C.walnut, { caps: true });
      b.box([s * 0.33 - 0.03, 0.55, -0.36], [s * 0.33 + 0.03, 0.575, 0.36], M.wood, C.walnut, { r: 0.01, k: 3, grain: 2 }); b.box([s * 0.33 - 0.012, 0.25, -0.31], [s * 0.33 + 0.012, 0.29, 0.31], M.wood, C.walnut, { r: 0.004, grain: 2 });
    }
    for (const z of [-0.29, 0.28]) b.box([-0.33, 0.25, z - 0.015], [0.33, 0.29, z + 0.015], M.wood, C.walnut, { r: 0.004 });
    b.with([T.move(0, 0.29, 0), T.rotX(-0.07)], () => soft(b, [-0.3, 0, -0.28], [0.3, 0.14, 0.33], 0.05, F, c, [0, 0.03, 0.01], 14));
    b.with([T.move(0, 0.4, -0.27), T.rotX(-0.28)], () => soft(b, [-0.3, 0, -0.08], [0.3, 0.52, 0.06], 0.05, F, c, [0, 0.01, 0.035], 14));
  });
  // luminária de piso
  const L = FLOOR_LAMP;
  b.with(T.move(L.x, 0, L.z), () => {
    b.lathe([[0.0005, 0.001], [0.135, 0.001], [0.14, 0.006], [0.138, 0.018], [0.02, 0.024], [0.011, 0.04]], 36, M.metal, C.brass, { crease: 1 }); b.lathe([[0.011, 0.04], [0.011, 1.4]], 12, M.metal, C.brass);
    b.sphere([0, (L.y0 + L.y1) / 2, 0], 0.03, M.bulbL, C.white, 14); b.lathe([[L.r0, L.y0], [L.r1, L.y1]], 48, M.shadeL, [0.75, 0.68, 0.56]);
    for (const [r, y] of [[L.r0, L.y0], [L.r1, L.y1]]) b.tube(Array.from({ length: 41 }, (_, i) => [r * Math.cos(i / 20 * Math.PI), y, r * Math.sin(i / 20 * Math.PI)]), 0.0025, 6, M.matte, [0.5, 0.42, 0.32]);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.tube([[0, 1.385, 0], [(L.r0 - 0.004) * Math.cos(a), 1.385, (L.r0 - 0.004) * Math.sin(a)]], 0.002, 5, M.metal, C.brass); }
  });
  for (const [x, m] of [[0.42, M.art3], [1.2, M.art4]]) b.with([T.move(x, 1.62, SOC.z1), T.rotY(Math.PI)], () => frame(b, 0.66, 0.9, m, C.walnut));
}

function media(b) {
  const z = SOC.z0, { x, y, w, h } = TV2, zf = TV2.z, o = { r: 0.004, k: 1 };
  b.box([x - 0.25, y - 0.18, z], [x + 0.25, y + 0.18, zf - 0.03], M.matte, C.black, { skip: '-z' });
  b.box([x - w / 2, y - h / 2, zf - 0.03], [x + w / 2, y + h / 2, zf], M.plastic, C.black, { r: 0.004 });
  b.quad([x - w / 2 + 0.009, y - h / 2 + 0.014, zf + 0.0008], [w - 0.018, 0, 0], [0, h - 0.023, 0], M.tv2, C.black, { uv01: true });
  // rack suspenso
  const a0 = -0.22, a1 = 1.78, zr = 2.95;
  b.box([a0, 0.24, z], [a1, 0.262, zr], M.wood, C.walnut, { ...o, skip: '-z' }); b.box([a0, 0.518, z], [a1, 0.54, zr], M.wood, C.walnut, { ...o, skip: '-z', dens: 90 });
  for (const p of [a0, 0.43, 1.11, a1 - 0.02]) b.box([p, 0.262, z], [p + 0.02, 0.518, zr - 0.004], M.wood, C.walnut, { ...o, grain: 1, skip: '-z' });
  b.box([a0 + 0.02, 0.262, z], [a1 - 0.02, 0.518, z + 0.01], M.matte, V.mul(C.walnut, 0.5), { skip: '-z-y+y-x+x' });
  for (const [p, q] of [[a0 + 0.022, 0.428], [1.132, a1 - 0.022]]) for (let i = 0; i < 16; i++) { const s = (q - p) / 16; b.box([p + i * s + 0.002, 0.266, zr - 0.02], [p + (i + 1) * s - 0.002, 0.514, zr - 0.002], M.wood, V.mul(C.walnut, 1.05 + 0.25 * b.rnd()), { r: 0.005, k: 1, grain: 1, dens: 40, skip: '-z' }); }
  b.box([0.55, 0.263, 2.62], [0.98, 0.31, 2.88], M.plastic, C.black, { r: 0.006 }); b.box([0.3, 0.541, 2.7], [1.26, 0.6, 2.79], M.uphol, C.charcoal, { r: 0.025, k: 3 });
  pot(b, 1.6, 0.54, 2.75, 0.062, 0.1, [0.6, 0.56, 0.5]); for (let i = 0; i < 18; i++) { const a = i * 2.4; leaf(b, [1.6, 0.63, 2.75], a, lerp(0.3, 1.3, b.rnd()), 0.13 + 0.05 * b.rnd(), 0.045, [0.12, 0.25, 0.08], 5); }
  b.with(T.move(-0.02, 0.54, 2.74), () => b.lathe([[0.0005, 0], [0.05, 0.001], [0.075, 0.05], [0.07, 0.12], [0.04, 0.17], [0.02, 0.24], [0.024, 0.27], [0.02, 0.27], [0.014, 0.24]], 30, M.matte, C.terracotta, { crease: 1.5 }));
  // estante aberta
  const s0 = -1.2, s1 = -0.45, d = 0.32, lv = [0.1, 0.5, 0.9, 1.3, 1.7, 2.05];
  for (const p of [s0, s1 - 0.022]) for (const q of [z + 0.02, z + d - 0.022]) b.box([p, 0, q], [p + 0.022, 2.05, q + 0.022], M.matte, C.black, { r: 0.002, k: 1, skip: '-y' });
  for (const yy of lv) b.box([s0 - 0.004, yy, z + 0.014], [s1 + 0.004, yy + 0.026, z + d], M.wood, C.lightOak, { r: 0.003, k: 1, dens: 70 });
  const row = (yy, a, len) => b.with([T.move(a, 0, z + d - 0.05), T.rotY(Math.PI / 2)], () => bookRow(b, 0, yy + 0.026, 0, len, 0.2));
  row(0.5, s0 + 0.03, 0.4); row(0.9, s0 + 0.28, 0.4); row(1.3, s0 + 0.03, 0.3); row(1.7, s0 + 0.3, 0.38);
  for (const [xa, xb] of [[s0 + 0.04, -0.84], [-0.81, s1 - 0.04]]) b.box([xa, 0.126, z + 0.04], [xb, 0.36, z + d - 0.02], M.uphol, [0.42, 0.34, 0.24], { r: 0.012, k: 2, skip: '-y' });
  pot(b, -0.6, 0.526, z + 0.17, 0.055, 0.09, [0.62, 0.6, 0.56]); bush(b, -0.6, 0.6, z + 0.17, 12, 0.13, 0.08, [0.13, 0.27, 0.08]);
  b.with(T.move(-1.06, 0.926, z + 0.17), () => b.lathe([[0.0005, 0], [0.06, 0.001], [0.07, 0.08], [0.05, 0.15], [0.03, 0.19], [0.034, 0.21], [0.03, 0.21], [0.024, 0.19]], 28, M.gloss, [0.12, 0.17, 0.19], { crease: 1.5 }));
  for (let i = 0; i < 3; i++) b.sphere([-0.72 + i * 0.075, 1.326 + 0.045 - i * 0.008, z + 0.16 + 0.02 * i], 0.045 - i * 0.008, M.wood, i % 2 ? C.lightOak : C.walnut, 18);
  book(b, 0.17, 0.24, 0.03, BOOKC[4], [T.move(-1.04, 1.726, z + 0.17), T.rotY(1.5)]); book(b, 0.16, 0.22, 0.026, BOOKC[8], [T.move(-1.04, 1.756, z + 0.17), T.rotY(1.66)]);
  pot(b, -0.98, 2.076, z + 0.16, 0.06, 0.1, C.terracotta); for (let i = 0; i < 26; i++) { const a = i * 2.4, dn = i > 11; leaf(b, [-0.98 + (dn ? 0.1 : 0.03) * Math.cos(a), 2.16 - (dn ? 0.02 * (i - 11) : 0), z + 0.17 + (dn ? 0.13 + 0.02 * b.rnd() : 0.03 * Math.sin(a))], dn ? Math.PI / 2 + (b.rnd() - 0.5) * 1.8 : a, dn ? -0.9 : 0.7, 0.1, 0.06, [0.13, 0.28, 0.07], 5); }
  plant(b, 2.04, 2.93, -1, 1);
}

function diningChair(b, x, z, rot, tint) {
  const prof = [[0.215, 0.425], [0.19, 0.452], [0.08, 0.447], [-0.07, 0.43], [-0.165, 0.452], [-0.205, 0.55], [-0.232, 0.68], [-0.255, 0.8], [-0.268, 0.835]];
  b.with([T.move(x, 0, z), T.rotY(rot)], () => {
    const sheet = (u, v) => { const [pz, py] = spline(prof, v), s = 2 * u - 1, back = smooth(0.45, 0.7, v), w = lerp(0.235, 0.215, back) * (1 - 0.25 * smooth(0.86, 1, v) * s * s - 0.12 * smooth(0.12, 0, v) * s * s); return [s * w, py + (1 - back) * 0.05 * s ** 4 + 0.02 * smooth(0.86, 1, v) * (1 - s * s), pz + back * 0.075 * s * s]; };
    // casca com espessura: duas faces que se encontram na borda, cada uma com sua própria luz
    for (const side of [1, -1]) b.surface((u, v) => {
      const p = sheet(u, v), c = (x) => Math.min(1, Math.max(0, x)), h = 0.01, n = V.norm(V.cross(V.sub(sheet(c(u + h), v), sheet(c(u - h), v)), V.sub(sheet(u, c(v + h)), sheet(u, c(v - h)))));
      return V.add(p, V.mul(n, side * 0.0045 * Math.min(1, 14 * Math.min(u, 1 - u, v, 1 - v)) ** 0.5));
    }, 18, 26, M.shell, tint, { dens: 60, eps: 4e-3, flip: side < 0 });
    soft(b, [-0.18, 0.447, -0.13], [0.18, 0.478, 0.17], 0.013, M.uphol, [0.3, 0.27, 0.22], [0, 0.012, 0], 8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tube([[sx * 0.1, 0.43, sz * 0.09 - 0.01], [sx * 0.16, 0.22, sz * 0.145 - 0.01], [sx * 0.215, 0, sz * 0.2 - 0.01]], (t) => 0.014 - 0.005 * t, 9, M.wood, C.lightOak);
    for (const sz of [-1, 1]) b.tube([[-0.13, 0.33, sz * 0.115 - 0.01], [0.13, 0.33, sz * 0.115 - 0.01]], 0.005, 6, M.matte, C.black);
  });
}
function dining(b) {
  const xc = -2.52, z0 = 4.35, z1 = 6.05, y = 0.75;
  subdivBox(b, [xc - 0.43, y - 0.034, z0], [xc + 0.43, y, z1], 0.012, M.wood, C.lightOak, 10);
  b.box([xc - 0.36, y - 0.1, z0 + 0.1], [xc + 0.36, y - 0.034, z1 - 0.1], M.wood, V.mul(C.lightOak, 0.85), { r: 0.003, k: 1, skip: '+y' });
  for (const sx of [-1, 1]) for (const z of [z0 + 0.14, z1 - 0.14]) b.tube([[xc + sx * 0.32, y - 0.04, z], [xc + sx * 0.36, 0, z + (z > 5 ? 0.04 : -0.04)]], (t) => 0.03 - 0.012 * t, 14, M.wood, C.lightOak);
  for (const z of [4.8, 5.6]) { diningChair(b, xc - 0.6, z, Math.PI / 2, [0.62, 0.6, 0.56]); diningChair(b, xc + 0.62, z + 0.02, -Math.PI / 2 + (z > 5 ? 0.12 : 0), [0.62, 0.6, 0.56]); }
  b.box([xc - 0.17, y, 4.62], [xc + 0.17, y + 0.003, 5.78], M.cotton, [0.33, 0.37, 0.31], { r: 0.0015, k: 1, skip: '-y' });
  b.with(T.move(xc, y + 0.003, 5.2), () => { b.lathe([[0.0005, 0.001], [0.06, 0.001], [0.12, 0.04], [0.155, 0.085], [0.15, 0.087], [0.115, 0.046], [0.05, 0.01], [0.0005, 0.009]], 40, M.wood, C.walnut, { crease: 1.2 }); });
  for (const [dx, dz, dy, r, c] of [[0.05, 0.02, 0.055, 0.04, [0.5, 0.06, 0.03]], [-0.04, 0.05, 0.055, 0.04, [0.62, 0.27, 0.03]], [-0.03, -0.045, 0.054, 0.039, [0.3, 0.42, 0.05]], [0.045, -0.055, 0.056, 0.038, [0.62, 0.27, 0.03]], [0.005, 0.005, 0.105, 0.039, [0.5, 0.08, 0.03]]]) b.sphere([xc + dx, y + dy, 5.2 + dz], r, M.gloss, c, 18);
  for (const [px, py, pz] of PENDANTS) b.with(T.move(px, py, pz), () => {
    b.lathe(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 1.42; return [0.17 * Math.cos(a), 0.172 * Math.sin(a)]; }), 56, M.matte, [0.035, 0.05, 0.045], { crease: 3 }); b.lathe([[0.026, 0.168], [0.022, 0.2], [0.0005, 0.205]], 24, M.metal, C.brass);
    b.surface((u, v) => { const a = u * Math.PI * 2, t = v * 1.45; return [0.167 * Math.cos(t) * Math.cos(a), 0.001 + 0.16 * Math.sin(t), 0.167 * Math.cos(t) * Math.sin(a)]; }, 56, 12, M.matte, [0.62, 0.5, 0.33], {});
    b.lathe([[0.167, 0.001], [0.17, 0]], 56, M.metal, C.brass); b.sphere([0, 0.07, 0], 0.037, M.bulbD, C.white, 16); b.lathe([[0.02, 0.1], [0.02, 0.16]], 12, M.metal, C.brass);
    b.tube([[0, 0.2, 0], [0, SOC.h - py - 0.02, 0]], 0.003, 6, M.matte, C.black); b.lathe([[0.0005, SOC.h - py - 0.025], [0.05, SOC.h - py - 0.025], [0.05, SOC.h - py]], 24, M.matte, C.black);
  });
}

function entry(b) { // banco, ganchos e capacho
  const x0 = -3.2, x1 = -2.3, z1 = SOC.z1, o = { r: 0.003, k: 1 };
  b.box([x0, 0.42, 6.8], [x1, 0.45, z1 - 0.016], M.wood, C.lightOak, o); b.box([x0, 0.14, 6.82], [x1, 0.16, z1 - 0.016], M.wood, C.lightOak, o);
  for (const x of [x0, x1 - 0.03]) b.box([x, 0, 6.8], [x + 0.03, 0.42, z1 - 0.016], M.wood, C.lightOak, { ...o, grain: 1 });
  soft(b, [x0 + 0.03, 0.45, 6.81], [x1 - 0.03, 0.495, 7.1], 0.02, M.uphol, [0.3, 0.33, 0.27], [0, 0.01, 0], 10);
  b.box([x0, 1.62, z1 - 0.022], [x1, 1.72, z1], M.wood, C.lightOak, { ...o, skip: '+z' });
  for (let i = 0; i < 5; i++) { const x = x0 + 0.1 + i * 0.175; b.tube([[x, 1.68, z1 - 0.02], [x, 1.672, z1 - 0.06], [x, 1.685, z1 - 0.075]], 0.007, 8, M.metal, C.brass, { caps: true }); }
  // bolsa de pano pendurada
  const bx = x0 + 0.275; b.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return [bx + 0.075 * Math.cos(a), 1.36 + 0.32 * Math.sin(a) ** 0.8, z1 - 0.055]; }), 0.006, 6, M.cotton, [0.5, 0.42, 0.3]);
  soft(b, [bx - 0.16, 1.0, z1 - 0.1], [bx + 0.16, 1.37, z1 - 0.03], 0.025, M.cotton, [0.62, 0.55, 0.43], [0, 0, 0.02], 10);
  // sapatos na prateleira de baixo
  for (const [x, c] of [[-3.02, [0.6, 0.58, 0.55]], [-2.9, [0.6, 0.58, 0.55]], [-2.62, [0.09, 0.05, 0.03]], [-2.5, [0.09, 0.05, 0.03]]]) loft(b, [[0.161, x, 6.95, 0.04, 0.125, 2.6], [0.18, x, 6.95, 0.045, 0.13, 2.6], [0.21, x, 6.96, 0.042, 0.115, 2.4], [0.24, x, 6.99, 0.035, 0.07, 2.2], [0.252, x, 6.995, 0.026, 0.05, 2]], 24, 10, M.matte, c);
  b.box([-1.95, 0, 6.45], [-1.2, 0.012, 6.95], M.rug, [0.2, 0.17, 0.13], { r: 0.005, k: 1, skip: '-y' });
}

function balconyDoor(b) {
  const O = OPENING, h = O.h, lw = (O.z1 - O.z0) / 4, t = 0.15, o = { dens: 50 };
  b.quad([2.4, h, O.z0], [t, 0, 0], [0, 0, O.z1 - O.z0], M.paint, C.white, o); b.quad([2.4, 0, O.z0], [t, 0, 0], [0, h, 0], M.paint, C.white, o); b.quad([2.55, 0, O.z1], [-t, 0, 0], [0, h, 0], M.paint, C.white, o);
  b.quad([2.4, 0.001, O.z0], [0, 0, O.z1 - O.z0], [t, 0, 0], M.stone, [0.55, 0.54, 0.52], o);
  const c = [0.05, 0.05, 0.052]; for (const x of [2.44, 2.48]) b.box([x, 0.001, O.z0 + 0.03], [x + 0.03, 0.01, O.z1 - 0.03], M.metal, ALU, { skip: '-y' });
  b.box([2.43, 0, O.z0], [2.52, h, O.z0 + 0.03], M.paint, c, { r: 0.003, k: 1 }); b.box([2.43, 0, O.z1 - 0.03], [2.52, h, O.z1], M.paint, c, { r: 0.003, k: 1 }); b.box([2.43, h - 0.03, O.z0 + 0.03], [2.52, h, O.z1 - 0.03], M.paint, c, { r: 0.003, k: 1 });
  for (const a of [O.z0 + 0.03, O.z1 - lw - 0.03]) for (const x of [2.44, 2.48]) frameX(b, x, a, a + lw, 0.01, h - 0.03, 0.045, c);
  for (const z of [O.z0 + lw + 0.005, O.z1 - lw - 0.017]) b.box([2.425, 0.95, z], [2.44, 1.2, z + 0.012], M.metal, C.steel, { r: 0.003, k: 1 });
  curtainRod(b, 2.29, 2.46, 2.66, 7.04, 2.4); curtainPanel(b, 2.29, 2.46, 2.74, 3.2, 7, 5, M.curtain, [0.7, 0.66, 0.58], 55); curtainPanel(b, 2.29, 2.46, 6.5, 6.98, 7, 23, M.curtain, [0.7, 0.66, 0.58], 55);
}
export function living(b) { shell(b); lounge(b); media(b); dining(b); entry(b); balconyDoor(b); }

export function balcony(b) {
  const { x0, x1, z0, z1, h, rail } = BALC, O = OPENING, ext = [0.66, 0.63, 0.57], o = { dens: 45 }, wx = x1 - x0;
  b.quad([x0, 0, z0], [0, 0, z1 - z0], [wx, 0, 0], M.tileDeck, [0.36, 0.33, 0.29], { dens: 70 }); b.quad([2.4, h, z0], [x1 - 2.4, 0, 0], [0, 0, z1 - z0], M.ceil, C.ceil, o);
  wallX(b, x0, 1, z0, z1, h, [[O.z0, O.z1, 0, O.h]], M.wall, ext, o); wallZ(b, z0, 1, x0, x1, h, [], M.wall, ext, o); wallZ(b, z1, -1, x0, x1, h, [], M.wall, ext, o);
  // lado de fora da parede lateral, visto da janela do quarto
  b.quad([x1, -0.3, 2.4], [-1.24, 0, 0], [0, 3.25, 0], M.wall, ext, o); b.quad([x1, -0.3, z0], [0, 0, -0.15], [0, 3.25, 0], M.wall, ext, o);
  b.box([3.66, 0, z0], [x1, 0.12, z1], M.stone, [0.5, 0.49, 0.47], { r: 0.004, k: 1, skip: '-y-z+z' });
  const dk = [0.05, 0.05, 0.052]; b.box([rail - 0.025, 1.06, z0], [rail + 0.025, 1.1, z1], M.paint, dk, { r: 0.008, k: 2, skip: '-z+z' });
  for (let i = 0; i <= 4; i++) { const z = z0 + 0.02 + i * (z1 - z0 - 0.04) / 4; b.box([rail - 0.015, 0.12, z - 0.02], [rail + 0.015, 1.06, z + 0.02], M.paint, dk, { r: 0.004, k: 1, skip: '-y+y' }); }
  downlight(b, 3.15, h, 4.85, 0.05, M.spotL);
  // cadeira de corda, mesinha e vasos
  b.with([T.move(3.08, 0, 6.62), T.rotY(Math.PI - 0.35)], () => {
    const n = 26, A = (t) => lerp(-0.5, Math.PI + 0.5, t), rim = (t) => [0.33 * Math.cos(A(t)), 0.62 + 0.14 * Math.max(0, Math.sin(A(t))), -0.3 * Math.sin(A(t))], sb = (t) => [0.28 * Math.cos(A(t)), 0.36, -0.25 * Math.sin(A(t))];
    b.tube(Array.from({ length: 41 }, (_, i) => rim(i / 40)), 0.013, 10, M.matte, C.black, { caps: true }); b.tube(Array.from({ length: 41 }, (_, i) => [0.28 * Math.cos(i / 20 * Math.PI), 0.36, 0.26 * Math.sin(i / 20 * Math.PI)]), 0.012, 8, M.matte, C.black);
    for (let i = 0; i <= n; i++) { const t = i / n; b.tube([sb(t), V.add(V.mul(V.add(sb(t), rim(t)), 0.5), [0, 0, 0.0]), rim(t)], 0.0065, 6, M.matte, [0.5, 0.45, 0.36], { dens: 14 }); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tube([[sx * 0.2, 0.36, sz * 0.18], [sx * 0.27, 0, sz * 0.25]], 0.011, 8, M.matte, C.black);
    b.lathe([[0.0005, 0.35], [0.27, 0.35]], 24, M.matte, C.black); b.lathe([[0.0005, 0.352], [0.27, 0.352], [0.27, 0.356], [0.0005, 0.356]], 24, M.matte, C.black);
    b.with(T.move(0, 0.356, 0), () => b.lathe([[0.24, 0], [0.265, 0.025], [0.26, 0.06], [0.2, 0.078], [0.0005, 0.084]], 32, M.uphol, [0.6, 0.56, 0.48], { crease: 2 }));
    pillow(b, 0.4, 0.36, 0.13, M.cotton, C.sage, 81, [T.move(0, 0.6, -0.15), T.rotX(-0.25)]);
  });
  b.with(T.move(3.38, 0, 5.98), () => { b.lathe([[0.0005, 0.43], [0.19, 0.43], [0.2, 0.44], [0.2, 0.45], [0.0005, 0.452]], 36, M.wood, C.oak); b.lathe([[0.014, 0.012], [0.014, 0.43]], 12, M.matte, C.black); b.lathe([[0.0005, 0.001], [0.14, 0.001], [0.14, 0.01], [0.014, 0.013]], 30, M.matte, C.black); });
  b.with(T.move(3.36, 0.452, 5.96), () => { b.lathe([[0.0005, 0.001], [0.03, 0.001], [0.036, 0.02], [0.037, 0.075], [0.034, 0.075], [0.032, 0.066]], 24, M.gloss, [0.62, 0.6, 0.56], { crease: 1.2 }); b.lathe([[0.033, 0.066], [0.0005, 0.067]], 20, M.gloss, [0.03, 0.015, 0.008]); });
  plant(b, 3.4, 2.98, -1, 1);
  pot(b, 2.88, 0, 2.86, 0.15, 0.26, C.terracotta); bush(b, 2.88, 0.25, 2.86, 26, 0.36, 0.2, [0.1, 0.21, 0.06]);
  pot(b, 2.98, 0, 3.3, 0.11, 0.2, [0.6, 0.57, 0.52]); bush(b, 2.98, 0.19, 3.3, 20, 0.24, 0.16, [0.18, 0.28, 0.07], 0.95);
  pot(b, 3.42, 0, 7.0 - 0.02, 0.11, 0.2, [0.3, 0.33, 0.29]);  bush(b, 3.42, 0.19, 6.98, 18, 0.26, 0.16, [0.09, 0.2, 0.07], 1);
}
