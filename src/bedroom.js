// O quarto: cabeceira em -Z, janela em +X, TV na parede +Z.
import { T, V, noise2, fbm, smooth, lerp } from './geometry.js';
import { M } from './materials.js';
import { ROOM, WINDOW, MIRROR, DOOR_BED, LAMP_Y, SHADE, lampPos, DESK_LAMP, TV } from './layout.js';
import { C, BOOKC, ridge, pillow, book, bookRow, subdivBox, leaf, plant, wallZ, casing, doorLeaf, curtainPanel } from './parts.js';

const BED = { cx: -0.1, hw: 0.79, zf: -0.32, top: 0.605 };

function room(b) {
  const { x0, x1, z0, z1, h } = ROOM, W = WINDOW, wx = x1 - x0, wz = z1 - z0;
  b.quad([x0, 0, z0], [0, 0, wz], [wx, 0, 0], M.floor, C.oak, { dens: 90 });
  b.quad([x0, h, z0], [wx, 0, 0], [0, 0, wz], M.ceil, C.ceil, { dens: 45 });
  b.quad([x0, 0, z0], [wx, 0, 0], [0, h, 0], M.wall, C.sage, { dens: 70 });
  wallZ(b, z1, -1, x0, x1, h, [[DOOR_BED.x0, DOOR_BED.x1, 0, DOOR_BED.h]], M.wall, C.wall, { dens: 70 });
  b.quad([x0, 0, z1], [0, 0, -wz], [0, h, 0], M.wall, C.wall, { dens: 60 });
  // parede leste com o vão da janela
  const e = (za, zb, ya, yb) => b.quad([x1, ya, za], [0, 0, zb - za], [0, yb - ya, 0], M.wall, C.wall, { dens: 70 });
  e(z0, W.z0, 0, h); e(W.z1, z1, 0, h); e(W.z0, W.z1, 0, W.y0); e(W.z0, W.z1, W.y1, h);
  const d = W.depth, wl = W.z1 - W.z0, hh = W.y1 - W.y0;
  b.quad([x1, W.y1, W.z0], [d, 0, 0], [0, 0, wl], M.paint, C.white);
  b.quad([x1, W.y0, W.z0], [d, 0, 0], [0, hh, 0], M.paint, C.white);
  b.quad([x1 + d, W.y0, W.z1], [-d, 0, 0], [0, hh, 0], M.paint, C.white);
  b.box([x1 - 0.035, W.y0 - 0.03, W.z0 - 0.05], [x1 + d, W.y0, W.z1 + 0.05], M.gloss, [0.6, 0.58, 0.55], { r: 0.006 });
  // esquadria de alumínio, duas folhas de correr
  const fr = (za, zb, x, t) => {
    const y0 = W.y0 + 0.0, y1 = W.y1, k = { r: 0.004, k: 1 }, c = [0.75, 0.75, 0.74];
    b.box([x, y0, za], [x + 0.03, y1, za + t], M.paint, c, k); b.box([x, y0, zb - t], [x + 0.03, y1, zb], M.paint, c, k);
    b.box([x, y0, za + t], [x + 0.03, y0 + t, zb - t], M.paint, c, k); b.box([x, y1 - t, za + t], [x + 0.03, y1, zb - t], M.paint, c, k);
  };
  fr(W.z0, W.z1, x1 + 0.105, 0.03);
  fr(W.z0 + 0.025, (W.z0 + W.z1) / 2 + 0.025, x1 + 0.09, 0.05); fr((W.z0 + W.z1) / 2 - 0.025, W.z1 - 0.025, x1 + 0.12, 0.05);
  b.box([x1 + 0.078, 1.45, -0.488], [x1 + 0.09, 1.6, -0.47], M.metal, C.steel, { r: 0.003, k: 1 });

  // rodapé e moldura do teto
  const bb = (a, c) => b.box(a, c, M.paint, C.white, { r: 0.004, k: 1, skip: '-y' });
  const t = 0.014, H = 0.09;
  bb([x0, 0, z0], [x1, H, z0 + t]); bb([x1 - t, 0, z0 + t], [x1, H, z1]); bb([-1.31, 0, z1 - t], [x1 - t, H, z1]);
  bb([x0, 0, z0 + t], [x0 + t, H, -1.36]); bb([x0, 0, 1.06], [x0 + t, H, z1]);
  const cr = (a, c) => b.box(a, c, M.paint, C.ceil, { r: 0.02, k: 3, skip: '+y' }), q = 0.05;
  cr([x0, h - q, z0], [x1, h, z0 + q]); cr([x0, h - q, z1 - q], [x1, h, z1]);
  cr([x0, h - q, z0 + q], [x0 + q, h, z1 - q]); cr([x1 - q, h - q, z0 + q], [x1, h, z1 - q]);

  // porta aberta para dentro do quarto
  casing(b, DOOR_BED, z1, -1); b.with([T.move(DOOR_BED.x0 - 0.035, 0, z1 - 0.04), T.rotY(Math.PI / 2)], () => doorLeaf(b, 0.79, DOOR_BED.h));
  // interruptor e tomadas
  const plate = (x, y) => { b.box([x - 0.036, y - 0.058, z1 - 0.008], [x + 0.036, y + 0.058, z1], M.plastic, C.white, { r: 0.004, skip: '+z' }); };
  plate(-1.2, 1.1); b.box([-1.213, 1.075, z1 - 0.013], [-1.187, 1.125, z1 - 0.008], M.plastic, C.white, { r: 0.002, k: 1 });
}

