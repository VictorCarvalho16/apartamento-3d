// Pré-cálculo da iluminação global. Sem dependências: BVH + ray tracing em JS com worker_threads.
// Uso: node tools/bake.mjs [planta] [qualidade]   (0.15 = rascunho, 1 = final). Usa metade dos núcleos; para mudar, NUCLEOS=2 node tools/bake.mjs ...
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { buildScene } from '../src/scene.js';
import { montarCasa, assinatura } from '../src/planta.js';
import { MATS, G } from '../src/materials.js';
import { lerIES, naTabela, tabela } from '../src/fotometria.js';
import { split, abrirPlanta, mestre, NUCLEOS } from './luz.mjs';

// --direcional grava os momentos para o comparativo da qualidade Alta.
// --dispersao inclui a emissão dos difusores no cálculo de sete rebatimentos.
const penumbra = isMainThread ? process.argv.includes('--penumbra') : workerData.penumbra;
const dispersao = isMainThread ? penumbra || process.argv.includes('--dispersao') : workerData.dispersao;
const contatos = isMainThread && process.argv.includes('--contatos');
const direcional = isMainThread ? process.argv.includes('--direcional') : workerData.direcional;
const ID = isMainThread ? process.argv.slice(2).find((a) => !a.startsWith('--') && !/^[\d.]+$/.test(a)) ?? 'apartamento' : null, casa = isMainThread ? abrirPlanta(ID) : montarCasa(workerData.planta);
const { zones: ZONES, layers: NUM_SLOTS, grupos: NUM_GROUPS, sois: SOIS } = casa, CH = NUM_GROUPS * 3, NS = SOIS.length;
const shared = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT));

// ------------------------------------------------------------------ BVH (SAH com bins)
function buildBVH(scene) {
  const f = new Float32Array(scene.vertices), u8 = new Uint8Array(scene.vertices), S = scene.stride / 4, idx = scene.indices;
  const keep = [];
  for (let t = 0; t < scene.numTris; t++) {
    if (MATS[u8[idx[t * 3] * scene.stride + 34]].noBlock) continue;
    const [a, b, c] = [idx[t * 3] * S, idx[t * 3 + 1] * S, idx[t * 3 + 2] * S];
    const e = [0, 1, 2].map((k) => f[b + k] - f[a + k]), g = [0, 1, 2].map((k) => f[c + k] - f[a + k]);
    if (Math.hypot(e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]) > 1e-12) keep.push(t);
  }
  const n = keep.length, bb = new Float32Array(n * 6), cen = new Float32Array(n * 3), ord = Uint32Array.from({ length: n }, (_, i) => i);
  keep.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const v = [0, 1, 2].map((q) => f[idx[t * 3 + q] * S + k]);
      bb[i * 6 + k] = Math.min(...v) - 1e-6; bb[i * 6 + 3 + k] = Math.max(...v) + 1e-6; cen[i * 3 + k] = (bb[i * 6 + k] + bb[i * 6 + 3 + k]) / 2;
    }
  });
  const nodeB = shared(Float32Array, n * 2 * 6), nodeI = shared(Int32Array, n * 2 * 2); let nn = 1;
  const BINS = 16, area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const grow = (b, i) => { for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], bb[i * 6 + k]); b[k + 3] = Math.max(b[k + 3], bb[i * 6 + 3 + k]); } };
  const merge = (a, b) => [0, 1, 2, 3, 4, 5].map((k) => (k < 3 ? Math.min(a[k], b[k]) : Math.max(a[k], b[k])));
  const E = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  const stack = [[0, 0, n]];
  while (stack.length) {
    const [node, s, e] = stack.pop(), box = E(), cb = E();
    for (let i = s; i < e; i++) { grow(box, ord[i]); for (let k = 0; k < 3; k++) { const c = cen[ord[i] * 3 + k]; cb[k] = Math.min(cb[k], c); cb[k + 3] = Math.max(cb[k + 3], c); } }
    nodeB.set(box, node * 6);
    let best = (e - s) * area(box), ax = -1, sp = 0;
    if (e - s > 2) for (let k = 0; k < 3; k++) {
      const ext = cb[k + 3] - cb[k]; if (ext < 1e-6) continue;
      const cnt = new Array(BINS).fill(0), bs = Array.from({ length: BINS }, E);
      for (let i = s; i < e; i++) { const q = Math.min(BINS - 1, Math.floor((cen[ord[i] * 3 + k] - cb[k]) / ext * BINS)); cnt[q]++; grow(bs[q], ord[i]); }
      const R = []; let acc = E(), c = 0;
      for (let q = BINS - 1; q > 0; q--) { acc = merge(acc, bs[q]); c += cnt[q]; R[q] = c * area(acc); }
      acc = E(); c = 0;
      for (let q = 0; q < BINS - 1; q++) { acc = merge(acc, bs[q]); c += cnt[q]; const cost = c * area(acc) + R[q + 1] + area(box) * 0.8; if (cost < best) { best = cost; ax = k; sp = q; } }
    }
    let m = s;
    if (ax >= 0) {
      const ext = cb[ax + 3] - cb[ax];
      for (let i = s; i < e; i++) if (Math.min(BINS - 1, Math.floor((cen[ord[i] * 3 + ax] - cb[ax]) / ext * BINS)) <= sp) { const t = ord[i]; ord[i] = ord[m]; ord[m++] = t; }
    } else if (e - s > 12) m = (s + e) >> 1;
    if (m === s || m === e) { nodeI[node * 2] = s; nodeI[node * 2 + 1] = e - s; continue; }
    const l = nn; nn += 2; nodeI[node * 2] = l; nodeI[node * 2 + 1] = 0;
    stack.push([l, s, m], [l + 1, m, e]);
  }
  // triângulos já na ordem da BVH: v0, e1, e2 | uv de lightmap | material + tinta
  const tri = shared(Float32Array, n * 9), tuv = shared(Float32Array, n * 6), tmat = shared(Uint8Array, n), talb = shared(Float32Array, n * 3);
  for (let i = 0; i < n; i++) {
    const t = keep[ord[i]], v = [0, 1, 2].map((q) => idx[t * 3 + q] * S);
    for (let k = 0; k < 3; k++) { tri[i * 9 + k] = f[v[0] + k]; tri[i * 9 + 3 + k] = f[v[1] + k] - f[v[0] + k]; tri[i * 9 + 6 + k] = f[v[2] + k] - f[v[0] + k]; }
    for (let q = 0; q < 3; q++) { tuv[i * 6 + q * 2] = f[v[q] + 5] * scene.atlasW - 0.5; tuv[i * 6 + q * 2 + 1] = f[v[q] + 6] * scene.atlasH - 0.5; }
    const o = v[0] * 4; tmat[i] = u8[o + 34]; for (let k = 0; k < 3; k++) talb[i * 3 + k] = MATS[tmat[i]].metal ? (u8[o + 36 + k] / 255) ** 2 * 0.7 : (u8[o + 36 + k] / 255) ** 2;
  }
  return { nodeB, nodeI, tri, tuv, tmat, talb };
}

