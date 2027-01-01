// Construtor de malhas. Toda superfície é um "patch": uma grade paramétrica (u,v)
// que ganha um retângulo próprio no atlas de lightmap. O mesmo código roda no
// navegador (desenho) e no Node (pré-cálculo da luz), então os dois sempre concordam.

import { shrink } from './luz.js';
import { MATS, LAYER, SP } from './materials.js';

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

// ---------- ruído determinístico ----------
export function hash(n) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13;
  n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
const hash2 = (x, y, s) => hash(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(s, 83492791));
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (ix, iy) => { const a = hash2(ix, iy, seed) * Math.PI * 2; return Math.cos(a) * (x - ix) + Math.sin(a) * (y - iy); };
  const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
  return 1.5 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
}
export function fbm(x, y, oct = 4, seed = 0) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y, seed + i); x *= 2.03; y *= 2.03; a *= 0.5; }
  return s;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------- transformações (funções ponto -> ponto) ----------
// .n leva a normal junto; funções sem .n (que curvam a peça) têm a normal calculada por diferenças em emit()
const rigid = (f, n = f) => { f.n = n; return f; };
export const T = {
  move: (x, y, z) => rigid((p) => [p[0] + x, p[1] + y, p[2] + z], (n) => n),
  rotX: (a) => { const c = Math.cos(a), s = Math.sin(a); return rigid((p) => [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]); },
  rotY: (a) => { const c = Math.cos(a), s = Math.sin(a); return rigid((p) => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]); },
  rotZ: (a) => { const c = Math.cos(a), s = Math.sin(a); return rigid((p) => [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]); },
  scale: (k) => rigid((p) => [p[0] * k, p[1] * k, p[2] * k], (n) => n),
  flip: (axis) => rigid((p) => { const q = p.slice(); q[axis] = -q[axis]; return q; }), // espelha: troca esquerda e direita
};

const cumulative = (n, dist) => {
  const s = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) s[i] = s[i - 1] + dist(i - 1, i);
  const L = s[n] || 1e-6;
  for (let i = 0; i <= n; i++) s[i] = s[n] ? s[i] / L : i / n;
  s[n] = 1;
  return [s, L];
};

// madeira: o veio (u da textura) segue o comprimento da peça, como sai da serra
export const temVeio = (mat) => MATS[mat]?.layer === LAYER.GRAIN;

export const corByte = (v) => Math.round(Math.sqrt(Math.min(1, v)) * 255); // como a cor vai no vértice

function medidas(P, nu, nv, dens) {
  const d = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  const w = nu + 1, midV = nv >> 1, midU = nu >> 1;
  // usa a linha/coluna mais longa entre 3 amostras para lidar com polos
  let su, lu = -1, sv, lv = -1;
  for (const j of [0, midV, nv]) { const [s, l] = cumulative(nu, (a, b) => d(j * w + a, j * w + b)); if (l > lu) { su = s; lu = l; } }
  for (const i of [0, midU, nu]) { const [s, l] = cumulative(nv, (a, b) => d(a * w + i, b * w + i)); if (l > lv) { sv = s; lv = l; } }
  const q = (l) => Math.max(2, Math.ceil(Math.round(l * dens * 100) / 100) + 1);
  return { su, sv, lu, lv, w: q(lu), h: q(lv) };
}

export class Builder {
  constructor(density = 80) { this.patches = []; this.stack = []; this.density = density; this.seed = 1; this.zone = 0; this.group = 0; this.part = -1; this.camadas = []; }
  rnd() { return hash(this.seed++); }
  marca(k = 0) { return hash(Math.imul(this.seed, 7919) ^ Math.imul(this.patches.length, 104729) ^ k); } // sorteio de textura: não mexe na sequência de rnd()
  with(fns, body) { const k = Array.isArray(fns) ? fns : [fns]; this.stack.push(...k); body(); this.stack.length -= k.length; }

  // Relevos menores que a malha de iluminação compartilham a amostra do apoio.
  // O construtor separado também isola a sequência de sorteios das peças.
  detalhe(montar, apoio = this.patches.at(-1)) {
    const d = Object.assign(new Builder(this.density), { stack: this.stack.slice(), part: this.part, zone: this.zone, group: this.group, seed: this.seed });
    montar(d);
    (apoio.detalhes ??= []).push(...d.patches);
  }