function ceilingLamp(b) {
  b.with(T.move(-0.1, 0, 0), () => {
    b.lathe([[0.228, 2.556], [0.245, 2.556], [0.25, 2.561], [0.25, 2.65]], 48, M.metal, [0.5, 0.49, 0.47]);
    b.lathe([[0.0005, 2.55], [0.08, 2.551], [0.15, 2.5535], [0.2, 2.557], [0.229, 2.562]], 48, M.ceilLamp, C.white, { crease: 2 });
  });
}

// Tecido caindo sobre a cama em três lados.
function drape(a, z, lift, { hem = 1, seed = 0, flare = 1, wr = 1 } = {}) {
  const r0 = 0.05, W = BED.hw - r0, Zf = BED.zf - r0, sg = Math.sign(a) || 1;
  const da = Math.max(Math.abs(a) - W, 0), db = Math.max(z - Zf, 0), d0 = Math.hypot(da, db), m = Math.max(da, db);
  const d = m * (1 + 0.2 * (da * db) / (m * m + 1e-9)); // canto arredondado: não deixa a ponta arrastar
  const ax = Math.min(Math.abs(a), W), az = Math.min(z, Zf), R = r0 + lift;
  // rugas do topo: cristas alongadas + volume macio
  const wx = a * 2.1 + 0.6 * fbm(a * 1.7, z * 1.7, 2, 31 + seed), wz = z * 1.5 + 0.6 * fbm(a * 1.5, z * 1.5, 2, 47 + seed);
  const rid = ridge(noise2(wx * 1.4 + wz * 0.8, wz * 1.0 - wx * 0.3, 5 + seed) * 1.6);
  const rid2 = ridge(noise2(wx * 2.4 - wz * 1.3, wz * 2.0, 9 + seed) * 1.7);
  let bump = wr * (0.014 * rid + 0.006 * rid2 + 0.02 * fbm(a * 2.2, z * 2.2, 3, 3 + seed) + 0.006);
  const h = Math.max(hem, 0), curl = 0.016 * Math.pow(1 - Math.min(1, h / 0.035), 2);
  if (d <= 0) return [BED.cx + a, BED.top + lift + bump - curl, z];
  const ux = da / d0, uz = db / d0, ang = Math.atan2(db, da);
  const s = az * 1 + ang * 0.35 + (sg > 0 ? 0 : 7.3) + (db > 0 ? (W - ax) * 1 : 0);
  const arc = R * Math.PI / 2, th = Math.min(d, arc) / R, hang = Math.max(0, d - arc);
  let out = R * Math.sin(th), down = R * (1 - Math.cos(th)) + hang;
  const g = smooth(0.0, 0.3, hang) * flare;
  const fold = 0.5 + 0.5 * Math.sin(s * 21 + 3 * noise2(s * 2.3, 0.3, 77 + seed)) * (0.55 + 0.6 * noise2(s * 1.7, 4.1, 13));
  out += g * (0.012 + 0.05 * fold * fold) + 0.006 * g * noise2(s * 9, hang * 7, 21) + bump * 0.5 * (1 - g) - curl;
  down -= bump * Math.cos(th);
  return [BED.cx + sg * (ax + ux * out), Math.max(0.03, BED.top + lift - down), az + uz * out];
}