// Malha importada: cada ponto do retângulo pega o lugar mais próximo dentro dos triângulos da carta. Os que ficam fora de todos
// repetem a borda, então nenhum fica preto e a interpolação não puxa sombra de fora
function pintarMalha(p, tex, W) {
  const melhor = new Float32Array(p.w * p.h).fill(Infinity), pos = (t) => [p.st[t * 2] * (p.w - 1), p.st[t * 2 + 1] * (p.h - 1)];
  const noLado = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return [t, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y)]; };
  for (let t = 0; t < p.tri.length; t += 3) {
    const v = [p.tri[t], p.tri[t + 1], p.tri[t + 2]], [a, b, c] = v.map(pos), det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x; if (!melhor[i]) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det, s = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det; let m = [1 - u - s, u, s], d = 0;
      if (Math.abs(det) < 1e-9 || m.some((q) => q < 0)) { d = Infinity; for (const [e, f, g, h] of [[a, b, 0, 1], [b, c, 1, 2], [c, a, 2, 0]]) { const [k, l] = noLado(x, y, e, f); if (l < d) { d = l; m = [0, 0, 0]; m[g] = 1 - k; m[h] = k; } } }
      if (d >= melhor[i]) continue; melhor[i] = d;
      const k = (p.y + y) * W + p.x + x, pesos = m.map((q) => q * 0.96 + 0.04 / 3), mix = (A, e) => pesos.reduce((r, q, j) => r + q * A[v[j] * 3 + e], 0), n = [mix(p.N, 0), mix(p.N, 1), mix(p.N, 2)], l = Math.hypot(...n) || 1; // um pouco para dentro: o raio não sai da quina
      for (let e = 0; e < 3; e++) { tex.nrm[k * 3 + e] = n[e] / l; tex.pos[k * 3 + e] = mix(p.P, e); } tex.matT[k] = p.mat; tex.zoneT[k] = p.zone;
    }
  }
  return p.w * p.h;
}

// Uma carta enfiada em uma costura pode não ter nenhum ponto válido e sairia preta: cada um pega a luz do ponto válido
// mais próximo, virado para o mesmo lado, de outra carta da mesma peça. Devolve pares [ponto, de onde vem a luz]
function emprestar(patches, tex, W) {
  const saida = [], pecas = new Map(); for (const p of patches) if (p.tri) { const l = []; for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) l.push(y * W + x); if (!pecas.has(p.part)) pecas.set(p.part, []); pecas.get(p.part).push(l); }
  for (const cartas of pecas.values()) { const fontes = cartas.flat().filter((k) => tex.valid[k]); for (const carta of cartas) if (!carta.some((k) => tex.valid[k])) for (const k of carta) {
    let melhor = -1, d = Infinity; for (const o of fontes) { let dist = 0, lado = 0; for (let e = 0; e < 3; e++) { dist += (tex.pos[o * 3 + e] - tex.pos[k * 3 + e]) ** 2; lado += tex.nrm[o * 3 + e] * tex.nrm[k * 3 + e]; } if (lado > 0.3 && dist < d) { d = dist; melhor = o; } } if (melhor >= 0) saida.push([k, melhor]); } }
  return saida;
}