  // P/N/UV: grade (nu+1)x(nv+1) em emit. fns da pilha: a última empilhada é aplicada primeiro.
  _mover(P, N) { // leva pontos e normais para onde a pilha manda
    const st = this.stack, n = P.length / 3;
    if (st.length) {
      const f = (p) => { for (let i = st.length - 1; i >= 0; i--) p = st[i](p); return p; };
      const e = 1e-4, solid = st.every((t) => t.n);
      if (solid) for (let i = 0; i < n * 3; i += 3) {
        let q = [P[i], P[i + 1], P[i + 2]], m = [N[i], N[i + 1], N[i + 2]];
        for (let k = st.length - 1; k >= 0; k--) { q = st[k](q); m = st[k].n(m); }
        P.set(q, i); N.set(m, i);
      } else for (let i = 0; i < n; i++) {
        const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = f(p);
        const c = [0, 1, 2].map((k) => { const a = p.slice(), b = p.slice(); a[k] += e; b[k] -= e; return V.sub(f(a), f(b)); });
        const nn = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
        const x = V.cross(c[1], c[2]), hand = V.dot(c[0], x) < 0 ? -1 : 1; // peça espelhada: a normal não pode virar para dentro
        const m = V.mul(V.norm(V.add(V.add(V.mul(x, nn[0]), V.mul(V.cross(c[2], c[0]), nn[1])), V.mul(V.cross(c[0], c[1]), nn[2]))), hand);
        P.set(q, i * 3); N.set(m, i * 3);
      }
    }
  }

  // Malha importada (ver modelos.js): triângulos soltos em vez de grade. ST é o lugar de cada ponto no retângulo de luz; lu e lv, o tamanho dele em metros.
  // camada: conjunto de texturas, no lugar do circuito · marca: código do conteúdo, para a luz calculada perceber que o modelo mudou
  mesh({ P, N, UV, ST, I, lu, lv }, mat, tint, camada, marca, dens = this.density) {
    const p = Float32Array.from(P), n = Float32Array.from(N); this._mover(p, n); const k = p.length > 5 ? V.len(V.sub([p[3], p[4], p[5]], [p[0], p[1], p[2]])) / (Math.hypot(P[3] - P[0], P[4] - P[1], P[5] - P[2]) || 1) : 1; // k: escala da peça na planta
    const q = (l) => Math.max(2, Math.ceil(Math.round(l * k * dens * 100) / 100) + 1);
    this.patches.push({ P: p, N: n, UV, st: ST, tri: I, marca, w: q(lu), h: q(lv), lu: lu * k, lv: lv * k, mat, tint, zone: this.zone, group: camada, part: this.part });
  }

  emit(nu, nv, P, N, UV, mat, tint, dens = this.density) {
    this._mover(P, N);
    const { su, sv, lu, lv, w, h } = medidas(P, nu, nv, dens);
    this.patches.push({ nu, nv, P, N, UV, su, sv, w, h, lu, lv, mat, tint, zone: this.zone, group: this.group, part: this.part });
  }