function bed(b) {
  const { cx, hw } = BED, X0 = cx - hw, X1 = cx + hw;
  // cabeceira estofada em gomos
  b.box([cx - 0.93, 0.12, -2.395], [cx + 0.93, 1.16, -2.34], M.uphol, [0.36, 0.3, 0.235], { r: 0.012 });
  for (let i = 0; i < 8; i++) { const w = 1.86 / 8, x = cx - 0.93 + i * w; b.box([x + 0.001, 0.12, -2.36], [x + w - 0.001, 1.175, -2.285], M.uphol, [0.4, 0.335, 0.265], { r: 0.034, k: 4, grain: 1 }); }
  // base box + pés
  b.box([X0 + 0.005, 0.12, -2.285], [X1 - 0.005, 0.345, -0.33], M.uphol, [0.3, 0.25, 0.2], { r: 0.015, k: 2 });
  for (const x of [X0 + 0.1, cx, X1 - 0.1]) for (const z of [-2.15, -0.5]) b.with(T.move(x, 0, z), () => b.lathe([[0.02, 0.014], [0.028, 0.12]], 14, M.wood, C.walnut));
  b.box([X0, 0.347, -2.284], [X1, BED.top, BED.zf], M.cotton, C.sheet, { r: 0.05, k: 4, dens: 70 });
  // edredom
  const z0 = -1.6, ov = 0.36, A = hw + ov - 0.05, zMax = BED.zf + ov - 0.05;
  const oN = { seed: 0 };
  b.surface((u, v) => {
    const a = lerp(-A, A, u), z = lerp(z0, zMax, v);
    return drape(a, z, 0.028, { ...oN, hem: Math.min(A - Math.abs(a), zMax - z) });
  }, 150, 110, M.duvet, C.duvet, { dens: 95, flip: true, uv: (u, v) => [u * 2.2, v * 1.8] });
  // dobra do edredom (avesso branco) com rolinho na borda
  const len = 0.36, roll = 0.075, Af = A - 0.012;
  b.surface((u, v) => {
    const a = lerp(-Af, Af, u), s = v * (len + roll);
    let lift, z;
    if (s < roll) { const t = (s / roll) * Math.PI; lift = 0.034 - 0.022 * Math.cos(t); z = z0 - 0.028 * Math.sin(t) - 0.0; }
    else { lift = 0.056; z = z0 + (s - roll); }
    z += 0.018 * noise2(a * 2.3, 1.7, 5);
    return drape(a, z, lift, { hem: s < roll ? 1 : Math.min(len + roll - s, Af - Math.abs(a)), flare: 1.12 });
  }, 150, 34, M.duvet, C.sheet, { dens: 95, flip: true, uv: (u, v) => [u * 2.2, v * 0.45] });
  // manta de tricô no pé da cama
  const tz0 = -0.93, tz1 = -0.42, At = hw + 0.27;
  b.surface((u, v) => {
    const a = lerp(-At, At, u), z = lerp(tz0, tz1, v) + 0.035 * noise2(a * 1.3, 2.2, 8) + a * 0.05;
    return drape(a, z, 0.044, { hem: Math.min(At - Math.abs(a), z - tz0 + 0.02, tz1 - z + 0.02) + 0.004, flare: 1.18 });
  }, 130, 34, M.knit, [0.42, 0.2, 0.11], { dens: 95, flip: true, uv: (u, v) => [u * 2.1, v * 0.52] });
  // travesseiros
  const y = BED.top;
  pillow(b, 0.7, 0.48, 0.19, M.cotton, C.sheet, 3, [T.move(cx - 0.39, y + 0.215, -2.13), T.rotY(0.03), T.rotX(-0.42)]);
  pillow(b, 0.7, 0.48, 0.19, M.cotton, C.sheet, 11, [T.move(cx + 0.39, y + 0.215, -2.13), T.rotY(-0.05), T.rotX(-0.42)]);
  pillow(b, 0.66, 0.45, 0.17, M.cotton, [0.3, 0.35, 0.29], 23, [T.move(cx - 0.36, y + 0.175, -1.955), T.rotY(0.1), T.rotX(-0.62), T.rotZ(0.03)]);
  pillow(b, 0.66, 0.45, 0.17, M.cotton, [0.3, 0.35, 0.29], 37, [T.move(cx + 0.37, y + 0.175, -1.96), T.rotY(-0.07), T.rotX(-0.6), T.rotZ(-0.04)]);
  pillow(b, 0.5, 0.3, 0.14, M.uphol, C.terracotta, 51, [T.move(cx + 0.03, y + 0.135, -1.775), T.rotY(0.06), T.rotX(-0.66), T.rotZ(0.05)]);
}

function nightstand(b, x, side) {
  const w = 0.45, d = 0.4, z0 = -2.38, x0 = x - w / 2, x1 = x + w / 2, z1 = z0 + d, o = { r: 0.003, k: 1 };
  b.box([x0, 0.14, z0], [x1, 0.16, z1], M.wood, C.walnut, o); b.box([x0, 0.48, z0], [x1, LAMP_Y, z1], M.wood, C.walnut, { ...o, dens: 110 });
  b.box([x0, 0.16, z0], [x0 + 0.018, 0.48, z1], M.wood, C.walnut, { ...o, grain: 1 }); b.box([x1 - 0.018, 0.16, z0], [x1, 0.48, z1], M.wood, C.walnut, { ...o, grain: 1 });
  b.box([x0 + 0.018, 0.16, z0], [x1 - 0.018, 0.48, z1 - 0.03], M.wood, V.mul(C.walnut, 0.6), { skip: '-z' });
  for (const [a, c] of [[0.164, 0.317], [0.323, 0.476]]) {
    b.box([x0 + 0.021, a, z1 - 0.02], [x1 - 0.021, c, z1 - 0.001], M.wood, C.walnut, o);
    b.box([x - 0.06, (a + c) / 2 - 0.005, z1 + 0.012], [x + 0.06, (a + c) / 2 + 0.005, z1 + 0.022], M.metal, C.brass, { r: 0.004, k: 2 });
    for (const s of [-0.045, 0.045]) b.box([x + s - 0.004, (a + c) / 2 - 0.004, z1 - 0.002], [x + s + 0.004, (a + c) / 2 + 0.004, z1 + 0.014], M.metal, C.brass);
  }
  for (const lx of [x0 + 0.04, x1 - 0.04]) for (const lz of [z0 + 0.04, z1 - 0.04]) b.with(T.move(lx, 0, lz), () => b.lathe([[0.01, 0], [0.017, 0.14]], 12, M.wood, C.walnut));
}

function tableLamp(b, [x, z]) {
  b.with(T.move(x, LAMP_Y, z), () => {
    b.lathe([[0.0005, 0.001], [0.05, 0.001], [0.056, 0.006], [0.064, 0.03], [0.07, 0.06], [0.071, 0.085], [0.066, 0.115], [0.052, 0.145], [0.033, 0.168], [0.02, 0.183], [0.015, 0.196], [0.014, 0.205], [0.0005, 0.206]], 32, M.gloss, [0.5, 0.46, 0.4], { dens: 110 });
    b.lathe([[0.007, 0.2], [0.007, 0.32]], 10, M.metal, C.brass);
    b.lathe([[0.012, 0.3], [0.012, 0.322]], 12, M.metal, C.brass);
    b.sphere([0, 0.35, 0], 0.028, M.bulbBed, C.white, 14);
    b.lathe([[SHADE.r0, SHADE.y0], [SHADE.r1, SHADE.y1]], 48, M.shade, [0.75, 0.68, 0.56]);
    for (const [r, y] of [[SHADE.r0, SHADE.y0], [SHADE.r1, SHADE.y1]]) b.tube(Array.from({ length: 41 }, (_, i) => [r * Math.cos(i / 20 * Math.PI), y, r * Math.sin(i / 20 * Math.PI)]), 0.0022, 6, M.matte, [0.5, 0.42, 0.32]);
  });
}

