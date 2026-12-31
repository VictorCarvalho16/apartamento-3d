// Divide a luz calculada pelo bake em arquivos pequenos: um por cômodo e por nível, mais um índice.
// Uso: node tools/luz.mjs [planta]   (o "npm run bake" já chama este passo no fim; não recalcula a luz)
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import os from 'node:os';
import { buildScene } from '../src/scene.js';
import './modelos.mjs';
import { montarCasa } from '../src/planta.js';
import { M } from '../src/materials.js';
import { SCALES, shrink, packCodes, unpackCodes, encodeLayer, zoneRects } from '../src/luz.js';

// metade dos núcleos por padrão, para o computador continuar utilizável
export const NUCLEOS = Math.max(1, Number(process.env.NUCLEOS) || os.availableParallelism() >> 1);
// cada planta tem seu mestre em tools/luz (a luz em .bin e a descrição em .json) e sua pasta em assets/luz
export const mestre = (id, ext) => new URL(`./luz/${id}.${ext}`, import.meta.url);
export const abrirPlanta = (id) => montarCasa(JSON.parse(readFileSync(new URL(`../plantas/${id}.json`, import.meta.url))));
const saida = (id) => new URL(`../assets/luz/${id}/`, import.meta.url);
// err: erro relativo aceito em qualquer bloco de 8 x 8 pontos; cap: menor redução de cada eixo (código de SCALES); width: largura do atlas
const LEVELS = { alta: { err: 0.04, cap: 0, width: 2048 }, media: { err: 0.16, cap: 1, width: 2048 }, leve: { err: 0.18, cap: 2, width: 1024 } };
const lum = (v, c) => ((v >>> c) & 511) * 2 ** ((v >>> 27) - 24);
const pack = (r, g, b) => { // RGB9_E5 com 8 bits por cor, como no mestre
  const m = Math.max(r, g, b); if (m < 1.5e-6) return 0; let e = Math.max(0, Math.floor(Math.log2(m)) + 16), d = 2 ** (e - 23); if (Math.round(m / d) > 255) { d *= 2; e++; }
  const f = (x) => Math.min(255, Math.round(Math.max(0, x) / d)); return ((e << 27) | (f(b) << 19) | (f(g) << 10) | (f(r) << 1)) >>> 0;
};