  quad(o, eu, ev, mat, tint, { nu = 1, nv = 1, uv01 = false, uv0 = [0, 0], dens } = {}) {
    const n = V.norm(V.cross(eu, ev)), c = (nu + 1) * (nv + 1), lu = V.len(eu), lv = V.len(ev);
    const P = new Float32Array(c * 3), N = new Float32Array(c * 3), UV = new Float32Array(c * 2);
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const s = i / nu, t = j / nv;
      P.set(V.add(o, V.add(V.mul(eu, s), V.mul(ev, t))), k * 3); N.set(n, k * 3);
      UV.set(uv01 ? [s, t] : [s * lu + uv0[0], t * lv + uv0[1]], k * 2);
    }
    this.emit(nu, nv, P, N, UV, mat, tint, dens);
  }

  // Caixa com cantos arredondados (r=0 => caixa simples). grain: eixo do veio (na madeira, sem dizer, o lado mais longo). skip: "-y+z" etc.
  // reto: lados encostados em outra peça, onde a quina não arredonda; senão sobra uma fresta. O padrão são as faces puladas.
  box(min, max, mat, tint, { r = 0, k = 2, grain, skip = '', reto = skip, dens } = {}) {
    const c = V.mul(V.add(min, max), 0.5), h = V.mul(V.sub(max, min), 0.5);
    r = Math.min(r, h[0], h[1], h[2]);
    const off = [this.rnd() * 7, this.rnd() * 7], lenho = temVeio(mat), vira = [0, 1].map((i) => (lenho && (off[i] * 97) % 1 > 0.5 ? -1 : 1)); // painéis vizinhos: outra origem e, às vezes, espelhado
    const lo = h.map((x, d) => x - (reto.includes('-' + 'xyz'[d]) ? 0 : r)), hi = h.map((x, d) => x - (reto.includes('+' + 'xyz'[d]) ? 0 : r));
    grain ??= lenho ? h.indexOf(Math.max(...h)) : 0;
    const line = (H) => {
      if (r === 0) return [-H, H];
      const a = [], b = [];
      for (let i = 0; i <= k; i++) { const p = H - r + r * Math.tan((Math.PI / 4) * (1 - i / k)); a.push(-p); b.unshift(p); }
      if (H - r < 1e-6) b.shift();
      return a.concat(b);
    };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      if (skip.includes((s < 0 ? '-' : '+') + 'xyz'[a])) continue;
      let u = (a + 1) % 3, v = (a + 2) % 3; if (s < 0) [u, v] = [v, u];
      const g = grain === a && lenho ? (h[u] > h[v] ? u : v) : grain === v ? v : u, w = u + v - g; // no topo da tábua, o veio segue o lado maior
      const U = line(h[u]), W = line(h[v]), nu = U.length - 1, nv = W.length - 1, n = U.length * W.length;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2);
      for (let j = 0, i3 = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, i3++) {
        const p = [0, 0, 0]; p[a] = s * h[a]; p[u] = U[i]; p[v] = W[j];
        let m = [0, 0, 0]; m[a] = s; let q = p;
        if (r > 0) {
          const inn = p.map((x, d) => Math.max(-lo[d], Math.min(hi[d], x)));
          m = V.norm(V.sub(p, inn)); q = V.add(inn, V.mul(m, r));
        }
        P.set(V.add(q, c), i3 * 3); N.set(m, i3 * 3);
        UV.set([vira[0] * q[g] + off[0], vira[1] * q[w] + off[1] + a], i3 * 2);
      }
      this.emit(nu, nv, P, N, UV, mat, tint, dens);
    }
  }

  // Mede a grade de referência do atlas antes das dobras e subdivisões.
  molde(fn, nu, nv, dens = this.density) {
    const P = new Float32Array((nu + 1) * (nv + 1) * 3);
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const ponto = Array.from(Float32Array.from(fn(i / nu, j / nv)));
      P.set(this.stack.reduceRight((p, f) => f(p), ponto), k * 3);
    }
    return medidas(P, nu, nv, dens);
  }

  // Superfície paramétrica fn(u,v)->[x,y,z], u,v em [0,1].
  surface(fn, nu, nv, mat, tint, { uv, uv01 = false, dens, molde, flip = false, eps = 1e-3 } = {}) {
    const n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2);
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const s = i / nu, t = j / nv, cl = (x) => Math.min(1, Math.max(0, x));
      P.set(fn(s, t), k * 3);
      let ss = Math.min(1 - eps, Math.max(eps, s)), tt = Math.min(1 - eps, Math.max(eps, t));
      let m = V.cross(V.sub(fn(cl(s + eps), tt), fn(cl(s - eps), tt)), V.sub(fn(ss, cl(t + eps)), fn(ss, cl(t - eps))));
      m = V.norm(m); if (flip) m = V.mul(m, -1);
      N.set(m, k * 3);
    }
    const at = (i, j) => { const k = (j * (nu + 1) + i) * 3; return [P[k], P[k + 1], P[k + 2]]; };
    let lu = 0, lv = 0;
    for (let i = 0; i < nu; i++) lu += V.len(V.sub(at(i + 1, nv >> 1), at(i, nv >> 1)));
    for (let j = 0; j < nv; j++) lv += V.len(V.sub(at(nu >> 1, j + 1), at(nu >> 1, j)));
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const s = i / nu, t = j / nv;
      UV.set(uv ? uv(s, t) : uv01 ? [s, t] : [s * lu, t * lv], k * 2);
    }
    this.emit(nu, nv, P, N, UV, mat, tint, dens);
    if (molde) Object.assign(this.patches.at(-1), { w: molde.w, h: molde.h });
  }

  // Sólido de revolução em torno de Y. profile: [[raio, y], ...] de baixo para cima (lado externo).
  lathe(profile, segs, mat, tint, { crease = 0.7, dens } = {}) {
    let run = [profile[0]];
    const flush = () => {
      if (run.length < 2) return;
      const pr = run, nv = pr.length - 1, n = (segs + 1) * (nv + 1);
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2);
      const nr = pr.map((p, i) => {
        const a = pr[Math.max(0, i - 1)], b = pr[Math.min(nv, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [dy / l, -dx / l];
      });
      // madeira torneada: pés com o veio de pé; tampos, tigelas e bolas saem de um bloco com o veio deitado; a borda fina leva uma fita
      const R = Math.max(...pr.map((p) => p[0])), dy = Math.abs(pr[nv][1] - pr[0][1]), dr = R - Math.min(...pr.map((p) => p[0])), modo = !temVeio(mat) ? 0 : dr > dy * 0.45 ? 1 : dy > R ? 2 : 3, o = [this.marca(1) * 7, this.marca(2) * 7];
      let acc = 0;
      for (let j = 0, k = 0; j <= nv; j++) {
        if (j) acc += Math.hypot(pr[j][0] - pr[j - 1][0], pr[j][1] - pr[j - 1][1]);
        for (let i = 0; i <= segs; i++, k++) {
          const a = -(i / segs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          P.set([pr[j][0] * c, pr[j][1], pr[j][0] * s], k * 3);
          N.set([nr[j][0] * c, nr[j][1], nr[j][0] * s], k * 3);
          const g = (i / segs) * 2 * Math.PI * R; UV.set(modo === 1 ? [P[k * 3] + o[0], P[k * 3 + 2] + 0.35 * pr[j][1] + o[1]] : modo === 2 ? [acc + o[0], g + o[1]] : modo === 3 ? [g + o[0], acc + o[1]] : [(i / segs) * 0.6, acc], k * 2);
        }
      }
      this.emit(segs, nv, P, N, UV, mat, tint, dens);
    };
    for (let i = 1; i < profile.length; i++) {
      run.push(profile[i]);
      if (i + 1 < profile.length) {
        const a = V.norm([profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1], 0]);
        const b = V.norm([profile[i + 1][0] - profile[i][0], profile[i + 1][1] - profile[i][1], 0]);
        if (Math.acos(Math.min(1, V.dot(a, b))) > crease) { flush(); run = [profile[i]]; }
      }
    }
    flush();
  }

  // Tubo ao longo de uma polilinha. fora: em cada ponto, a direção que aparece; desenha só esse lado (cordão costurado em um estofado)
  tube(path, r, segs, mat, tint, { dens = 30, caps = false, fora } = {}) {
    const rad = typeof r === 'function' ? r : () => r, m = path.length - 1;
    const dir = (i) => V.norm(V.sub(path[Math.min(m, i + 1)], path[Math.max(0, i - 1)]));
    let up = Math.abs(dir(0)[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const fr = path.map((_, i) => { const t = dir(i), a = V.norm(V.cross(t, up)), b = V.cross(a, t); up = b; return [a, b, t]; });
    const n = (segs + 1) * (m + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), lenho = temVeio(mat), o = [this.marca(1) * 7, this.marca(2) * 7], volta = 2 * Math.PI * rad(0);
    let acc = 0;
    for (let j = 0, k = 0; j <= m; j++) {
      if (j) acc += V.len(V.sub(path[j], path[j - 1]));
      for (let i = 0; i <= segs; i++, k++) {
        const a = fora ? (0.5 - i / segs) * 3.6 : -(i / segs) * Math.PI * 2, q = fora ? V.add(V.mul(fora[j], Math.cos(a)), V.mul(V.cross(fora[j], fr[j][2]), Math.sin(a))) : V.add(V.mul(fr[j][0], Math.cos(a)), V.mul(fr[j][1], Math.sin(a)));
        P.set(V.add(path[j], V.mul(q, rad(j / m))), k * 3); N.set(fora ? V.norm(V.add(V.mul(fora[j], 0.7), V.mul(q, 0.3))) : q, k * 3); // cordão costurado: sombreia como o pano em volta, senão vira um fio de luz ao sol
        UV.set(lenho ? [acc + o[0], i / segs * volta + o[1]] : [i / segs * 0.2, acc], k * 2);
      }
    }
    this.emit(segs, m, P, N, UV, mat, tint, dens);
    if (caps) for (const e of [0, m]) {
      const s = e ? 1 : -1, f = fr[e], R = rad(e / m);
      this.surface((u, v) => { const a = -s * u * Math.PI * 2; return V.add(path[e], V.add(V.mul(f[0], Math.cos(a) * R * (1 - v)), V.mul(f[1], Math.sin(a) * R * (1 - v)))); }, segs, 1, mat, tint, { dens, eps: 0.02 });
    }
  }

  sphere(c, r, mat, tint, seg = 16, dens = 40) {
    this.with(T.move(...c), () => this.lathe(Array.from({ length: seg / 2 + 1 }, (_, i) => {
      const a = -Math.PI / 2 + (i / (seg / 2)) * Math.PI; return [Math.max(1e-4, r * Math.cos(a)), r * Math.sin(a)];
    }), seg, mat, tint, { dens, crease: 3 }));
  }

  // zone: cômodo · group: circuito de luz de quem brilha · part: elemento da planta a que a superfície pertence
  // Empacota os retângulos no atlas (uma faixa horizontal por zona) e gera buffers finais.
  finish(atlasW, matList, zones, codes, incluirDetalhes = false) {
    // pode ser chamado de novo com outros códigos (ver luz.js): parte sempre das medidas originais e devolve retângulos novos
    if (codes && codes.length !== this.patches.length) throw new Error('A cena mudou depois do pré-cálculo da luz. Rode "npm run bake".');
    const patches = this.patches.map((p, i) => (codes ? { ...p, w: shrink(p.w, codes[i][0]), h: shrink(p.h, codes[i][1]) } : { ...p }));
    const order = patches.map((_, i) => i).sort((a, b) => patches[a].zone - patches[b].zone || patches[b].h - patches[a].h || patches[b].w - patches[a].w || a - b);
    // linha do horizonte: cada retângulo vai para o ponto mais baixo onde cabe
    const bands = []; let sky = [[0, 1]], zone = 0; // sky: [x inicial, altura]
    const close = () => { const top = Math.max(...sky.map((s) => s[1])); bands[zone++] = top; sky = [[0, top]]; };
    for (const i of order) {
      const p = patches[i]; while (p.zone > zone) close();
      p.w = Math.min(p.w, atlasW - 2); const w = p.w + 1; let by = Infinity, bi = 0;
      for (let s = 0; s < sky.length; s++) {
        const x0 = sky[s][0]; if (x0 + w > atlasW - 1) break; let top = 0;
        for (let t = s; t < sky.length && sky[t][0] < x0 + w; t++) { top = Math.max(top, sky[t][1]); if (top >= by) break; }
        if (top < by) { by = top; bi = s; }
      }
      const x0 = sky[bi][0], x1 = x0 + w; p.x = x0 + 1; p.y = by; let t = bi, last = 0;
      while (t < sky.length && sky[t][0] < x1) last = sky[t++][1];
      const next = t < sky.length ? sky[t][0] : atlasW, put = [[x0, by + p.h + 1]]; if (next > x1) put.push([x1, last]); sky.splice(bi, t - bi, ...put);
      for (let s = Math.min(sky.length - 1, bi + 2); s > 0; s--) if (sky[s][1] === sky[s - 1][1]) sky.splice(s, 1);
    }
    while (zone < zones) close();
    const atlasH = Math.ceil(bands[zones - 1] / 16) * 16;
    const desenho = patches.slice();
    for (const p of patches) if (p.detalhes) {
      for (const d of p.detalhes) desenho.push({ ...d, x: p.x + (p.w - 1) / 2, y: p.y + (p.h - 1) / 2, w: 1, h: 1, compartilhado: true });
    }
    let nv = 0, ni = 0;
    for (const p of desenho) { p.n = p.P.length / 3; nv += p.n; ni += p.tri ? p.tri.length : p.nu * p.nv * 6; }
    const STRIDE = 40, buf = new ArrayBuffer(nv * STRIDE), f = new Float32Array(buf), b = new Uint8Array(buf), idx = new Uint32Array(ni);
    let v0 = 0, k = 0, hashv = 2166136261;
    // passes[zona] = [faces simples, tecidos e folhas, vidro curvo], cada um [início, quantidade]
    const grupo = (m) => (m.vidro ? 2 : m.two ? 1 : 0);
    const passes = Array.from({ length: zones }, (_, z) => [0, 1, 2].map((two) => {
      const start = k;
      for (const p of desenho) {
        if (p.zone !== z || grupo(matList[p.mat]) !== two) continue;
        p.v0 = v0; p.i0 = k;
        const w = p.nu + 1; let base = 1e9; for (let q = 1; q < p.P.length; q += 3) base = Math.min(base, p.P[q]);
        for (let q = 0; q < p.n; q++) {
          const i = q % w, j = (q / w) | 0, s = p.tri ? p.st[q * 2] : p.su[i], t = p.tri ? p.st[q * 2 + 1] : p.sv[j]; // malha solta não tem linhas nem colunas
          const o = (v0 + q) * 10;
          f.set([p.P[q * 3], p.P[q * 3 + 1], p.P[q * 3 + 2]], o);
          f.set([p.UV[q * 2], p.UV[q * 2 + 1], (p.x + 0.5 + s * (p.w - 1)) / atlasW, (p.y + 0.5 + t * (p.h - 1)) / atlasH], o + 3);
          const by = (v0 + q) * STRIDE + 28;
          for (let c = 0; c < 3; c++) {
            const n16 = Math.round(p.N[q * 3 + c] * 32767); b[by + c * 2] = n16 & 255; b[by + c * 2 + 1] = (n16 >> 8) & 255;
            b[by + 8 + c] = corByte(p.tint[c]);
          }
          b[by + 6] = p.mat; b[by + 7] = p.group; b[by + 11] = matList[p.mat].special === SP.SHADE ? Math.round(255 * j / p.nv) : base < 0.03 ? 255 : 0; // último: na cúpula acesa, a altura relativa; no resto, se a superfície chega ao chão (sombra de contato)
        }
        // orienta os triângulos de acordo com as normais
        let s = 0;
        if (p.tri) { // o importador já orientou cada face; só o espelhamento da peça inverte todas
          const g = (n) => [p.P[n * 3], p.P[n * 3 + 1], p.P[n * 3 + 2]];
          for (let t = 0; t < p.tri.length; t += 3) { const a = p.tri[t], o = g(a); s += V.dot(V.cross(V.sub(g(p.tri[t + 1]), o), V.sub(g(p.tri[t + 2]), o)), [p.N[a * 3], p.N[a * 3 + 1], p.N[a * 3 + 2]]); }
          for (let t = 0; t < p.tri.length; t += 3) { const [a, c, d] = [p.tri[t], p.tri[t + 1], p.tri[t + 2]]; idx[k++] = v0 + a; idx[k++] = v0 + (s >= 0 ? c : d); idx[k++] = v0 + (s >= 0 ? d : c); }
          hashv = Math.imul(hashv ^ p.marca, 16777619);
        } else {
        for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
          const g = (n) => [p.P[n * 3], p.P[n * 3 + 1], p.P[n * 3 + 2]], a = j * w + i, o = g(a);
          s += V.dot(V.cross(V.sub(g(a + w + 1), o), V.sub(g(a + w), g(a + 1))), [p.N[a * 3], p.N[a * 3 + 1], p.N[a * 3 + 2]]);
        }
        for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
          const a = v0 + j * w + i;
          idx.set(s >= 0 ? [a, a + 1, a + w + 1, a, a + w + 1, a + w] : [a, a + w + 1, a + 1, a, a + w, a + w + 1], k); k += 6;
        }
        }
        v0 += p.n;
        // A assinatura descreve somente os retângulos alocados no atlas.
        if (!p.compartilhado) for (const n of [p.x, p.y, p.w, p.h, matList[p.mat].baseLuz ?? p.mat, p.group]) hashv = Math.imul(hashv ^ n, 16777619);
      }
      return [start, k - start];
    }));
    return { vertices: buf, indices: idx, stride: STRIDE, passes, bands, atlasW, atlasH, hash: hashv >>> 0, patches: incluirDetalhes ? desenho : patches, numVerts: nv, numTris: ni / 3 };
  }
}