// ------------------------------------------------------------------ worker
function workerMain() {
  const { bvh, tex, W, H, q } = workerData, { nodeB, nodeI, tri, tuv, tmat, talb } = bvh;
  const { pos, nrm, matT, zoneT, valid, direct, sun, src, dst, tmp } = tex, { patches } = workerData;
  const stack = new Int32Array(96), PI = Math.PI;
  const twoS = MATS.map((m) => !!m.two), thin = MATS.map((m) => !!m.thin), MIR = MATS.findIndex((m) => m.name === 'mirror');
  let hT = 0, hI = -1, hU = 0, hV = 0, hBack = false;
  function trace(ox, oy, oz, dx, dy, dz, tmax, any) {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, node = 0; hI = -1; hT = tmax;
    for (;;) {
      const c = nodeI[node * 2 + 1], l = nodeI[node * 2];
      if (c > 0) {
        for (let i = l; i < l + c; i++) {
          const o = i * 9, e1x = tri[o + 3], e1y = tri[o + 4], e1z = tri[o + 5], e2x = tri[o + 6], e2y = tri[o + 7], e2z = tri[o + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-14 && det < 1e-14) continue;
          const inv = 1 / det, tx = ox - tri[o], ty = oy - tri[o + 1], tz = oz - tri[o + 2], u = (tx * px + ty * py + tz * pz) * inv;
          if (u < -1e-6 || u > 1.000001) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < -1e-6 || u + v > 1.000001) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t > 1e-5 && t < hT) { if (any) return true; hT = t; hI = i; hU = u; hV = v; hBack = det < 0; }
        }
      } else {
        let a = l * 6, b = a + 6;
        let t0 = (nodeB[a] - ox) * ix, t1 = (nodeB[a + 3] - ox) * ix, n = Math.min(t0, t1), f = Math.max(t0, t1);
        t0 = (nodeB[a + 1] - oy) * iy; t1 = (nodeB[a + 4] - oy) * iy; n = Math.max(n, Math.min(t0, t1)); f = Math.min(f, Math.max(t0, t1));
        t0 = (nodeB[a + 2] - oz) * iz; t1 = (nodeB[a + 5] - oz) * iz; n = Math.max(n, Math.min(t0, t1), 0); f = Math.min(f, Math.max(t0, t1), hT);
        t0 = (nodeB[b] - ox) * ix; t1 = (nodeB[b + 3] - ox) * ix; let m = Math.min(t0, t1), g = Math.max(t0, t1);
        t0 = (nodeB[b + 1] - oy) * iy; t1 = (nodeB[b + 4] - oy) * iy; m = Math.max(m, Math.min(t0, t1)); g = Math.min(g, Math.max(t0, t1));
        t0 = (nodeB[b + 2] - oz) * iz; t1 = (nodeB[b + 5] - oz) * iz; m = Math.max(m, Math.min(t0, t1), 0); g = Math.min(g, Math.max(t0, t1), hT);
        const ha = n <= f, hb = m <= g;
        if (ha && hb) { if (n < m) { stack[sp++] = l + 1; node = l; } else { stack[sp++] = l; node = l + 1; } continue; }
        if (ha) { node = l; continue; } if (hb) { node = l + 1; continue; }
      }
      if (sp === 0) break; node = stack[--sp];
    }
    return hI >= 0;
  }
  // filtro à-trous guiado por posição e normal, dentro de cada retângulo
  const K = [0.375, 0.25, 0.0625];
  function filterPatch(p, B, tmp, C, st, minSize) {
    if (!(minSize > 3 ? Math.min(p.w, p.h) > minSize && !p.two : p.w > 3 || p.h > 3)) return; const s = new Float64Array(C);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const k = (p.y + y) * W + p.x + x; let ws = 0; if (!valid[k]) continue; s.fill(0);
      for (let dy = -2; dy <= 2; dy++) { const yy = y + dy * st; if (yy < 0 || yy >= p.h) continue; for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx * st; if (xx < 0 || xx >= p.w) continue; const n = (p.y + yy) * W + p.x + xx; if (!valid[n]) continue;
        const nd = nrm[k * 3] * nrm[n * 3] + nrm[k * 3 + 1] * nrm[n * 3 + 1] + nrm[k * 3 + 2] * nrm[n * 3 + 2]; if (nd < 0.5) continue;
        const pd = Math.abs((pos[n * 3] - pos[k * 3]) * nrm[k * 3] + (pos[n * 3 + 1] - pos[k * 3 + 1]) * nrm[k * 3 + 1] + (pos[n * 3 + 2] - pos[k * 3 + 2]) * nrm[k * 3 + 2]);
        let w = K[Math.abs(dx)] * K[Math.abs(dy)] * nd ** 12 * Math.exp(-pd * 120);
        if (direcional) {
          const guia = B === direct ? tmp : direct;
          const vis = (i) => guia[i * NUM_GROUPS] + sun[i * NS];
          const a = vis(n), b = vis(k);
          w *= Math.exp(-pd * 130 - 2.2 * Math.abs(a-b) / (.025+a+b));
        }
        ws += w; for (let c = 0; c < C; c++) s[c] += w * tmp[n * C + c];
      } }
      if (ws > 0) for (let c = 0; c < C; c++) B[k * C + c] = s[c] / ws;
    }
  }
  let seed = 1;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const radical = (b) => { b = (b << 16) | (b >>> 16); b = ((b & 0x55555555) << 1) | ((b & 0xAAAAAAAA) >>> 1); b = ((b & 0x33333333) << 2) | ((b & 0xCCCCCCCC) >>> 2); b = ((b & 0x0F0F0F0F) << 4) | ((b & 0xF0F0F0F0) >>> 4); b = ((b & 0x00FF00FF) << 8) | ((b & 0xFF00FF00) >>> 8); return (b >>> 0) * 2.3283064365386963e-10; };
  const fr = (x) => x - Math.floor(x);
  const sky = (y) => (y > 0 ? 1.5 - 0.75 * Math.min(1, y * 1.6) : 0.75);
  const SOL_DE = Array.from({ length: NUM_GROUPS }, (_, g) => SOIS.findIndex((s) => s.grupo === g)), EPS = 1.5e-3; // qual sol acende cada grupo, ou -1
  let X, Y, Z, nx, ny, nz, tx, ty, tz, bx, by, bz;
  const basis = () => { const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a; tx = 1 + s * nx * nx * a; ty = s * b; tz = -s * nx; bx = b; by = s + ny * ny * a; bz = -ny; };
  let dX, dY, dZ;
  const cosDir = (u, v) => { const r = Math.sqrt(u), p = 2 * PI * v, a = r * Math.cos(p), b = r * Math.sin(p), c = Math.sqrt(1 - u); dX = tx * a + bx * b + nx * c; dY = ty * a + by * b + ny * c; dZ = tz * a + bz * b + nz * c; };
  // contribuição de um ponto emissor: devolve cos/(d²) se visível
  const vis = (px, py, pz, min2) => {
    const x = px - X, y = py - Y, z = pz - Z, d2 = x * x + y * y + z * z, d = Math.sqrt(d2); dX = x / d; dY = y / d; dZ = z / d;
    const c = dX * nx + dY * ny + dZ * nz; if (c <= 0) return 0;
    if (trace(X, Y, Z, dX, dY, dZ, d - 1e-3, true)) return 0; return c / Math.max(d2, min2);
  };
  const setT = (i, side) => { const o = i * 3; nx = nrm[o] * side; ny = nrm[o + 1] * side; nz = nrm[o + 2] * side; X = pos[o] + nx * EPS; Y = pos[o + 1] + ny * EPS; Z = pos[o + 2] + nz * EPS; basis(); };

  // base perpendicular à direção de cada luz, para sortear pontos na superfície dela
  const perfis = new Map(), perfil = (nome) => { if (!perfis.has(nome)) perfis.set(nome, tabela(lerIES(readFileSync(new URL(`./ies/${nome}.ies`, import.meta.url), 'utf8')))); return perfis.get(nome); };
  const lights = casa.lights.map((L) => { const d = L.d ?? [0, -1, 0], u = Math.abs(d[1]) < 0.9 ? [-d[2], 0, d[0]] : [1, 0, 0], l = Math.hypot(...u); let U = u.map((x) => x / l); const k = U[0] * d[0] + U[1] * d[1] + U[2] * d[2]; U = U.map((x, i) => x - k * d[i]); const m = Math.hypot(...U); U = U.map((x) => x / m);
    // O atlas é multiplicado pela força do circuito na exibição. Converter
    // a radiância da peça para essa mesma unidade evita aplicar a força duas vezes.
    const circuito = casa.circuitos.find(c => c.grupo === L.g);
    const emissao = dispersao && circuito?.forca > 0 ? (circuito.brilho?.forca ?? 0) / circuito.forca : 0;
    return { emissao, k: 1, ...L, tabela: L.perfil && perfil(L.perfil), d, U, W: [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], mask: L.zones.reduce((a, z) => a | (1 << z), 0) }; });
  // ponto ao ar livre: a abertura ou área aberta mais próxima, que diz para que lado fica o céu. Dentro de um cômodo devolve null
  const rooms = ZONES.filter((q) => !q.externo).map((q) => Float64Array.from([q.lo[0], -1, q.lo[2], q.hi[0], q.hi[1] + 1, q.hi[2]]));
  const away = ([p, r]) => Math.hypot(Math.max(p[0] - X, 0, X - r[0]), Math.max(p[1] - Y, 0, Y - r[1]), Math.max(p[2] - Z, 0, Z - r[2]));
  const openAt = (zone) => { if (!ZONES[zone].externo && rooms.some((b) => within(b, X, Y, Z))) return null; let best = null, d = ZONES[zone].externo ? Infinity : 0.03; for (const o of casa.abertos) { const e = away(o.box); if (e < d) { d = e; best = o; } } return best; };
  function directLight(i, out, wt) {
    const r1 = rnd(), r2 = rnd(), zone = zoneT[i], N = (n, min) => Math.max(min, n * q | 0); let acc = 0;
    const open = openAt(zone); if (open) { // do lado de fora ou no vão da janela: hemisfério inteiro
      const nS = N(direcional ? 120 : 72, 8); for (let k = 0; k < nS; k++) { cosDir(fr((k + 0.5) / nS + r1), fr(radical(k) + r2)); if ((open.eixo ? dZ : dX) * open.s > 0 && !trace(X, Y, Z, dX, dY, dZ, 1e4, true)) acc += sky(dY); }
      acc /= nS;
    } else for (const O of casa.skylights) {
      if (!O.zones.includes(zone)) continue; let a = 0;
      // colado no vão (cortina, peitoril), sortear pontos na janela faz o peso 1/d² explodir em manchas: os raios saem do ponto, e contam os que passam pelo vão
      const u = O.eixo ? X : Z, w0 = O.eixo ? Z : X;
      if (Math.hypot(w0 - O.c, Math.max(O.y[0] - Y, 0, Y - O.y[1]), Math.max(O.a[0] - u, 0, u - O.a[1])) < 0.6) {
        const nS = N(256, 16); for (let k = 0; k < nS; k++) {
          cosDir(fr((k + 0.5) / nS + r1), fr(radical(k) + r2)); const out = O.eixo ? dZ : dX, t = (O.c - w0) / out; if (out * O.s <= 0 || t <= 0) continue;
          const y = Y + dY * t, v = u + (O.eixo ? dX : dZ) * t; if (y < O.y[0] || y > O.y[1] || v < O.a[0] || v > O.a[1]) continue;
          if (!trace(X, Y, Z, dX, dY, dZ, 1e4, true)) a += sky(dY);
        }
        acc += a / nS; continue;
      }
      const nS = N(O.zones[0] === zone ? (direcional ? 112 : 72) : 36, 8), A = (O.y[1] - O.y[0]) * (O.a[1] - O.a[0]);
      for (let k = 0; k < nS; k++) {
        const y = O.y[0] + (O.y[1] - O.y[0]) * fr((k + 0.5) / nS + r1), t = O.a[0] + (O.a[1] - O.a[0]) * fr(radical(k) + r2);
        const x = (O.eixo ? t : O.c) - X, dy = y - Y, dz = (O.eixo ? O.c : t) - Z, out = (O.eixo ? dz : x) * O.s, d2 = x * x + dy * dy + dz * dz, d = Math.sqrt(d2), c = (x * nx + dy * ny + dz * nz) / d;
        if (c <= 0 || out <= 0) continue;
        const w = c * (out / d) / Math.max(d2, 0.01); if (!trace(X, Y, Z, x / d, dy / d, dz / d, 1e4, true)) a += w * sky(dy / d);
      }
      acc += a * A / nS / PI;
    }
    out[G.SKY] += acc * wt;
    for (const L of lights) {
      if (!((L.mask >> zone) & 1)) continue; const p = L.p, d = L.d, U = L.U, W = L.W, n = N(L.zones[0] === zone ? L.n : L.n * 0.6, 4); let a = 0;
      if (L.type === 'bulb') { // lâmpada esférica e, se houver, o tecido aceso da cúpula
        const dx = X - p[0], dy = Y - p[1], dz = Z - p[2], dist2 = dx*dx + dy*dy + dz*dz;
        const refinar = penumbra && L.shade && dist2 < 6.25;
        if (refinar && dist2 > L.r * L.r) {
          // Amostra a área aparente da lâmpada. Uma esfera amostrada pela
          // superfície concentra pontos na borda do disco visto pela parede.
          const dist = Math.sqrt(dist2), x = dx/dist, y = dy/dist, z = dz/dist;
          const inv = 1 / (1 + Math.abs(z)), sinal = z < 0 ? -1 : 1;
          const amostras = N(dist2 < 1 ? 160 : 80, 24);
          for (let k = 0; k < amostras; k++) {
            const r = L.r * Math.sqrt(fr((k+.5)/amostras + r1));
            const f = 2 * PI * fr(radical(k) + r2), u = r * Math.cos(f), v = r * Math.sin(f);
            // Base ortonormal perpendicular ao vetor do centro até o receptor.
            const proj = (x*u + y*v) * inv;
            a += vis(p[0]+u-x*proj, p[1]+v-y*proj, p[2]-sinal*(x*u+y*v), .003);
          }
          a /= amostras * PI;
        } else {
          for (let k = 0; k < n; k++) { const u = 2 * fr((k + 0.5) / n + r1) - 1, f = 2 * PI * fr(radical(k) + r2), s = Math.sqrt(1 - u * u) * L.r; a += vis(p[0] + s * Math.cos(f), p[1] + u * L.r, p[2] + s * Math.sin(f), 0.003); } a /= n * PI;
        }
        // A superfície luminosa da esfera soma sua área projetada à fonte pontual.
        a *= 1 + PI * L.r * L.r * L.emissao;
        const S = L.shade;
        if (S && dispersao) {
          // Integra o tronco de cone. O raio local pondera a área de cada faixa.
          // A normal inclinada cancela o fator de inclinação do elemento de área.
          const h = S.y1 - S.y0, inclinacao = (S.r0 - S.r1) / h, m = N(refinar ? (dist2 < 1 ? 144 : 72) : 36, 8);
          const tecido = .16 * L.emissao; // emissão do tecido na referência Cycles
          for (let k = 0; k < m; k++) {
            const t = fr((k + .5) / m + r1), f = 2 * PI * fr(radical(k) + r2);
            const r = S.r0 + (S.r1 - S.r0) * t, x = Math.cos(f), z = Math.sin(f), y = S.y0 + h * t;
            const frente = (X - p[0]) * x + (Z - p[2]) * z - r + (Y - y) * inclinacao;
            // Na face interna a luz só alcança o ambiente se sair por uma abertura.
            const fora = frente > 0, raio = r + (fora ? .004 : -.004);
            const v = vis(p[0] + raio * x, y, p[2] + raio * z, .003);
            const cos = (fora ? -1 : 1) * (dX * x + dZ * z + inclinacao * dY);
            const radiancia = tecido + S.k * (fora ? 1 : .35);
            a += v * Math.max(0, cos) * radiancia * 2 * r * h / m;
          }
        } else if (S) { let e = 0; const m = N(14, 4), rm = (S.r0 + S.r1) / 2, hS = S.y1 - S.y0;
          for (let k = 0; k < m; k++) { const t = fr((k + 0.5) / m + r1), f = 2 * PI * fr(radical(k) + r2), r = S.r0 + (S.r1 - S.r0) * t + 0.004, cx = Math.cos(f), cz = Math.sin(f); const c = vis(p[0] + r * cx, S.y0 + hS * t, p[2] + r * cz, 0.003); e += c * Math.max(0, -(dX * cx + dZ * cz)); }
          a += e / m * S.k * (2 * PI * rm * hS) / PI; }
      } else {
        if ((X - p[0]) * d[0] + (Y - p[1]) * d[1] + (Z - p[2]) * d[2] <= 0) continue; const disk = L.type === 'disk';
        for (let k = 0; k < n; k++) {
          const s = fr((k + 0.5) / n + r1), t = fr(radical(k) + r2); let g, h; if (disk) { const r = L.r * Math.sqrt(s); g = r * Math.cos(2 * PI * t); h = r * Math.sin(2 * PI * t); } else { g = L.w * (t - 0.5); h = L.h * (s - 0.5); }
          const c = vis(p[0] + U[0] * g + W[0] * h, p[1] + U[1] * g + W[1] * h, p[2] + U[2] * g + W[2] * h, 0.003); a += c * (L.tabela ? naTabela(L.tabela, -(dX * d[0] + dY * d[1] + dZ * d[2]) <= 0 ? 0 : -(dX * L.eixo[0] + dY * L.eixo[1] + dZ * L.eixo[2])) : Math.max(0, -(dX * d[0] + dY * d[1] + dZ * d[2])));
        }
        a *= disk ? L.r * L.r / n : L.w * L.h / n / PI; if (L.type === 'strip') a *= PI;
        if (disk) a *= 1 + L.emissao;
      }
      out[L.g] += a * L.k * wt;
    }
  }
  // pontos dentro das paredes (faces encostadas nelas) enxergariam o sol direto
  const air = Float64Array.from(casa.ar.flat(2)), solid = Float64Array.from(casa.solido.flat(2));
  const within = (b, x, y, z) => { for (let i = 0; i < b.length; i += 6) if (x >= b[i] && x <= b[i + 3] && y >= b[i + 1] && y <= b[i + 4] && z >= b[i + 2] && z <= b[i + 5]) return true; return false; };
  const outside = (x, y, z) => !within(air, x, y, z) && within(solid, x, y, z);
  function sunAt(sd, jit) {
    const c = nx * sd[0] + ny * sd[1] + nz * sd[2]; if (c <= 0) return 0;
    let s = 0; for (let k = 0; k < 4; k++) { const a = (rnd() - 0.5) * jit, b = (rnd() - 0.5) * jit; const x = X + tx * a + bx * b, y = Y + ty * a + by * b, z = Z + tz * a + bz * b; if (!outside(x, y, z) && !trace(x, y, z, sd[0], sd[1], sd[2], 1e4, true)) s++; } return c * s / 4 / PI;
  }
  const acc = new Float64Array(CH), out = new Float64Array(NUM_GROUPS);
  // Primeiro momento da radiância incidente, separado entre céu/sol e luz elétrica.
  function gather(n, r1, r2, from, wt, countOnly, momento = -1) {
    let back = 0;
    for (let k = 0; k < n; k++) {
      cosDir(fr((k + 0.5) / n + r1), fr(radical(k) + r2)); let ox = X, oy = Y, oz = Z;
      if (!trace(ox, oy, oz, dX, dY, dZ, 1e4, false)) continue;
      if (tmat[hI] === MIR && !hBack) { // reflete na normal do espelho
        const e = hI * 9, a = tri[e + 4] * tri[e + 8] - tri[e + 5] * tri[e + 7], b = tri[e + 5] * tri[e + 6] - tri[e + 3] * tri[e + 8], c = tri[e + 3] * tri[e + 7] - tri[e + 4] * tri[e + 6], l = Math.hypot(a, b, c), d = 2 * (dX * a + dY * b + dZ * c) / (l * l), g = -Math.sign(d) * 1e-3 / l;
        ox = X + dX * hT + a * g; oy = Y + dY * hT + b * g; oz = Z + dZ * hT + c * g; dX -= d * a; dY -= d * b; dZ -= d * c; if (!trace(ox, oy, oz, dX, dY, dZ, 1e4, false)) continue; }
      const m = tmat[hI]; if (hBack && !twoS[m]) { back++; continue; }
      if (countOnly) continue;
      let natural = 0, eletrica = 0;
      const w0 = 1 - hU - hV, o = hI * 6, u = tuv[o] * w0 + tuv[o + 2] * hU + tuv[o + 4] * hV, v = tuv[o + 1] * w0 + tuv[o + 3] * hU + tuv[o + 5] * hV;
      const t = (Math.floor(v + rnd()) * W + Math.floor(u + rnd())), a = t * CH, r = talb[hI * 3] * wt, g = talb[hI * 3 + 1] * wt, b = talb[hI * 3 + 2] * wt;
      for (let q3 = 0; q3 < CH; q3 += 3) { const j = SOL_DE[q3 / 3], e = direct[t * NUM_GROUPS + q3 / 3] + (j >= 0 ? sun[t * NS + j] : 0); if (momento >= 0) {
          const energia = wt * (e + from[a + q3 + 1]);
          if (q3 === 0 || j >= 0) natural += energia; else eletrica += energia;
        }
        acc[q3] += r * (e + from[a + q3]); acc[q3 + 1] += g * (e + from[a + q3 + 1]); acc[q3 + 2] += b * (e + from[a + q3 + 2]); }
      if (momento >= 0) {
        for (let c = 0; c <= 4; c += 4) {
          const w = c ? eletrica : natural, o = momento + c, M = tex.momentos;
          M[o] += w*dX; M[o+1] += w*dY; M[o+2] += w*dZ; M[o+3] += w;
        }
      }
    }
    return back / n;
  }
  parentPort.on('message', ({ job, from, to, n, final, flip, buf, step, minSize }) => {
    if (job === 'filter') { const B = tex[buf]; for (let p = from; p < to; p++) filterPatch(patches[p], B, tmp, B.length / (W * H), step, minSize); parentPort.postMessage(0); return; }
    const A = flip ? dst : src, B = flip ? src : dst;
    for (let i = from; i < to; i++) {
      const m = matT[i]; if (m === 255) continue; seed = Math.imul(i + 1, 0x9E3779B1) ^ (n * 7919);
      const T = thin[m], sides = T ? [[1, 0.72], [-1, 0.28]] : [[1, 1]];
      if (job === 'contatos') {
        // Integra visibilidade no hemisfério. A queda contínua evita anéis no piso.
        setT(i,1);
        let curta=0, ampla=0;
        const r1=rnd(), r2=rnd();
        for(let j=0;j<n;j++){
          cosDir(fr((j+.5)/n+r1), fr(radical(j)+r2));
          if(!trace(X,Y,Z,dX,dY,dZ,.48,false)) continue;
          const w=thin[tmat[hI]]?.32:1;
          curta+=w*Math.max(0,1-hT/.085)**2;
          ampla+=w*(1-hT/.48)**2;
        }
        tex.contato[2*i]=curta/n;
        tex.contato[2*i+1]=ampla/n;
        valid[i]=1;
        continue;
      }
      if (job === 'direct') {
        out.fill(0); sun.fill(0, i * NS, i * NS + NS); let bad = 0;
        for (const [s, w] of sides) { setT(i, s); bad = Math.max(bad, twoS[m] ? 0 : outside(X, Y, Z) ? 1 : gather(24, rnd(), rnd(), A, 0, true)); if (bad > 0.3) break; directLight(i, out, w); for (let j = 0; j < NS; j++) sun[i * NS + j] += w * sunAt(SOIS[j].dir, 0.012); }
        valid[i] = bad > 0.3 ? 0 : 1; for (let g = 0; g < NUM_GROUPS; g++) direct[i * NUM_GROUPS + g] = valid[i] ? out[g] : 0; if (!valid[i]) sun.fill(0, i * NS, i * NS + NS);
      } else {
        if (!valid[i]) continue; acc.fill(0);
        let amostras = n;
        if (final && direcional) {
          // O passe anterior indica regiões de alto contraste. Evita gastar o
          // mesmo número de raios nas paredes lisas e nas dobras e quinas.
          let contraste = 0;
          for (const j of [i-1,i+1,i-W,i+W]) {
            if (!valid[j] || matT[j] !== m) { contraste = 1; break; }
            for (let c = 1; c < CH; c += 3) {
              const a = A[i*CH+c], b = A[j*CH+c];
              contraste = Math.max(contraste, Math.abs(a-b)/(.006+a+b));
            }
          }
          amostras = Math.round(n * (.8 + .9*Math.min(1,contraste*3)));
        }
        for (const [s, w] of sides) {
          setT(i, s); const k = T ? amostras >> 1 : amostras;
          gather(k, rnd(), rnd(), A, w / k, false, final && direcional ? i*8 : -1);
        }
        for (let c = 0; c < CH; c++) B[i * CH + c] = acc[c];
      }
    }
    parentPort.postMessage(to - from);
  });
}