// Paredes e tetos são lisos e grandes: ali o ruído do cálculo aparece como mancha. A média com os vizinhos só junta pontos de luz parecida, então
// sombras e contornos ficam. O mestre não muda; a limpeza é refeita a cada empacotamento
const LISOS = new Set([M.wall, M.ceil]), PASSOS = [4, 8, 16], K = [0.375, 0.25, 0.0625], TOLERA = 0.22;
const pack9 = (r, g, b) => { const m = Math.max(r, g, b); if (m < 1.5e-6) return 0; let e = Math.max(0, Math.floor(Math.log2(m)) + 16), d = 2 ** (e - 24); if (Math.round(m / d) > 511) { d *= 2; e++; } const f = (x) => Math.min(511, Math.round(x / d)); return ((e << 27) | (f(b) << 18) | (f(g) << 9) | f(r)) >>> 0; };
function limpar(px, patches, W, N, layers, floors) {
  // junta os pedaços da mesma parede (a porta divide a parede em três): sem isso, a emenda entre eles aparece
  const grupos = new Map(); for (const p of patches) {
    if (!LISOS.has(p.mat) || Math.min(p.w, p.h) < 8) continue; const q = p.nu + 1, P = (i) => [0, 1, 2].map((c) => p.P[i * 3 + c]), O = P(0), U = P(p.nu).map((v, c) => v - O[c]), V = P(p.nv * q).map((v, c) => v - O[c]);
    if (P(p.nv * q + p.nu).some((v, c) => Math.abs(v - O[c] - U[c] - V[c]) > 1e-3)) continue; // só retângulos planos
    const n = [0, 1, 2].map((c) => p.N[c]), chave = [p.zone, p.mat, ...n.map((v) => v.toFixed(2)), (n[0] * O[0] + n[1] * O[1] + n[2] * O[2]).toFixed(2)].join(); if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push({ ...p, O, U, V, uu: U.reduce((a, v) => a + v * v, 0), vv: V.reduce((a, v) => a + v * v, 0) });
  }
  const vizinho = (g, p, x, y) => { // ponto fora de p: procura no pedaço ao lado
    const s = x / (p.w - 1), t = y / (p.h - 1), D = [0, 1, 2].map((c) => p.O[c] + p.U[c] * s + p.V[c] * t);
    for (const [i, q] of g.entries()) { if (q.x === p.x && q.y === p.y) continue; let a = 0, b = 0; for (let c = 0; c < 3; c++) { a += (D[c] - q.O[c]) * q.U[c]; b += (D[c] - q.O[c]) * q.V[c]; } a /= q.uu; b /= q.vv; if (a >= -1e-6 && a <= 1 + 1e-6 && b >= -1e-6 && b <= 1 + 1e-6) return [i, (Math.round(b * (q.h - 1)) * q.w + Math.round(a * (q.w - 1))) * 3]; } return null;
  };
  for (const g of grupos.values()) {
    const fora = PASSOS.map((st) => g.map((p) => { const m = new Map(); if (g.length > 1) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { if (x >= 2 * st && y >= 2 * st && x < p.w - 2 * st && y < p.h - 2 * st) continue; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const X = x + j * st, Y = y + i * st; if (X >= 0 && X < p.w && Y >= 0 && Y < p.h) continue; const k = (Y + 64) * 4096 + X + 64; if (!m.has(k)) m.set(k, vizinho(g, p, X, Y)); } } return m; }));
    for (let s = 0; s < layers; s++) {
      let A = g.map((p) => { const a = new Float32Array(p.w * p.h * 3); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) for (let c = 0; c < 3; c++) a[(y * p.w + x) * 3 + c] = lum(px[s * N + (p.y + y) * W + p.x + x], 9 * c); return a; });
      const fl = floors[g[0].zone][s];
      for (const [z, st] of PASSOS.entries()) A = g.map((p, o) => {
        const { w, h } = p, a = A[o], b = new Float32Array(a.length);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const k = (y * w + x) * 3, v = a[k + 1], t = 1 / (TOLERA * (v + fl) + 1e-9); let R = 0, G = 0, B = 0, ws = 0;
          for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const X = x + j * st, Y = y + i * st; let f = a, q; if (X >= 0 && X < w && Y >= 0 && Y < h) q = (Y * w + X) * 3; else { const r = fora[z][o].get((Y + 64) * 4096 + X + 64); if (!r) continue; f = A[r[0]]; q = r[1]; }
            const e = (f[q + 1] - v) * t, m = K[Math.abs(i)] * K[Math.abs(j)] * Math.exp(-e * e); R += m * f[q]; G += m * f[q + 1]; B += m * f[q + 2]; ws += m;
          }
          b[k] = R / ws; b[k + 1] = G / ws; b[k + 2] = B / ws;
        }
        return b;
      });
      for (const [o, p] of g.entries()) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const k = (y * p.w + x) * 3, i = s * N + (p.y + y) * W + p.x + x; if (px[i]) px[i] = pack9(A[o][k], A[o][k + 1], A[o][k + 2]); }
    }
  }
}