function wardrobe(b) {
  const x0 = -2.4, xf = -1.84, z0 = -1.35, z1 = 1.05, h = 2.4, wd = C.lightOak, o = { r: 0.002, k: 1, grain: 1 };
  b.box([x0, 0, z0], [xf + 0.035, h, z0 + 0.022], M.wood, wd, o); b.box([x0, 0, z1 - 0.022], [xf + 0.035, h, z1], M.wood, wd, o);
  b.box([x0, h - 0.025, z0 + 0.022], [xf + 0.035, h, z1 - 0.022], M.wood, wd, { ...o, grain: 2 });
  b.box([x0, 0, z0 + 0.022], [xf + 0.02, 0.06, z1 - 0.022], M.wood, V.mul(wd, 0.75), { ...o, grain: 2 });
  b.box([x0 + 0.01, 0.06, z0 + 0.022], [xf - 0.03, h - 0.025, z1 - 0.022], M.matte, [0.08, 0.065, 0.05], { skip: '-x-y+y-z+z' });
  b.box([xf - 0.03, 0.06, z0 + 0.022], [xf + 0.02, 0.07, z1 - 0.022], M.metal, C.steel); b.box([xf - 0.03, h - 0.037, z0 + 0.022], [xf + 0.02, h - 0.025, z1 - 0.022], M.metal, C.steel);
  const y0 = 0.075, y1 = h - 0.042, zi0 = z0 + 0.024, zi1 = z1 - 0.024;
  const zm0 = MIRROR.z0 - 0.022, zm1 = MIRROR.z1 + 0.022;
  // portas laterais de madeira
  for (const [a, c, hz] of [[zi0, zm0 + 0.03, zm0 - 0.02], [zm1 - 0.03, zi1, zm1 + 0.012]]) {
    b.box([xf - 0.018, y0, a], [xf + 0.002, y1, c], M.wood, wd, { r: 0.002, k: 1, grain: 1, dens: 70 });
    b.box([xf + 0.002, 0.85, hz - 0.012], [xf + 0.012, 1.45, hz], M.metal, [0.2, 0.19, 0.18], { r: 0.003, k: 1 });
  }
  // porta central de espelho, em outro trilho
  const m = MIRROR, f = 0.022, fx = m.x - 0.022, F = (a, c) => b.box(a, c, M.metal, [0.35, 0.33, 0.31], { r: 0.002, k: 1 });
  F([fx, y0, zm0], [m.x + 0.006, y1, zm0 + f]); F([fx, y0, zm1 - f], [m.x + 0.006, y1, zm1]);
  F([fx, y0, zm0 + f], [m.x + 0.006, m.y0, zm1 - f]); F([fx, m.y1, zm0 + f], [m.x + 0.006, y1, zm1 - f]);
  b.quad([m.x, m.y0, m.z1], [0, 0, m.z0 - m.z1], [0, m.y1 - m.y0, 0], M.mirror, [0.9, 0.9, 0.9]);
  b.box([fx, m.y0, zm0 + f], [m.x - 0.004, m.y1, zm1 - f], M.matte, C.black, { skip: '+x-y+y-z+z' });
}