// ------------------------------------------------------------------ principal
function rgb9e5(r, g, b) {
  const m = Math.max(r, g, b); if (m < 1.5e-6) return 0;
  let e = Math.max(-16, Math.floor(Math.log2(m))) + 16, d = 2 ** (e - 24); if (Math.floor(m / d + 0.5) === 512) { d *= 2; e++; }
  const f = (x) => Math.min(511, Math.floor(Math.max(0, x) / d + 0.5)); return ((e << 27) | (f(b) << 18) | (f(g) << 9) | f(r)) >>> 0;
}
async function main() {
  const q = parseFloat(process.argv.slice(2).find((a) => /^[\d.]+$/.test(a)) ?? '1'), t0 = performance.now(), scene = buildScene(casa), W = scene.atlasW, H = scene.atlasH, N = W * H;
  const bvh = buildBVH(scene);
  const tex = { contato: contatos ? shared(Float32Array, N*2) : null, momentos: direcional ? shared(Float32Array, N * 8) : null, pos: shared(Float32Array, N * 3), nrm: shared(Float32Array, N * 3), matT: shared(Uint8Array, N).fill(255), zoneT: shared(Uint8Array, N), tmp: shared(Float32Array, N * CH), valid: shared(Uint8Array, N), direct: shared(Float32Array, N * NUM_GROUPS), sun: shared(Float32Array, N * NS), src: shared(Float32Array, N * CH), dst: shared(Float32Array, N * CH) };
  let count = 0;
  for (const p of scene.patches) {
    if (MATS[p.mat].noBlock) continue; if (p.tri) { count += pintarMalha(p, tex, W); continue; } const w = p.nu + 1;
    const locate = (arr, n, x) => { let i = 0; while (i < n - 1 && arr[i + 1] < x) i++; return [i, (x - arr[i]) / Math.max(1e-9, arr[i + 1] - arr[i])]; };
    const du = Math.min(0.2, 0.003 / p.lu), dv = Math.min(0.2, 0.003 / p.lv);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const s = Math.min(1 - du, Math.max(du, x / (p.w - 1))), t = Math.min(1 - dv, Math.max(dv, y / (p.h - 1)));
      const [i, a] = locate(p.su, p.nu, s), [j, b] = locate(p.sv, p.nv, t), k = (p.y + y) * W + p.x + x, v = j * w + i;
      const mix = (A, c) => (A[v * 3 + c] * (1 - a) + A[(v + 1) * 3 + c] * a) * (1 - b) + (A[(v + w) * 3 + c] * (1 - a) + A[(v + w + 1) * 3 + c] * a) * b;
      const n = [mix(p.N, 0), mix(p.N, 1), mix(p.N, 2)], l = Math.hypot(...n) || 1;
      for (let c = 0; c < 3; c++) { tex.pos[k * 3 + c] = mix(p.P, c); tex.nrm[k * 3 + c] = n[c] / l; } tex.matT[k] = p.mat; tex.zoneT[k] = p.zone; count++;
    }
  }
  console.log(`${scene.numTris} triângulos, atlas ${W}x${H}, ${count} texels, BVH em ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  const workers = Array.from({ length: NUCLEOS }, () => new Worker(new URL(import.meta.url), { workerData: { penumbra, dispersao, direcional, planta: casa.planta, bvh, tex, W, H, q, patches: scene.patches.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, two: !!MATS[p.mat].two })) } }));
  const run = (msg, label, total = N, chunk = 4096) => new Promise((res) => {
    let next = 0, busy = 0; const t = performance.now();
    const feed = (w) => { if (next < total) { busy++; w.postMessage({ ...msg, from: next, to: Math.min(total, next + chunk) }); next += chunk; } else if (!busy) { workers.forEach((x) => x.removeAllListeners('message')); console.log(`${label}: ${((performance.now() - t) / 1000).toFixed(1)}s`); res(); } };
    for (const w of workers) { w.on('message', () => { busy--; feed(w); }); feed(w); }
  });
  // preenche texels dentro de objetos com a média dos vizinhos válidos
  const inval = []; let emprestados = [];
  const dilate = (bufs) => {
    const ok = Uint8Array.from(tex.valid); for (const [k, o] of emprestados) { for (const [B, c] of bufs) for (let i = 0; i < c; i++) B[k * c + i] = B[o * c + i]; ok[k] = 1; }
    for (const p of inval) {
      for (let it = 0; it < 64; it++) {
        const fill = [];
        for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
          const k = y * W + x; if (ok[k]) continue; const nb = [];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= p.x && x + dx < p.x + p.w && y + dy >= p.y && y + dy < p.y + p.h && ok[k + dy * W + dx]) nb.push(k + dy * W + dx);
          if (nb.length) fill.push([k, nb]);
        }
        if (!fill.length) break;
        for (const [k, nb] of fill) for (const [B, c] of bufs) for (let i = 0; i < c; i++) { let s = 0; for (const n of nb) s += B[n * c + i]; B[k * c + i] = s / nb.length; }
        for (const [k] of fill) ok[k] = 1;
      }
    }
  };
  const filter = async (buf, steps, minSize = 3) => { for (const step of steps) { tex.tmp.set(tex[buf]); await run({ job: 'filter', buf, step, minSize }, `filtro ${buf} ${step}`, scene.patches.length, 24); } };
  if(contatos){
    await run({job:'contatos',n:96},'contatos');
    await filter('contato',[1]);
    workers.forEach(w=>w.terminate());
    mkdirSync(new URL('./luz/',import.meta.url),{recursive:true});
    writeFileSync(mestre(ID,'contatos'),new Uint8Array(tex.contato.buffer));
    return;
  }
  await run({ job: 'direct', n: 0 }, 'luz direta');
  let bad = 0;
  for (const p of scene.patches) { if (MATS[p.mat].noBlock) continue; let any = false; for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) if (!tex.valid[y * W + x]) { any = true; bad++; } if (any) inval.push(p); }
  console.log(`${bad} texels escondidos`); emprestados = emprestar(scene.patches, tex, W);
  dilate([[tex.direct, NUM_GROUPS], [tex.sun, NS]]);
  // --propagacao soma caminhos difusos mais longos antes do passe de alta precisão.
  const propagacao = dispersao || process.argv.includes('--propagacao');
  const passes = q < 0.5 ? [12, 20, Math.round(400 * q)] : [32, 48, 64, ...(propagacao ? [64, 80, 96] : []), Math.round(384 * q)]; let flip = false;
  for (const [i, n] of passes.entries()) { await run({ job: 'gather', n, flip, final: i === passes.length - 1 }, `rebatida ${i + 1} (${n} raios)`); flip = !flip; dilate([[flip ? tex.dst : tex.src, CH]]); }
  const name = flip ? 'dst' : 'src', ind = tex[name];
  if (direcional) {
    await filter('momentos', [1,2]);
    dilate([[tex.momentos, 8]]);
    mkdirSync(new URL('./luz/',import.meta.url), { recursive:true });
    writeFileSync(mestre(ID, 'direcoes'), new Uint8Array(tex.momentos.buffer));
  }
  await filter(name, [1, 2]); await filter(name, [4], 90); await filter('direct', q < 0.5 ? [1, 2] : [1]); workers.forEach((w) => w.terminate()); dilate([[ind, CH], [tex.direct, NUM_GROUPS]]);
  // grava por zona só as luzes que importam ali (ZONES[z].slots); cada camada vira diferenças entre vizinhos, separadas em 4 planos de bytes (comprime ~40% melhor)
  const data = new Uint8Array(16 + N * 4 * NUM_SLOTS); new Uint32Array(data.buffer, 0, 4).set([W, H, NUM_SLOTS, scene.hash]);
  const q8 = (x) => { const m = (s) => Math.min(511, (((x >>> s) & 511) + 1) & ~1) << s; return ((x & 0xf8000000) | m(18) | m(9) | m(0)) >>> 0; };
  for (let s = 0; s < NUM_SLOTS; s++) {
    const o = 16 + s * N * 4; let prev = 0;
    for (let k = 0; k < N; k++) {
      let v = 0; if (tex.matT[k] !== 255) { const g = ZONES[tex.zoneT[k]].slots[s]; if (g >= 0) { const d = tex.direct[k * NUM_GROUPS + g], c = k * CH + g * 3; v = q8(rgb9e5(d + ind[c], d + ind[c + 1], d + ind[c + 2])); } }
      const r = (v - prev) | 0, z = (r << 1) ^ (r >> 31); prev = v; for (let b = 0; b < 4; b++) data[o + b * N + k] = z >>> (8 * b);
    }
  }
  const gz = gzipSync(data, { level: q < 0.5 ? 1 : 6 }); mkdirSync(new URL('./luz/', import.meta.url), { recursive: true }); writeFileSync(mestre(ID, 'bin'), gz);
  writeFileSync(mestre(ID, 'json'), JSON.stringify({ planta: ID, assinatura: assinatura(casa.planta), cena: scene.hash, largura: W, altura: H, camadas: NUM_SLOTS, qualidade: q, rebatimentos: passes.length, comodos: ZONES.map((r) => ({ id: r.id, luzes: r.slots.map((g) => ['ceu', 'sol'][g] ?? (g < 0 ? null : SOIS.find((s) => s.grupo === g)?.nome) ?? casa.circuitos.find((k) => k.grupo === g)?.id ?? null) })) }, null, 1));
  // médias por grupo e zona, úteis para calibrar exposição
  for (const [z, zone] of ZONES.entries()) console.log(zone.name, [...Object.entries(G), ...SOIS.slice(1).map((s) => [s.nome, s.grupo]), ...casa.circuitos.map((k) => [k.id, k.grupo])].map(([n, g]) => { let s = 0, c = 0; for (let k = 0; k < N; k += 7) if (tex.matT[k] !== 255 && tex.zoneT[k] === z) { s += tex.direct[k * NUM_GROUPS + g] + ind[k * CH + g * 3 + 1]; c++; } return `${n} ${(s / c).toExponential(1)}`; }).join(' '));
  console.log(`tools/luz/${ID}.bin: ${(gz.length / 1e6).toFixed(1)} MB, total ${((performance.now() - t0) / 1000).toFixed(0)}s`);
  await split(ID);
}
if (isMainThread) await main(); else workerMain();