// ---------- mínimos quadrados: os m pontos que melhor reproduzem os n originais com interpolação linear
const cache = new Map();
function basis(n, m) {
  const key = n * 4096 + m; let r = cache.get(key); if (r) return r;
  const I = new Int32Array(n), F = new Float64Array(n), D = new Float64Array(m), O = new Float64Array(m);
  for (let i = 0; i < n; i++) { const t = i * (m - 1) / (n - 1), j = Math.min(m - 2, Math.floor(t)), f = t - j; I[i] = j; F[i] = f; D[j] += (1 - f) ** 2; D[j + 1] += f * f; O[j] += f * (1 - f); }
  cache.set(key, r = { I, F, D, O }); return r;
}
function resize(a, w, h, m, horiz) { // encolhe um eixo para m pontos
  const n = horiz ? w : h, lines = horiz ? h : w, { I, F, D, O } = basis(n, m), out = new Float32Array(lines * m), b = new Float64Array(m), cp = new Float64Array(m), st = horiz ? 1 : w, ln = horiz ? w : 1, so = horiz ? 1 : w, lo = horiz ? m : 1;
  for (let l = 0; l < lines; l++) {
    b.fill(0); for (let i = 0, k = l * ln; i < n; i++, k += st) { b[I[i]] += (1 - F[i]) * a[k]; b[I[i] + 1] += F[i] * a[k]; }
    cp[0] = O[0] / D[0]; b[0] /= D[0]; for (let j = 1; j < m; j++) { const d = D[j] - O[j - 1] * cp[j - 1]; cp[j] = O[j] / d; b[j] = (b[j] - O[j - 1] * b[j - 1]) / d; }
    for (let j = m - 2; j >= 0; j--) b[j] -= cp[j] * b[j + 1]; for (let j = 0; j < m; j++) out[l * lo + j * so] = Math.max(0, b[j]);
  }
  return out;
}
function expand(b, w, h, n, horiz) { // volta para n pontos (w e h são as medidas atuais)
  const m = horiz ? w : h, lines = horiz ? h : w, { I, F } = basis(n, m), out = new Float32Array(lines * n), sb = horiz ? 1 : w, lb = horiz ? w : 1, so = horiz ? 1 : w, lo = horiz ? n : 1;
  for (let l = 0; l < lines; l++) for (let i = 0; i < n; i++) { const k = l * lb + I[i] * sb; out[l * lo + i * so] = b[k] * (1 - F[i]) + b[k + sb] * F[i]; }
  return out;
}
function worst(a, b, w, h, floor) { // maior erro relativo entre os blocos: um borrão local não se dilui na média
  let mx = 0; for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { let e = 0, c = 0; for (let v = y; v < Math.min(h, y + 8); v++) for (let u = x; u < Math.min(w, x + 8); u++) { const k = v * w + u, d = (a[k] - b[k]) / (a[k] + floor); e += d * d; c++; } mx = Math.max(mx, e / c); }
  return Math.sqrt(mx);
}