function tvWall(b) {
  const z = ROOM.z1;
  // painel ripado
  b.box([-1.02, 0.0, z - 0.012], [0.82, 2.12, z], M.matte, [0.03, 0.022, 0.017], { skip: '+z' });
  for (let i = 0; i < 41; i++) { const x = -1.02 + i * 0.045; b.box([x, 0, z - 0.034], [x + 0.03, 2.12, z - 0.012], M.wood, V.mul(C.walnut, 0.95 + 0.35 * b.rnd()), { grain: 1, skip: '+z-y', dens: 50 }); }
  // TV
  const { x, y, w, h } = TV, zf = TV.z;
  b.box([x - 0.2, y - 0.15, zf + 0.03], [x + 0.2, y + 0.15, z - 0.034], M.matte, C.black, { skip: '+z' });
  b.box([x - w / 2, y - h / 2, zf], [x + w / 2, y + h / 2, zf + 0.03], M.plastic, C.black, { r: 0.004 });
  b.quad([x + w / 2 - 0.009, y - h / 2 + 0.014, zf - 0.0008], [-(w - 0.018), 0, 0], [0, h - 0.023, 0], M.tv, C.black, { uv01: true });
  // rack
  const o = { r: 0.004, k: 1 }, a0 = -1.0, a1 = 0.8, zb = z - 0.036, zr = 1.99;
  b.box([a0, 0.4, zr], [a1, 0.425, zb], M.wood, C.lightOak, { ...o, dens: 100 }); b.box([a0, 0.13, zr], [a1, 0.15, zb], M.wood, C.lightOak, o);
  b.box([a0, 0.15, zr], [a0 + 0.02, 0.4, zb], M.wood, C.lightOak, { ...o, grain: 1 }); b.box([a1 - 0.02, 0.15, zr], [a1, 0.4, zb], M.wood, C.lightOak, { ...o, grain: 1 });
  b.box([a0 + 0.02, 0.15, zb - 0.01], [a1 - 0.02, 0.4, zb], M.matte, V.mul(C.lightOak, 0.5), { skip: '+z-y+y-x+x' });
  for (const p of [-0.4, 0.18]) b.box([p, 0.15, zr + 0.004], [p + 0.02, 0.4, zb - 0.01], M.wood, C.lightOak, { ...o, grain: 1 });
  for (const [p, q] of [[a0 + 0.022, -0.402], [0.202, a1 - 0.022]]) { b.box([p, 0.153, zr + 0.002], [q, 0.392, zr + 0.02], M.paint, [0.66, 0.64, 0.6], o); }
  for (const p of [a0 + 0.12, a1 - 0.12]) for (const q of [zr + 0.05, zb - 0.05]) b.with(T.move(p, 0, q), () => b.lathe([[0.009, 0], [0.016, 0.13]], 12, M.metal, C.black));
  // console no nicho, soundbar e enfeites
  b.box([-0.3, 0.151, 2.08], [0.08, 0.205, 2.32], M.plastic, C.black, { r: 0.008 }); b.box([-0.28, 0.205, 2.1], [0.06, 0.208, 2.3], M.gloss, C.black);
  b.box([-0.55, 0.426, 2.09], [0.35, 0.483, 2.17], M.uphol, C.charcoal, { r: 0.02, k: 3 });
  b.with(T.move(0.62, 0.425, 2.17), () => b.lathe([[0.0005, 0], [0.035, 0.001], [0.05, 0.02], [0.06, 0.055], [0.054, 0.1], [0.032, 0.14], [0.022, 0.17], [0.025, 0.19], [0.021, 0.189], [0.018, 0.17]], 28, M.matte, [0.55, 0.5, 0.43], { crease: 1.5 }));
  for (let i = 0; i < 5; i++) { // galhos secos
    const a = i * 1.3 + 0.4, s = 0.05 + 0.03 * b.rnd(), H = 0.26 + 0.1 * b.rnd();
    b.tube(Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [0.62 + Math.cos(a) * s * t * t * 1.6, 0.56 + H * t, 2.17 + Math.sin(a) * s * t * t * 1.2]; }), 0.0016, 5, M.matte, [0.4, 0.29, 0.17]);
    for (let k = 0; k < 7; k++) { const t = 0.55 + k * 0.07; b.sphere([0.62 + Math.cos(a) * s * t * t * 1.6 + 0.006 * Math.cos(k * 2.4), 0.56 + H * t, 2.17 + Math.sin(a) * s * t * t * 1.2 + 0.006 * Math.sin(k * 2.4)], 0.0065, M.matte, [0.6, 0.48, 0.32], 6, 20); }
  }
  book(b, 0.2, 0.27, 0.03, BOOKC[2], [T.move(-0.79, 0.425, 2.18), T.rotY(1.65)]);
  book(b, 0.18, 0.24, 0.024, BOOKC[3], [T.move(-0.78, 0.455, 2.18), T.rotY(1.5)]);
  // ar-condicionado
  b.box([-0.52, 2.27, 2.2], [0.32, 2.555, 2.4], M.plastic, [0.78, 0.78, 0.77], { r: 0.03, k: 4, skip: '+z' });
  b.box([-0.46, 2.276, 2.215], [0.26, 2.284, 2.265], M.matte, C.black, { skip: '+y' });
  b.box([-0.47, 2.266, 2.205], [0.27, 2.274, 2.25], M.plastic, [0.74, 0.74, 0.73], { r: 0.003, k: 1 });
}