// ---------- trabalhadores: 1) erro de cada redução por retângulo; 2) reamostra, codifica e comprime
function choose({ px, scene, part, parts, floors }) {
  const { patches, W, N, layers } = scene, out = [];
  for (let i = part; i < patches.length; i += parts) {
    const p = patches[i], eu = SCALES.map(() => 0), ev = SCALES.map(() => 0);
    if (p.w > 2 || p.h > 2) for (let s = 0; s < layers; s++) {
      const a = new Float32Array(p.w * p.h); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) a[y * p.w + x] = lum(px[s * N + (p.y + y) * W + p.x + x], 9);
      for (let c = 1; c < SCALES.length; c++) {
        const w = shrink(p.w, c), h = shrink(p.h, c), fl = floors[p.zone][s];
        if (w < p.w) eu[c] = Math.max(eu[c], worst(a, expand(resize(a, p.w, p.h, w, true), w, p.h, p.w, true), p.w, p.h, fl)); if (h < p.h) ev[c] = Math.max(ev[c], worst(a, expand(resize(a, p.w, p.h, h, false), p.w, h, p.h, false), p.w, p.h, fl));
      }
    }
    for (const [name, L] of Object.entries(LEVELS)) {
      let best = null, size = Infinity;
      for (let u = L.cap; u < SCALES.length; u++) for (let v = L.cap; v < SCALES.length; v++) { const n = shrink(p.w, u) * shrink(p.h, v); if (n < size && ((u === L.cap && v === L.cap) || Math.hypot(eu[u], ev[v]) <= L.err)) { size = n; best = [u, v]; } }
      out.push([name, i, best]);
    }
  }
  return out;
}
function write({ px, scene, level, zone, codes, planta }) {
  const casa = montarCasa(planta), OUT = saida(casa.id), { patches, W, N, layers } = scene, small = buildScene(casa, { width: LEVELS[level].width, codes: unpackCodes(codes) }), rects = zoneRects(small, zone), y0 = zone ? small.bands[zone - 1] : 0, H = small.bands[zone] - y0, w1 = small.atlasW, parts = [], avg = [];
  for (let s = 0; s < layers; s++) {
    const tex = new Uint32Array(w1 * H), sum = [0, 0, 0]; let count = 0;
    patches.forEach((p, i) => {
      if (p.zone !== zone) return; const q = small.patches[i], ch = [0, 9, 18].map((c) => {
        let a = new Float32Array(p.w * p.h); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) a[y * p.w + x] = lum(px[s * N + (p.y + y) * W + p.x + x], c);
        if (q.w < p.w) a = resize(a, p.w, p.h, q.w, true); if (q.h < p.h) a = resize(a, q.w, p.h, q.h, false); return a; });
      for (let k = 0; k < q.w * q.h; k++) tex[(q.y - y0 + Math.floor(k / q.w)) * w1 + q.x + k % q.w] = pack(ch[0][k], ch[1][k], ch[2][k]);
      const step = p.lu * p.lv / (q.w * q.h); for (let k = 0; k < q.w * q.h; k++) if (ch[1][k] > 0) { count += step; for (let c = 0; c < 3; c++) sum[c] += ch[c][k] * step; }
    });
    avg.push(...sum.map((x) => +(x / Math.max(count, 1e-9)).toPrecision(3))); parts.push(encodeLayer(tex, rects, w1));
  }
  const gz = gzipSync(Buffer.concat(parts), { level: 9 }), name = `${casa.zones[zone].id}-${level}.${createHash('sha256').update(gz).digest('hex').slice(0, 10)}.bin`;
  writeFileSync(new URL(name, OUT), gz); return { level, zone, name, bytes: gz.length, avg, hash: small.hash };
}
const pool = (jobs, common) => new Promise((res, rej) => { // no máximo 8 processos: cada um monta a própria cena
  const out = []; let next = 0, live = 0; const launch = () => { if (next >= jobs.length) { if (!live) res(out); return; } live++; const w = new Worker(new URL(import.meta.url), { workerData: { ...common, ...jobs[next++] } }); w.on('message', (m) => out.push(m)).on('error', rej).on('exit', () => { live--; launch(); }); };
  for (let i = 0, n = Math.min(jobs.length, 8, NUCLEOS); i < n; i++) launch();
});