function desk(b) {
  const x0 = 1.76, x1 = 2.38, z0 = 0.94, z1 = 2.34, y = 0.75, leg = 0.035, o = { r: 0.003, k: 1 };
  b.box([x0, y - 0.03, z0], [x1, y, z1], M.wood, C.lightOak, { r: 0.004, k: 2, grain: 2, dens: 120 });
  for (const z of [z0 + 0.03, z1 - 0.03 - leg]) {
    b.box([x0 + 0.03, 0, z], [x0 + 0.03 + leg, y - 0.03, z + leg], M.matte, C.black, o); b.box([x1 - 0.05 - leg, 0, z], [x1 - 0.05, y - 0.03, z + leg], M.matte, C.black, o);
    b.box([x0 + 0.03 + leg, 0.04, z], [x1 - 0.05 - leg, 0.04 + leg, z + leg], M.matte, C.black, o);
  }
  b.box([x1 - 0.085, 0.45, z0 + 0.065], [x1 - 0.06, 0.7, z1 - 0.065], M.matte, C.black, o);
  // gaveteiro
  b.box([1.83, 0.05, 1.86], [2.3, 0.62, 2.26], M.paint, [0.7, 0.69, 0.66], { r: 0.004 });
  for (let i = 0; i < 3; i++) { b.box([1.815, 0.065 + i * 0.185, 1.866], [1.83, 0.243 + i * 0.185, 2.254], M.paint, [0.7, 0.69, 0.66], o); b.box([1.803, 0.15 + i * 0.185, 2.0], [1.815, 0.16 + i * 0.185, 2.12], M.metal, C.steel, { r: 0.003, k: 1 }); }
  for (const x of [1.87, 2.26]) for (const z of [1.9, 2.22]) b.sphere([x, 0.026, z], 0.025, M.plastic, C.black, 10);
  // monitor 27"
  const mz = 1.53, my = 1.115, mx = 2.2;
  b.with([T.move(mx, 0, mz), T.rotY(-0.06)], () => {
    b.box([0, my - 0.185, -0.308], [0.016, my + 0.182, 0.308], M.plastic, C.black, { r: 0.004 });
    b.box([0.016, my - 0.11, -0.15], [0.05, my + 0.11, 0.15], M.plastic, C.black, { r: 0.015, k: 3 });
    b.quad([-0.0007, my - 0.172, -0.302], [0, 0, 0.604], [0, 0.349, 0], M.screen, [0.5, 0.5, 0.5], { uv01: true });
    b.box([0.05, y + 0.012, -0.025], [0.068, my + 0.04, 0.025], M.metal, [0.3, 0.3, 0.31], { r: 0.004 });
    b.box([-0.06, y + 0.0005, -0.13], [0.12, y + 0.012, 0.13], M.metal, [0.3, 0.3, 0.31], { r: 0.005 });
  });
  // tapete de mesa, teclado e mouse
  b.box([1.795, y, 1.17], [2.08, y + 0.003, 1.95], M.uphol, C.charcoal, { r: 0.0015, k: 1, skip: '-y' });
  b.with([T.move(1.93, y + 0.003, 1.46), T.rotY(0.02)], () => {
    b.box([-0.063, 0, -0.18], [0.063, 0.014, 0.18], M.metal, [0.45, 0.45, 0.46], { r: 0.004 });
    for (let r = 0; r < 5; r++) {
      const x = 0.045 - r * 0.0225; let z = -0.171;
      const ws = r === 4 ? [1.3, 1.3, 1.3, 6.4, 1.3, 1.3, 1.3, 1.3] : r === 3 ? [2, ...Array(11).fill(1), 2.35] : r === 2 ? [1.7, ...Array(11).fill(1), 2.0] : r === 1 ? [1.4, ...Array(12).fill(1), 1.5] : [...Array(13).fill(1), 1.9];
      const sum = ws.reduce((a, c) => a + c, 0), u = 0.342 / sum;
      for (const w of ws) { b.box([x - 0.0098, 0.013, z + 0.001], [x + 0.0098, 0.0185, z + w * u - 0.001], M.plastic, w > 1.2 ? [0.3, 0.3, 0.31] : [0.62, 0.62, 0.61], { skip: '-y', dens: 30 }); z += w * u; }
    }
  });
  b.with([T.move(1.91, y + 0.003, 1.76)], () => b.surface((u, v) => { const a = v * Math.PI * 2, r = Math.sin(u * Math.PI / 2); return [0.055 * r * Math.cos(a), 0.034 * Math.pow(Math.max(0, 1 - r * r), 0.42), 0.032 * r * Math.sin(a)]; }, 10, 24, M.plastic, [0.03, 0.03, 0.033], { flip: true, eps: 0.01 }));
  // caneca, caderno, porta-canetas
  b.with(T.move(1.88, y, 1.07), () => {
    b.lathe([[0.0005, 0.001], [0.034, 0.001], [0.039, 0.006], [0.04, 0.09], [0.0385, 0.093], [0.036, 0.09], [0.035, 0.07]], 28, M.gloss, [0.6, 0.55, 0.47], { crease: 1.2, dens: 120 });
    b.lathe([[0.0355, 0.071], [0.0005, 0.0711]], 20, M.gloss, [0.035, 0.015, 0.007]);
    b.tube(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [0, 0.048 + 0.028 * Math.sin(a), -0.037 - 0.026 * Math.cos(a)]; }), 0.0052, 8, M.gloss, [0.6, 0.55, 0.47]);
  });
  book(b, 0.15, 0.21, 0.014, [0.04, 0.07, 0.06], [T.move(1.92, y, 2.17), T.rotY(0.25)]);
  b.with([T.move(1.93, y + 0.0185, 2.17), T.rotY(0.6)], () => b.tube([[0, 0, -0.07], [0, 0, 0.055], [0, -0.001, 0.069]], (t) => (t > 0.9 ? 0.001 : 0.004), 8, M.metal, C.brass, { caps: true }));
  b.with(T.move(2.27, y, 1.08), () => {
    b.lathe([[0.0005, 0.001], [0.036, 0.001], [0.037, 0.095], [0.034, 0.095], [0.034, 0.02]], 24, M.matte, C.sage, { dens: 100 });
    const cs = [[0.5, 0.3, 0.05], C.black, [0.05, 0.12, 0.3], [0.45, 0.07, 0.05]];
    cs.forEach((c, i) => { const a = i * 1.7; b.tube([[0.015 * Math.cos(a), 0.02, 0.015 * Math.sin(a)], [0.03 * Math.cos(a), 0.15 + 0.012 * i, 0.03 * Math.sin(a)]], 0.0038, 7, M.plastic, c, { caps: true }); });
  });
  // luminária articulada
  const L = DESK_LAMP, base = [2.24, y, 2.14], j1 = [2.31, 1.13, 2.2], j2 = [2.09, 1.33, 2.035], head = V.sub(L.p, V.mul(L.d, 0.085)), mt = [0.05, 0.05, 0.052];
  b.with(T.move(...base), () => b.lathe([[0.0005, 0.001], [0.085, 0.001], [0.088, 0.006], [0.085, 0.017], [0.02, 0.021], [0.011, 0.025], [0.011, 0.05], [0.0005, 0.051]], 36, M.matte, mt));
  b.tube([V.add(base, [0, 0.04, 0]), j1], 0.0065, 10, M.matte, mt); b.tube([j1, j2], 0.0065, 10, M.matte, mt); b.tube([j2, head], 0.0055, 8, M.matte, mt);
  b.sphere(j1, 0.014, M.metal, C.brass, 12); b.sphere(j2, 0.014, M.metal, C.brass, 12);
  const ax = V.mul(L.d, -1), sx = V.norm(V.cross([0, 0, 1], ax)), sz = V.cross(sx, ax);
  b.with([T.move(...L.p), (p) => V.add(V.add(V.mul(sx, p[0]), V.mul(ax, p[1])), V.mul(sz, p[2]))], () => {
    const out = [[0.068, -0.012], [0.062, 0.015], [0.045, 0.05], [0.027, 0.075], [0.018, 0.09], [0.0005, 0.092]];
    b.lathe(out, 32, M.matte, mt, { crease: 2 });
    b.lathe([[0.0005, 0.07], [0.026, 0.066], [0.043, 0.046], [0.0605, 0.013], [0.0665, -0.012]], 32, M.bulbDesk, [0.22, 0.21, 0.19], { crease: 2 });
    b.sphere([0, 0.024, 0], 0.024, M.bulbDesk, C.white, 14);
  });
  // prateleira
  const sy = 1.72, sx0 = 2.16;
  b.box([sx0, sy, 0.98], [2.4, sy + 0.028, 2.26], M.wood, C.lightOak, { r: 0.003, k: 1, grain: 2, skip: '+x' });
  for (const z of [1.15, 2.08]) { b.box([2.2, sy - 0.006, z], [2.394, sy, z + 0.025], M.matte, C.black); b.box([2.394, sy - 0.14, z], [2.4, sy, z + 0.025], M.matte, C.black, { skip: '+x' }); }
  const e = bookRow(b, sx0, sy + 0.028, 1.02, 1.55, 0.19);
  b.with([T.move(sx0 + 0.02, sy + 0.029, e + 0.012), T.rotX(0.24)], () => b.box([0, 0, 0], [0.15, 0.21, 0.024], M.matte, BOOKC[8], { r: 0.0025, k: 1 }));
  b.with(T.move(2.28, sy + 0.028, 1.86), () => { b.lathe([[0.0005, 0.001], [0.038, 0.001], [0.05, 0.075], [0.046, 0.075], [0.044, 0.062]], 24, M.matte, [0.6, 0.57, 0.52]); b.lathe([[0.0455, 0.063], [0.0005, 0.066]], 16, M.soil, [0.05, 0.03, 0.02]); });
  for (let i = 0; i < 26; i++) { // jiboia pendente
    const a = i * 2.4, r = 0.03 + 0.07 * b.rnd(), h = i < 14 ? 0.09 + 0.07 * b.rnd() : lerp(0.06, -0.26, (i - 14) / 12);
    const dir = i < 14 ? a : Math.PI + (b.rnd() - 0.5) * 1.6, rr = i < 14 ? r : 0.12 + 0.03 * b.rnd();
    leaf(b, [2.28 + Math.cos(dir) * rr * 0.6, sy + 0.03 + h, 1.86 + Math.sin(dir) * rr], dir, i < 14 ? 0.5 : -0.9, 0.075 + 0.03 * b.rnd(), 0.055, [0.13, 0.27, 0.07], 5);
  }
  b.box([2.2, sy + 0.028, 2.03], [2.36, sy + 0.13, 2.2], M.uphol, [0.4, 0.33, 0.24], { r: 0.006, k: 2, skip: '-y' });
  // cesto de papel
  b.with(T.move(1.62, 0, 2.2), () => { b.lathe([[0.0005, 0.004], [0.1, 0.004], [0.13, 0.28], [0.127, 0.28], [0.098, 0.01]], 32, M.matte, [0.06, 0.06, 0.062]); b.lathe([[0.098, 0.012], [0.0005, 0.013]], 20, M.matte, [0.06, 0.06, 0.062]); });
}

function chair(b) {
  const fab = [0.17, 0.18, 0.18], bk = [0.03, 0.03, 0.032];
  b.with([T.move(1.42, 0, 1.38), T.rotY(Math.PI / 2 - 0.42)], () => { // de frente para +z local
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a);
      b.tube([[0.02 * c, 0.105, 0.02 * s], [0.14 * c, 0.095, 0.14 * s], [0.27 * c, 0.072, 0.27 * s], [0.29 * c, 0.068, 0.29 * s]], (t) => 0.024 - 0.01 * t, 10, M.metal, C.steel, { caps: true });
      for (const o of [-0.013, 0.013]) b.with([T.move(0.28 * c - s * o, 0.028, 0.28 * s + c * o), T.rotY(-a), T.rotX(Math.PI / 2)], () => b.lathe([[0.0005, -0.01], [0.024, -0.01], [0.028, -0.006], [0.028, 0.006], [0.024, 0.01], [0.0005, 0.01]], 16, M.plastic, bk));
    }
    b.lathe([[0.028, 0.07], [0.028, 0.24], [0.016, 0.242], [0.016, 0.42]], 18, M.metal, C.steel);
    b.box([-0.13, 0.4, -0.13], [0.13, 0.43, 0.13], M.plastic, bk, { r: 0.012 });
    // assento e encosto curvos
    b.with((p) => [p[0], p[1] + 0.09 * p[0] * p[0] - (p[2] > 0.1 ? 0.5 * (p[2] - 0.1) ** 2 : 0), p[2]], () => subdivBox(b, [-0.25, 0.43, -0.23], [0.25, 0.505, 0.26], 0.034, M.uphol, fab));
    b.with([T.move(0, 0.62, -0.25), T.rotX(-0.13), (p) => [p[0], p[1], p[2] + 0.55 * p[0] * p[0] + 0.12 * (p[1] - 0.14) ** 2]], () => {
      subdivBox(b, [-0.225, -0.02, -0.025], [0.225, 0.47, 0.035], 0.028, M.uphol, fab);
      subdivBox(b, [-0.2, 0.02, -0.04], [0.2, 0.42, -0.022], 0.008, M.plastic, bk);
    });
    b.tube([[0, 0.415, -0.08], [0, 0.42, -0.24], [0, 0.46, -0.3], [0, 0.56, -0.312], [0, 0.72, -0.325]], 0.02, 10, M.metal, C.steel);
    for (const s of [-1, 1]) {
      b.tube([[s * 0.12, 0.415, 0], [s * 0.27, 0.42, 0], [s * 0.295, 0.45, -0.005], [s * 0.295, 0.63, -0.02]], 0.011, 8, M.metal, C.steel);
      b.box([s * 0.295 - 0.03, 0.63, -0.14], [s * 0.295 + 0.03, 0.655, 0.11], M.plastic, bk, { r: 0.011, k: 3 });
    }
  });
}