export async function split(id) {
  const t0 = performance.now(), casa = abrirPlanta(id), { planta, zones: ZONES, layers: NUM_SLOTS } = casa, OUT = saida(id), full = buildScene(casa), W = full.atlasW, N = W * full.atlasH;
  if (!existsSync(mestre(id, 'json'))) throw new Error(`A luz da planta "${id}" ainda não foi calculada. Rode "npm run bake ${id}".`);
  const head = JSON.parse(readFileSync(mestre(id, 'json'))); if (head.cena !== full.hash || head.camadas !== NUM_SLOTS) throw new Error(`A planta "${id}" mudou depois do último cálculo da luz. Rode "npm run bake ${id}".`);
  const raw = gunzipSync(readFileSync(mestre(id, 'bin')));
  const px = new Uint32Array(new SharedArrayBuffer(N * 4 * NUM_SLOTS)), body = raw.subarray(16);
  for (let s = 0; s < NUM_SLOTS; s++) { const b = body.subarray(s * N * 4, (s + 1) * N * 4); let v = 0; for (let k = 0; k < N; k++) { const z = b[k] | (b[k + N] << 8) | (b[k + 2 * N] << 16) | (b[k + 3 * N] << 24); v = (v + ((z >>> 1) ^ -(z & 1))) | 0; px[s * N + k] = v; } }
  const floors = ZONES.map((_, z) => Array.from({ length: NUM_SLOTS }, (_, s) => { let a = 0, c = 0; for (let k = (z ? full.bands[z - 1] : 0) * W; k < full.bands[z] * W; k += 13) { const v = px[s * N + k]; if (v) { a += lum(v, 9); c++; } } return 0.15 * a / Math.max(1, c); }));
  limpar(px, full.patches, W, N, NUM_SLOTS, floors);
  const scene = { W, N, layers: NUM_SLOTS, patches: full.patches.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, zone: p.zone, lu: p.lu, lv: p.lv })) }, codes = Object.fromEntries(Object.keys(LEVELS).map((k) => [k, []]));
  for (const list of await pool(Array.from({ length: 8 }, (_, part) => ({ job: 'choose', part, parts: 8 })), { px, scene, floors })) for (const [name, i, c] of list) codes[name][i] = c;
  mkdirSync(OUT, { recursive: true }); const old = existsSync(OUT) ? readdirSync(OUT) : [], names = Object.keys(LEVELS);
  const done = await pool(names.flatMap((level) => ZONES.map((_, zone) => ({ job: 'write', level, zone, codes: packCodes(codes[level]) }))), { px, scene, planta });
  const index = { assinatura: head.assinatura, cena: full.hash, niveis: {} };
  for (const level of names) { const list = done.filter((d) => d.level === level).sort((a, b) => a.zone - b.zone); index.niveis[level] = { largura: LEVELS[level].width, hash: list[0].hash, medidas: packCodes(codes[level]), comodos: list.map((d) => ({ arquivo: d.name, bytes: d.bytes, media: d.avg })) }; console.log(level.padEnd(6), list.map((d) => `${ZONES[d.zone].name} ${(d.bytes / 1e6).toFixed(2)}`).join(' | '), `| total ${(list.reduce((a, d) => a + d.bytes, 0) / 1e6).toFixed(2)} MB`); }
  // Reempacotar o mesmo mestre mantém o atlas direcional. Um cálculo novo
  // invalida o atlas se mudar a malha ou qualquer camada de luz da Alta.
  if (old.includes('indice.json')) {
    const anterior = JSON.parse(readFileSync(new URL('indice.json', OUT))).niveis?.alta;
    const atual = index.niveis.alta;
    if (anterior?.direcoes && old.includes(anterior.direcoes.arquivo) &&
        anterior.hash === atual.hash && anterior.medidas === atual.medidas &&
        anterior.comodos.length === atual.comodos.length &&
        anterior.comodos.every((c,i) => c.arquivo === atual.comodos[i].arquivo)) {
      atual.direcoes = anterior.direcoes;
    }
  }
  writeFileSync(new URL('indice.json', OUT), JSON.stringify(index));
  const keep = new Set(done.map((d) => d.name)); if (index.niveis.alta.direcoes) keep.add(index.niveis.alta.direcoes.arquivo); for (const f of old) if (/^[a-z0-9-]+\.[0-9a-f]{10}\.bin$/.test(f) && !keep.has(f)) unlinkSync(new URL(f, OUT)); // versões antigas geradas por este passo
  console.log(`assets/luz/${id}/ pronto em ${((performance.now() - t0) / 1000).toFixed(0)}s`);
}
if (!isMainThread && workerData?.job) parentPort.postMessage((workerData.job === 'choose' ? choose : write)(workerData));
else if (isMainThread && process.argv[1]?.endsWith('luz.mjs')) await split(process.argv[2] ?? 'apartamento');