function curtains(b) {
  const y1 = 2.44, x = 2.29;
  b.tube([[x, y1, -2.0], [x, y1, 0.88]], 0.011, 12, M.metal, C.brass); b.sphere([x, y1, -2.01], 0.02, M.metal, C.brass, 14); b.sphere([x, y1, 0.89], 0.02, M.metal, C.brass, 14);
  for (const z of [-1.9, 0.86]) { b.tube([[x, y1, z], [2.4, y1, z]], 0.007, 8, M.metal, C.brass); }
  const panel = (za, zb, folds, seed) => curtainPanel(b, x, y1, za, zb, folds, seed, M.curtain, C.linen);
  panel(-1.95, -1.44, 7, 3); panel(0.44, 0.84, 6, 19);
}

function decor(b) {
  // tapete
  b.box([-1.42, 0, -1.5], [1.28, 0.014, 0.5], M.rug, [0.58, 0.53, 0.45], { r: 0.006, k: 2, skip: '-y', dens: 80 });
  // quadros
  for (const [x, m] of [[-0.44, M.art1], [0.24, M.art2]]) {
    const w = 0.52, h = 0.7, y = 1.69, z = ROOM.z0, f = 0.018, F = (a, c) => b.box(a, c, M.wood, C.lightOak, { r: 0.002, k: 1, grain: c[0] - a[0] > 0.1 ? 0 : 1 });
    F([x - w / 2, y - h / 2, z], [x - w / 2 + f, y + h / 2, z + 0.028]); F([x + w / 2 - f, y - h / 2, z], [x + w / 2, y + h / 2, z + 0.028]);
    F([x - w / 2 + f, y - h / 2, z], [x + w / 2 - f, y - h / 2 + f, z + 0.028]); F([x - w / 2 + f, y + h / 2 - f, z], [x + w / 2 - f, y + h / 2, z + 0.028]);
    b.quad([x - w / 2 + f, y - h / 2 + f, z + 0.012], [w - 2 * f, 0, 0], [0, h - 2 * f, 0], m, [0.4, 0.38, 0.35], { uv01: true });
  }
  // criado-mudo esquerdo: livros e óculos; direito: copo e celular
  book(b, 0.14, 0.21, 0.028, BOOKC[1], [T.move(-1.36, LAMP_Y, -2.09), T.rotY(0.2)]); 
  book(b, 0.13, 0.19, 0.02, BOOKC[9], [T.move(-1.355, LAMP_Y + 0.028, -2.09), T.rotY(-0.12)]);
  b.with(T.move(1.19, LAMP_Y, -2.05), () => { b.lathe([[0.0005, 0.001], [0.033, 0.001], [0.035, 0.004], [0.036, 0.1], [0.0345, 0.1], [0.033, 0.012]], 28, M.gloss, [0.4, 0.45, 0.46], { crease: 1.2 }); });
  b.with([T.move(0.94, LAMP_Y, -2.05), T.rotY(0.3)], () => { b.box([-0.036, 0, -0.074], [0.036, 0.008, 0.074], M.metal, [0.2, 0.2, 0.22], { r: 0.003 }); b.box([-0.034, 0.008, -0.072], [0.034, 0.0084, 0.072], M.gloss, [0.008, 0.008, 0.01]); });
  // chinelos ao lado da cama
  for (const [x, z, a] of [[0.98, -0.9, 0.08], [1.09, -0.92, -0.05]]) b.with([T.move(x, 0.014, z), T.rotY(a)], () => {
    b.surface((u, v) => { const t = v * Math.PI * 2, r = Math.sqrt(Math.max(u, 1e-6)); const zz = Math.cos(t) * r; return [0.044 * r * Math.sin(t) * (1 + 0.12 * zz), 0.02 * Math.pow(1 - Math.pow(r, 8), 0.4), 0.125 * zz]; }, 8, 28, M.uphol, [0.42, 0.36, 0.28], { eps: 0.01, flip: false });
    b.surface((u, v) => { const t = u * Math.PI, z0 = lerp(0.015, 0.105, v); const w = 0.047 * (1 - 0.35 * v * v); return [-w * Math.cos(t), 0.012 + 0.043 * Math.sin(t) * (1 - 0.45 * v), z0]; }, 14, 6, M.duvet, [0.4, 0.32, 0.24], { flip: true });
  });
}

export function bedroom(b) {
  room(b); ceilingLamp(b); bed(b);
  nightstand(b, -1.25, -1); nightstand(b, 1.05, 1);
  lampPos.forEach((p) => tableLamp(b, p));
  wardrobe(b); tvWall(b); desk(b); chair(b); plant(b); curtains(b); decor(b);
}
