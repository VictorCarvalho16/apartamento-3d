// Cores e peças reutilizadas nos cômodos.
import { T, V, noise2, fbm, lerp, smooth, hash, temVeio } from './geometry.js';
import { M } from './materials.js';
import { relaxar, fiosDaGrade } from './tecido.js';

// Cores em espaço linear
export const C = {
  white: [0.78, 0.76, 0.72], wall: [0.72, 0.68, 0.61], sage: [0.27, 0.32, 0.27], ceil: [0.82, 0.81, 0.79],
  oak: [0.45, 0.3, 0.175], walnut: [0.2, 0.105, 0.055], lightOak: [0.52, 0.36, 0.22],
  sheet: [0.8, 0.78, 0.74], duvet: [0.74, 0.715, 0.67], linen: [0.62, 0.55, 0.45], charcoal: [0.055, 0.055, 0.06],
  black: [0.018, 0.018, 0.02], terracotta: [0.46, 0.17, 0.085], mustard: [0.52, 0.31, 0.08], steel: [0.62, 0.61, 0.6], brass: [0.7, 0.48, 0.22],
  vinho: [0.35, 0.06, 0.04], marinho: [0.05, 0.11, 0.2], areia: [0.55, 0.5, 0.42], mata: [0.08, 0.16, 0.11], ocre: [0.5, 0.28, 0.06], grafite: [0.03, 0.03, 0.035], gelo: [0.62, 0.6, 0.56], ameixa: [0.2, 0.09, 0.13], petroleo: [0.12, 0.25, 0.3], tijolo: [0.45, 0.2, 0.14],
};

export const ridge = (n) => Math.pow(1 - Math.min(1, Math.sqrt(n * n + 0.012)), 3); // crista suave, sem quina

// marcas de uso, diferentes em cada almofada: o assento afunda perto da frente; o encosto desce, com a barriga embaixo e a borda de cima cedida
// pregas: o pano puxado pelo enchimento franze nos quatro cantos do assento (0 = liso)
export const assentou = (s, fundo, pregas = 0) => { const dx = lerp(-0.3, 0.3, hash(s * 71)), dz = lerp(-0.35, 0.1, hash(s * 71 + 1)); return ([x, y, z], [a, c, e]) => { const t = (c + 1) / 2, m = (1 - a * a) * (1 - e * e); const u = 1 - Math.abs(a), w = 1 - Math.abs(e), leque = pregas ? pregas * t * Math.sin(Math.atan2(w, u) * 10 + 4 * noise2(a * 3 + s, e * 3, 19)) * Math.exp(-(u * u + w * w) * 7) : 0;
    return [x, y - t * fundo * Math.exp(-((a - dx) ** 2 * 1.5 + (e - dz) ** 2 * 2)) + t * 0.007 * Math.max(0, m) * noise2(x * 4 + s, z * 4, 3) + leque, z]; }; };
export const encostou = (s, frente, pregas = 0.006) => { const dx = lerp(-0.35, 0.35, hash(s * 53)), k = lerp(0.6, 1.2, hash(s * 53 + 1)); return ([x, y, z], [a, c, e]) => { const t = (c + 1) / 2, f = (e * frente + 1) / 2, m = Math.max(0, 1 - a * a); // vincos: o pano puxado pelo enchimento franze perto dos cantos, em leque
    const u = 1 - Math.abs(a), v = 1 - Math.abs(c), leque = Math.sin(Math.atan2(v, u * 2) * 11 + 3 * noise2(a * 2 + s, c * 2, 8)) * Math.exp(-((u * 2.6) ** 2 + (v * 1.5) ** 2));
    return [x + 0.006 * k * dx * t, y - 0.02 * k * t * t * Math.exp(-((a - dx) ** 2) * 3) * (0.4 + 0.6 * f), z + frente * f * (m * (0.03 * k * (1 - c * c) * (1 - t) - 0.016 * Math.exp(-((a - dx) ** 2 * 2 + (c - 0.3) ** 2 * 4)) + 0.007 * noise2(x * 4 + s, y * 4, 5)) + pregas * leque)]; }; };

// Almofada em pé: o enchimento desce, a base assenta, a borda de cima cede e os cantos repuxam, cada um do seu jeito.
// desigual: quanto o enchimento correu para um lado (0 = almofada recém-afofada); vinco: quanto o pano está amarrotado.
// Devolve face(x, y) -> [z da face da frente, peso de 0 a 1 perto da borda] ou null fora do contorno, para outra peça encostar sem atravessar.
export function pillow(b, w, h, t, mat, tint, seed, fns, { desigual = 0, vinco = 1 } = {}) {
  const q = (k) => hash(Math.imul(Math.round(seed) + 17, 2654435) ^ (k * 7907)), lado = [lerp(0.035, 0.085, q(1)), lerp(0.035, 0.085, q(2))], cede = lerp(0.085, 0.14, q(3)), pende = lerp(-0.022, 0.022, q(4)), mx = lerp(-0.3, 0.3, q(5)), my = lerp(0.05, 0.4, q(6));
  const borda = (a, c) => [(w / 2) * a * (1 - lado[a > 0 ? 1 : 0] * (1 - c * c) * a * a) + w * pende * (c + 1) / 2 * (1 - a * a * 0.4), (h / 2) * c * (1 - (c > 0 ? cede * (1 - a * a) : 0.055 - 0.02 * a * a) * c * c)]; // a base, amassada pelo peso, sobe um pouco
  const lugar = (a, c, s) => { const [x, y] = borda(a, c), m = c + 0.24 * (1 - c * c); // m: a barriga fica abaixo do meio
      const e = Math.pow(Math.max(0, (1 - a * a * a * a) * (1 - m * m * m * m)), 0.55) * (1 + desigual * ((q(12) > 0.5 ? a : -a) - 0.6 * c));
      let wr = 0.013 * fbm(x * 5 + seed, y * 5, 3, seed) + 0.009 * ridge(noise2(x * 5 + y * 3, y * 6 - x * 2, seed + 9) * 1.8);
      for (const i of [-1, 1]) for (const j of [-1, 1]) { const dx = w / 2 - i * x, dy = h / 2 - j * y, d = Math.hypot(dx, dy); wr += 0.0075 * Math.exp(-d / 0.085) * smooth(0.01, 0.06, d) * Math.sin(Math.atan2(dy, dx) * 10 + 9 * q(10 + i * 2 + j)); } // pregas que saem dos cantos
      return [x, y, s * e * (t / 2 * (1 - 0.08 * c) + wr * vinco) * (1 - (s > 0 ? 0.2 : 0.06) * Math.exp(-((a - mx) ** 2 + (c - my) ** 2) * 3.2))];
  };
  b.with(fns, () => {
    for (const s of [1, -1]) b.surface((u, v) => lugar(Math.sin((u - 0.5) * Math.PI), Math.sin((v - 0.5) * Math.PI), s), 30, 22, mat, tint, { flip: s < 0, dens: 90, uv: (u, v) => [u * w, v * h] });
    if (mat === M.knit) return; // costura em volta
    const volta = Array.from({ length: 45 }, (_, i) => { const k = i / 44 * 4, l = Math.min(3, Math.floor(k)), g = Math.sin((k - l - 0.5) * Math.PI); return [[g, -1], [1, g], [-g, 1], [-1, -g]][l]; });
    b.tube(volta.map(([a, c]) => [...borda(a, c), 0]), 0.0032, 4, mat, V.mul(tint, 0.92), { dens: 25, fora: volta.map(([a, c]) => V.norm([a ** 5, c ** 5, 0])) });
  });
  return (x, y) => { // acha (a, c) a partir de (x, y): o contorno é quase um retângulo, poucas voltas bastam
    let a = 2 * x / w, c = 2 * y / h; const preso = (k) => Math.min(1, Math.max(-1, k));
    for (let i = 0; i < 8; i++) { const [bx, by] = borda(preso(a), preso(c)); a += 2 * (x - bx) / w; c += 2 * (y - by) / h; }
    const resta = 1 - Math.max(Math.abs(a), Math.abs(c));
    return resta > 0 ? [lugar(a, c, 1)[2], smooth(0, 0.12, resta)] : null;
  };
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

// livros em pé, lombada para -x: alguns em coleção, um ou outro apoiado no vizinho, às vezes uma pilha deitada no fim
export function bookRow(b, x, y, z0, z1, depth) {
  const novaCor = () => { const c = BOOKC[Math.floor(b.rnd() * BOOKC.length)], k = lerp(0.65, 1.2, b.rnd()), g = (c[0] + c[1] + c[2]) / 3, m = 0.3 * b.rnd(); return c.map((v) => Math.min(0.75, lerp(v, g, m) * k)); };
  const pilha = b.rnd() > 0.6 && z1 - z0 > 0.36; let z = z0, i = 0, serie = 0, em = 0, cor, h, t, w, alto = 0.2, alta = false, torto = false; // toda fileira tem ao menos um livro grande e no máximo um torto
  while (true) {
    if (serie-- > 0) { t = Math.max(0.012, t * lerp(0.8, 1.2, b.rnd())); em++; } else { serie = b.rnd() > 0.62 ? 1 + Math.floor(b.rnd() * 3) : 0; em = 0; cor = novaCor(); t = lerp(0.013, 0.042, b.rnd() ** 1.3); h = lerp(i && !alta ? 0.235 : 0.15, 0.252, b.rnd()); alta ||= h > 0.23; w = lerp(0.115, depth, b.rnd()); }
    const resta = z1 - z; if (resta < 0.012) break; if (t > resta) t = resta; // o último fecha a fileira
    if (pilha && resta > 0.17 && resta < 0.225) { // pilha deitada
      let q = y; for (let k = 0; k < 3; k++) { const e = lerp(0.016, 0.034, b.rnd()), l = Math.min(resta, lerp(0.17, 0.24, b.rnd())) - 0.012 * k, r = x + 0.012 + 0.016 * b.rnd(), f = z + 0.006 + 0.008 * b.rnd(); b.box([r, q, f], [r + 0.13, q + e, f + l - 0.01], M.matte, novaCor(), { r: 0.0025, k: 1, skip: k ? '' : '-y' }); q += e; }
      return z + resta;
    }
    const a = i > 2 && !torto && em === 0 && resta > 0.09 && b.rnd() > 0.72 ? lerp(0.1, 0.19, b.rnd()) : 0, S = Math.sin(a), x0 = x + 0.008 + b.rnd() * 0.016, livro = () => {
      const desgaste = b.marca(41), papel = lerp(.72, 1, desgaste);
      const capa = cor.map((c, canal) => c * (.73 + .37 * desgaste) + (2.5 - canal) * .012 * (1 - desgaste));
      const lombada = b.patches.length;
      b.box([x0, 0, 0], [x0 + w, h, t - 0.0012], M.matte, capa, { r: 0.0025, k: 1, skip: a ? '' : '-y' });
      b.quad([x0 + 0.006, h + 0.0004, t - 0.0045], [w - 0.012, 0, 0], [0, 0, 0.0078 - t], M.matte, [.72, .61 * papel, .48 * papel], { dens: 20 }); // miolo
      const m = b.rnd(), g = b.rnd() > 0.5 ? C.brass : [0.65, 0.62, 0.55], faixa = (p, l) => b.box([x0 - 0.0006, h * p, 0.0028], [x0 + 0.002, h * p + l, t - 0.004], M.matte, g, { skip: '+x' });
      // Vinheta, filetes e marcas de atrito impressos na própria lombada.
      b.detalhe(d => {
        const tinta = capa[1] > .29 ? C.grafite : g;
        const imprimir = (y, z, altura, largura, c = tinta) => d.quad([x0 - .00032, y, z], [0, 0, largura], [0, altura, 0], M.matte, c);
        const meio = (t - .0012) / 2, raio = Math.min(.0045, t * .18);
        const topo = h * (m > .75 ? .4 : .62);
        for (let linha = 0; linha < 2 + Math.floor(m * 4); linha++) {
          const l = (t - .007) * (.55 + .42 * d.rnd());
          imprimir(topo - linha * .004, meio - l / 2, .00165, l);
        }
        imprimir(.014, meio - raio, raio * 2, raio * 2);
        for (let j = 0; j <= em; j++) imprimir(h * .88 + j * .003, meio - raio, .0012, raio * 2);
        if (desgaste < .42) {
          imprimir(.007, .0026, h * .84, .0008, V.mul(capa, 1.7));
          imprimir(h - .004, meio - raio, .001, raio * 1.6, [.45, .34, .21]);
        }
        if (desgaste < .12) { // fita de leitura presa entre as páginas
          d.box([x0 + .025, h, meio - .00045], [x0 + .035, h + .014, meio + .00045], M.matte, C.tijolo);
        }
      }, b.patches[lombada]);
      if (m > 0.75) faixa(0.55, h * 0.24); else if (m > 0.35) for (const p of m > 0.55 ? [0.16, 0.8] : [0.74, 0.79, 0.12]) faixa(p, 0.005);
    };
    torto ||= a > 0; if (a) z += Math.min(h * S, alto * S / Math.cos(a)); // encosta na quina do vizinho
    b.with(a ? [T.move(0, y, z), T.rotX(-a)] : [T.move(0, y, z)], livro);
    z += t; alto = h * Math.cos(a); i++;
  }
  return z;
}

export function subdivBox(b, min, max, r, mat, tint, N = 16) { // caixa arredondada com faces subdivididas, para poder curvar
  const c = V.mul(V.add(min, max), 0.5), h = V.mul(V.sub(max, min), 0.5), L = h.indexOf(Math.max(...h)), o1 = b.marca(1) * 7, o2 = b.marca(2) * 7;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    let u = (a + 1) % 3, v = (a + 2) % 3; if (s < 0) [u, v] = [v, u];
    const f = (t, H) => { const x = (t * 2 - 1), k = r / H; const e = Math.abs(x); // concentra vértices nas bordas
      return Math.sign(x) * (e < 0.6 ? (e / 0.6) * (H - r) : H - r + r * Math.tan((Math.PI / 4) * (e - 0.6) / 0.4)) + 0 * k; };
    const ponto = (p, q) => {
      const o = [0, 0, 0]; o[a] = s * h[a]; o[u] = f(p, h[u]); o[v] = f(q, h[v]);
      const inn = o.map((x, d) => Math.max(-(h[d] - r), Math.min(h[d] - r, x))), m = V.norm(V.sub(o, inn));
      return V.add(c, V.add(inn, V.mul(m, r)));
    }, g = L === a ? (h[u] > h[v] ? u : v) : L; // madeira: veio no comprimento, também nas bordas
    b.surface(ponto, h[u] < 0.05 ? 8 : N, h[v] < 0.05 ? 8 : N, mat, tint, { eps: 2e-3, uv: temVeio(mat) ? (p, q) => { const P = ponto(p, q); return [P[g] + o1, P[u + v - g] + o2 + a]; } : undefined });
  }
}

export function leaf(b, p, az, el, len, wid, tint, seg = 8, droop = 1.1, subida = 0) {
  const j = 0.8 + 0.4 * b.rnd(), k = b.rnd(), col = [tint[0] * j * lerp(0.85, 1.3, k), tint[1] * j, tint[2] * j * lerp(1.1, 0.85, k)], roll = (b.rnd() - 0.5) * 0.7, fina = wid < len * 0.22; // folha fina: menos divisões e ponta afilada
  // O molde aberto define as distâncias no atlas. A lâmina dobrada usa
  // os mesmos parâmetros (u,v), como um tecido sobre o molde plano.
  const molde = b.molde((u, v) => {
    const w = wid * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(v, fina ? 0.5 : 0.72)), fina ? 0.9 : 0.75), s = (u - 0.5) * 2;
    const ang = el - droop * v * v * 0.8, r = len * v, x = s * w, y = -0.18 * Math.abs(s) * -w + 0.03 * len * Math.sin(v * 9 + s * 2) * Math.abs(s);
    const cy = Math.sin(ang) * r + y * Math.cos(roll) + x * Math.sin(roll), cr = Math.cos(ang) * r;
    return [p[0] + Math.cos(az) * cr - Math.sin(az) * x, p[1] + cy, p[2] + Math.sin(az) * cr + Math.cos(az) * x];
  }, fina ? 2 : 6, seg, 70);
  const fase = b.marca(71) * 6.28;
  const lira = wid > len * .7, idade = b.marca(33), torcao = b.marca(35) - .5;
  const escala = .86 + .16 * b.marca(37), arco = droop * (.56 + .28 * idade);
  const tom = [col[0] * (.68 + .59 * idade), col[1] * (1.07 - .26 * idade), col[2] * (.96 - .23 * idade)];
  // A lâmina se volta um pouco para a fachada. O pecíolo fica fixo.
  const mundo = (q) => b.stack.reduceRight((r, f) => f(r), q), raiz = mundo(p);
  const lateral = V.sub(mundo(V.add(p, [-Math.sin(az), 0, Math.cos(az)])), raiz);
  const luz = b.frente ? lateral[0] * b.frente[0] + lateral[2] * b.frente[1] : 0;
  // A nervura central coincide com uma coluna. Só as lâminas longas
  // precisam de mais linhas para acompanhar a curvatura até a ponta.
  const linhas = len < .18 ? seg : Math.ceil(seg * 1.5);
  b.surface((u, v) => {
    const s = 2 * u - 1, lado = Math.abs(s), onda = Math.sin(fase + 13 * v + 2 * s);
    const perfil = Math.sin(Math.PI * v ** (fina ? .57 : lira ? 1.18 : .82));
    const cintura = lira ? 1 - .22 * Math.exp(-80 * (v - .43) ** 2) : 1;
    const w = wid * .5 * Math.max(0, perfil) ** (fina ? .94 : .67) * cintura;
    const x = w * s * (1 + .14 * s * torcao + .067 * onda * lado);
    const a = az + v * (.23 * luz + .43 * torcao), elev = el - arco * v ** 1.65;
    const r = len * escala * v, dobra = roll + v * torcao * 1.2;
    const y = w * lado * (.24 + .14 * onda - .31 * idade) + x * Math.sin(dobra);
    const d = r * Math.cos(elev) - y * Math.sin(elev), l = x * Math.cos(dobra);
    return V.add(p, [Math.cos(a) * d - Math.sin(a) * l, r * Math.sin(elev) + y * Math.cos(elev) + subida * smooth(0, .32, v), Math.sin(a) * d + Math.cos(a) * l]);
  }, fina ? 4 : 6, linhas, M.leaf, tom, { uv01: true, eps: .01, molde });
  const folha = b.patches.at(-1);
  // Encurta o conjunto em torno da inserção, sem achatar a ponta no vidro.
  if (b.comodo) {
    const { lo, hi } = b.comodo, { P } = folha;
    // A brisa desloca menos de 5 mm. No vidro mantemos 25 mm de folga.
    const folgaParede = .015;
    let k = 1;
    for (let i = 0; i < P.length; i += 3) for (const e of [0, 2]) {
      const d = P[i + e] - raiz[e], margem = d > 0 ? hi[e] - raiz[e] : raiz[e] - lo[e];
      if (margem > folgaParede && d) k = Math.min(k, (margem - folgaParede) / Math.abs(d));
    }
    for (const vidro of b.vidros ?? []) {
      const e = vidro.n, lado = 2 - e, delta = vidro.c - raiz[e];
      if (Math.abs(delta) > len + wid || Math.abs(delta) < .025) continue;
      for (let i = 0; i < P.length; i += 3) {
        const d = P[i + e] - raiz[e];
        if (d * delta <= 0 || P[i + lado] < vidro.a[0] || P[i + lado] > vidro.a[1]) continue;
        if (P[i + 1] >= vidro.y[0] - .04 && P[i + 1] <= vidro.y[1] + .04)
          k = Math.min(k, (Math.abs(delta) - .025) / Math.abs(d));
      }
    }
    if (k < 1) for (let i = 0; i < P.length; i++) P[i] = raiz[i % 3] + k * (P[i] - raiz[i % 3]);
  }
}

// formas de vaso: [raio, altura] relativos à boca e à altura; a terra fica sempre na mesma altura
const FORMAS = [
  [[0.76, 0], [1, 1], [0.92, 1], [0.88, 0.85]], // cone
  [[0.86, 0], [0.93, 0.02], [0.95, 0.08], [0.97, 0.985], [0.955, 1], [0.9, 1], [0.88, 0.85]], // cilindro
  [[0.56, 0], [0.7, 0.05], [0.9, 0.25], [0.99, 0.5], [0.97, 0.75], [0.87, 0.97], [0.85, 1], [0.8, 1], [0.79, 0.85]], // bojudo
  [[0.64, 0], [0.86, 0.74], [1, 0.745], [1, 0.985], [0.985, 1], [0.9, 1], [0.87, 0.85]], // barro, com gola
];
const formaDe = (tint, seed) => (tint[0] > tint[2] * 2.2 ? 3 : Math.floor(hash(seed ^ 90001) * 3)); // cor de barro pede vaso de barro
const vasoDe = (b, r, h, forma, tint, mat, segs) => {
  const f = FORMAS[forma];
  b.lathe([[0.0005, 0.001], ...f.map(([x, y]) => [x * r, Math.max(0.001, y * h)])], segs, mat, tint, { crease: forma === 3 ? 0.9 : 1.1 });
  b.lathe([[f.at(-1)[0] * r + 0.002, h * 0.86], [0.0005, h * 0.88]], 16, M.soil, [0.05, 0.032, 0.02]);
  b.detalhe(d => {
    const torroes = r < .1 ? 8 : 16;
    for (let i = 0; i < torroes; i++) {
      const a = i * 2.4, raio = r * (.13 + .58 * d.rnd());
      const cor = i % 7 ? [.135, .071, .036] : [.39, .32, .23];
      d.sphere([raio * Math.cos(a), h * (.88 - .024 * raio / r), raio * Math.sin(a)], r * (.018 + .047 * d.rnd()), M.soil, cor, 6);
    }
  });
};

// Planta de chão, de quatro espécies conforme a semente. O canto das paredes fica em +X e -Z: as folhas encolhem desse lado
export function plant(b, k = 1, pote = [0.62, 0.58, 0.52], folha = [0.065, 0.16, 0.045]) {
  const sem = b.seed, especie = Math.floor(hash(sem ^ ESPECIE) * 4), parede = (az) => Math.max(0, Math.cos(az)) + Math.max(0, -Math.sin(az)), fora = (az, r) => [Math.cos(az) * r, 0, Math.sin(az) * r];
  b.with(T.move(0, 0.012, 0), () => vasoDe(b, 0.168, 0.32, formaDe(pote, sem), pote, M.matte, 40)); b.lathe([[0.1, 0], [0.1, 0.014]], 24, M.wood, C.walnut);
  const caule = (at, r0, r1, n = 12) => b.tube(Array.from({ length: n }, (_, i) => at(i / (n - 1))), (t) => lerp(r0, r1, t), 8, M.matte, [0.16, 0.1, 0.055]);
  const curva = (ox, oz, H, lx, lz) => (t) => [ox + lx * t * t + 0.012 * Math.sin(t * 7), 0.28 + H * t, oz + lz * t * t + 0.012 * Math.cos(t * 6)];
  if (especie === 1) { // dracena: varas nuas com um tufo de folhas compridas na ponta
    [[0.02, 0.015, 1.06, 0.02, 0.01], [-0.05, 0.03, 0.68, -0.03, 0.03], [0.01, -0.05, 0.36, -0.02, -0.03]].forEach(([ox, oz, H, lx, lz], i) => {
      const at = curva(ox, oz, H, lx, lz), n = Math.round((26 - i * 3) * k); caule(at, 0.014, 0.011);
      for (let j = 0; j < n; j++) { const f = j / (n - 1), az = j * 2.399 + i, w = parede(az), L = (0.31 - i * 0.02) * (1 - 0.34 * w) * (0.85 + 0.25 * b.rnd()); leaf(b, at(1 - .06 * (1 - f) / H), az, lerp(0.05, 1.42, f ** 0.8) + 0.3 * w, L, 0.04, V.mul(folha, 1.15), 8, lerp(1.0, 1.9, b.rnd())); }
    });
  } else if (especie === 2) { // bananeirinha: folhas grandes em hastes que saem da terra
    const n = Math.max(6, Math.round(10 * k)); for (let i = 0; i < n; i++) {
      const f = i / (n - 1), az = i * 2.399 + 1.9, w = parede(az), H = lerp(0.4, 0.98, f) * (0.94 + 0.12 * b.rnd()), r = lerp(0.095, 0.03, f) * (1 - 0.5 * w), at = (t) => V.add([0.03 * Math.cos(az), 0.27 + H * t, 0.03 * Math.sin(az)], fora(az, r * t * t));
      b.tube(Array.from({ length: 7 }, (_, j) => at(j / 6)), (t) => lerp(0.0095, 0.0055, t), 7, M.matte, V.mul(folha, 1.7)); leaf(b, at(0.985), az, lerp(0.75, 1.25, f) + 0.25 * w, lerp(0.255, 0.315, f) * (1 - 0.27 * w), 0.165, V.mul(folha, 1.25), 14, lerp(1.35, 0.8, f));
    }
  } else { // 0: ficus de três hastes · 3: figueira-lira, de um tronco só e folhas largas
    const lira = especie === 3, hastes = lira ? [[0, 0, 1.2, 0.02, 0.02, 0.42], [0.015, 0.01, 0.98, -0.12, 0.08, 0.62]] : [[0.02, 0.01, 1.22, 0.05, 0.02, 0.36], [-0.05, 0.03, 0.95, -0.1, 0.09, 0.36], [0.03, -0.04, 0.78, 0.06, -0.07, 0.36]]; let i = 0;
    for (const [ox, oz, H0, lx, lz, nu] of hastes) {
      const H = H0 * (0.95 + 0.07 * b.rnd()), at = curva(ox, oz, H, lx + 0.05 * (b.rnd() - 0.5), lz + 0.05 * (b.rnd() - 0.5)), n = Math.round(H * (lira ? 17 : 15) * k); caule(at, lira ? 0.015 : 0.011, lira ? 0.008 : 0.005);
      for (let j = 0; j < n; j++, i++) {
        const t = lerp(nu, 1, j / (n - 1)), az = i * 2.399 + 0.5 + 0.5 * b.rnd(), w = parede(az), L = (lira ? lerp(0.26, 0.2, t) : lerp(0.27, 0.17, t)) * (1 - 0.28 * w) * (0.85 + 0.3 * b.rnd());
        const ponta = V.add(at(t), fora(az, lira ? .039 : .028));
        leaf(b, ponta, az, lerp(lira ? 0.15 : 0.35, 1.05, t) + 0.35 * w, L, L * (lira ? 0.78 : 0.5), lira ? V.mul(folha, 1.3) : folha, 9, lira ? 0.8 : 1.2);
        b.detalhe(d => d.tube([at(t), ponta], u => lerp(.003, .0016, u), 6, M.matte, V.mul(folha, .86)));
      }
    }
  }
}
const ESPECIE = 10;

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
  const peca = (a, c) => { const n = b.patches.length; b.box(a, c, M.paint, tint, { r: 0.006, k: 2, skip: sk }); return b.patches.slice(n); };
  const [, esq] = peca([d.x0 - w, 0, za], [d.x0, d.h + w, zb]), [dir] = peca([d.x1, 0, za], [d.x1 + w, d.h + w, zb]); peca([d.x0, d.h, za], [d.x1, d.h + w, zb]);
  // filete de 3 mm sobre a emenda com o batente: ali a parede de trás aparecia em pixels soltos. É relevo, para não mudar o mapa de luz
  const e = 0.0005, f = 0.0015, L = d.x1 - d.x0, y = d.h - e;
  b.detalhe((t) => t.quad([d.x0 + e, 0, z + f], [0, 0, -2 * f], [0, y, 0], M.paint, tint), esq);
  b.detalhe((t) => t.quad([d.x1 - e, 0, z - f], [0, 0, 2 * f], [0, y, 0], M.paint, tint), dir);
  b.detalhe((t) => { t.quad([d.x0, y, z - f], [L, 0, 0], [0, 0, 2 * f], M.paint, tint); t.quad([d.x0, d.h, za], [L, 0, 0], [0, 0, zb - za], M.paint, tint); }); // e a face de baixo da travessa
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
// skip: faces encostadas na parede ou na peça vizinha
export const baseboard = (b, a, c, skip = '') => b.box(a, c, M.paint, C.white, { r: 0.004, k: 1, skip: '-y' + skip });
export function crown(b, a, c, skip = '') {
  b.box(a, c, M.paint, C.ceil, { r: 0.02, k: 3, skip: '+y' + skip });
  // aba escondida acima do teto: sem ela, os últimos milímetros da moldura escapam da sombra do sol
  const e = 0.06; b.quad([a[0] - e, c[1] + 0.02, a[2] - e], [c[0] - a[0] + 2 * e, 0, 0], [0, 0, c[2] - a[2] + 2 * e], M.paint, C.ceil, { dens: 4 });
}
export function plate(b, x, y, z, s, verso = false) { // verso: desenha também o fundo da tecla
  const f = (e, g) => (s > 0 ? [z + e, z + g] : [z - g, z - e]), [a, c] = f(0, 0.008), [d, e] = f(0.008, 0.013), sk = s > 0 ? '-z' : '+z';
  b.box([x - 0.036, y - 0.058, a], [x + 0.036, y + 0.058, c], M.plastic, C.white, { r: 0.004, skip: sk }); b.box([x - 0.013, y - 0.025, d], [x + 0.013, y + 0.025, e], M.plastic, C.white, { r: 0.002, k: 1, skip: verso ? '' : sk }); }

// Cortina: as pregas nascem no varão, cada uma com a sua largura, e o pano pesa até a barra. x: plano do varão; o pano não passa de 3,5 cm da parede (lado de x maior que ele, em x = 0).
export function curtainPanel(b, x, y1, za, zb, folds, seed, mat, tint, dens = 65) {
  const nu = folds * 14, nv = 26, w = nu + 1, n = w * (nv + 1), P = new Float64Array(n * 3), livre = new Uint8Array(n).fill(1), alto = y1 - 0.035 - 0.012;
  // quem abre a cortina à mão não deixa as pregas iguais
  const largo = Array.from({ length: folds }, (_, i) => 1 + 0.5 * noise2(i * 1.37 + 0.4, 5.1, seed + 6)), soma = largo.reduce((s, v) => s + v, 0), inicio = [0]; for (const l of largo) inicio.push(inicio.at(-1) + l / soma);
  const linha = (u) => { const k = Math.min(folds - 1, Math.floor(u * folds)); return lerp(inicio[k], inicio[k + 1], u * folds - k); };
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    const u = i / nu, v = j / nv, tight = lerp(1, 0.94, v), zc = (za + zb) / 2, ph = u * folds * Math.PI * 2 + 0.9 * noise2(u * 6, v * 1.6, seed) * (1 - v);
    const A = 0.034 * (0.85 + 0.6 * noise2(u * folds * 0.7, 3.3, seed + 1) + 0.5 * (1 - v) * noise2(u * folds * 0.45, v * 1.3, seed + 3)) * lerp(1.12, 0.85, v);
    P.set([x + A * Math.sin(ph) + 0.014 * noise2(u * 5, v * 2, seed + 2) * (1 - v), 0.012 + alto * v, zc + (lerp(za, zb, linha(u)) - zc) * tight + 0.007 * Math.sin(ph * 2) + 0.012 * noise2(u * 3, v * 2, seed + 4) * (1 - v)], k * 3);
    if (j === nv) livre[k] = 0;
  }
  // a trama tem a mesma largura de cima a baixo: a do varão. Onde sobra, a prega fecha ou vira; onde falta, abre
  const topo = nv * w, d = (a, c) => Math.hypot(P[a * 3] - P[c * 3], P[a * 3 + 2] - P[c * 3 + 2]), trecho = (i, di) => { let l = 0; for (let k = Math.min(i, i + di); k < Math.max(i, i + di); k++) l += d(topo + k, topo + k + 1); return l; };
  const fios = fiosDaGrade(nu, nv, (i, j, di, dj) => Math.hypot(trecho(i, di) * (di ? 1.03 : 1), dj * alto / nv), { trama: 0.0005, vies: 0.08, dobra: 0.06 });
  const perto = Math.min(za, zb) - 0.02, longe = Math.max(za, zb) + 0.02, dentro = x < 0 ? -1 : 1, limite = Math.abs(x) - 0.035; // sem invadir a parede nem a folha vizinha
  relaxar(P, livre, fios, { passos: 24, voltas: 5, inercia: 0.88, contato(k, P) {
    const i = k * 3, fora = (x - P[i]) * dentro; if (fora > limite) P[i] = x - dentro * limite; else if (fora < -0.06) P[i] = x + dentro * 0.06;
    if (P[i + 1] < 0.008) P[i + 1] = 0.008; if (P[i + 2] < perto) P[i + 2] = perto; else if (P[i + 2] > longe) P[i + 2] = longe;
  } });
  const at = (u, v) => { const X = u * nu, Y = v * nv, i = Math.min(nu - 1, Math.floor(X)), j = Math.min(nv - 1, Math.floor(Y)), k = (j * w + i) * 3; return [0, 1, 2].map((e) => lerp(lerp(P[k + e], P[k + 3 + e], X - i), lerp(P[k + w * 3 + e], P[k + w * 3 + 3 + e], X - i), Y - j)); };
  b.surface(at, nu, nv, mat, tint, { dens, eps: 0.5 / nu, uv: (u, v) => [u * (zb - za) * 1.9, v * 2.4] });
  for (let i = 0; i < folds; i++) { const p = at((i + 0.25) / folds, 1); b.tube(Array.from({ length: 13 }, (_, k) => { const a = k / 12 * Math.PI * 2; return [x + 0.017 * Math.cos(a), y1 - 0.004 + 0.018 * Math.sin(a), p[2]]; }), 0.002, 6, M.metal, C.brass); }
}
export function curtainRod(b, x, y, z0, z1, wallX) {
  b.tube([[x, y, z0], [x, y, z1]], 0.011, 12, M.metal, C.brass); for (const z of [z0 - 0.01, z1 + 0.01]) b.sphere([x, y, z], 0.02, M.metal, C.brass, 14);
  for (const z of [z0 + 0.1, z1 - 0.02]) b.tube([[x, y, z], [wallX, y, z]], 0.007, 8, M.metal, C.brass);
}

// almofada: caixa macia e estufada
// jeito(p, q): amassado próprio, com q de -1 a 1 em cada eixo · vivo: [eixo, lado] da face contornada por uma costura
// costuras: mais contornos como o de vivo, mas que aproveitam a luz da face em que estão, sem ocupar o mapa de luz
// reto: o relevo é pequeno, e cada face guarda no mapa de luz o tamanho da caixa reta
export function soft(b, min, max, r, mat, tint, puff = [0, 0.02, 0], N = 10, { jeito, vivo, costuras = [], reto = false } = {}) {
  const caixa = reto && Object.assign(new b.constructor(b.density), { stack: b.stack.slice() }); if (caixa) subdivBox(caixa, min, max, r, mat, tint, N);
  const c = V.mul(V.add(min, max), 0.5), h = V.mul(V.sub(max, min), 0.5);
  b.with((p) => { const q = [0, 1, 2].map((k) => (p[k] - c[k]) / h[k]), f = q.map((x) => Math.max(0, 1 - x * x)), m = [p[0] + puff[0] * q[0] * f[1] * f[2], p[1] + puff[1] * q[1] * f[0] * f[2], p[2] + puff[2] * q[2] * f[0] * f[1]]; return jeito ? jeito(m, q) : m; }, () => {
    const inicio = b.patches.length; subdivBox(b, min, max, r, mat, tint, N); if (caixa) for (const [i, { w, h }] of caixa.patches.entries()) Object.assign(b.patches[inicio + i], { w, h });
    const costura = (b, [a, s]) => { const u = (a + 1) % 3, v = (a + 2) % 3, e = r * 0.707, path = [], fora = [], reta = 7; // corre pelo meio da quina arredondada
    for (let k = 0; k < 4; k++) { const cu = [1, -1, -1, 1][k] * (h[u] - r), cv = [1, 1, -1, -1][k] * (h[v] - r), nu = [-1, -1, 1, 1][k] * (h[u] - r), nv = [1, -1, -1, 1][k] * (h[v] - r), P = (x, y, g) => { const o = [0, 0, 0], f = [0, 0, 0]; o[a] = s * (h[a] - r + e); o[u] = x; o[v] = y; f[a] = s * 0.707; f[u] = 0.707 * Math.cos(g); f[v] = 0.707 * Math.sin(g); path.push(V.add(c, o)); fora.push(f); };
      for (let i = 0; i < 3; i++) { const g = (k + i / 3) * Math.PI / 2; P(cu + e * Math.cos(g), cv + e * Math.sin(g), g); }
      const g = (k + 1) * Math.PI / 2; for (let i = 0; i < reta; i++) P(lerp(cu, nu, i / reta) + e * Math.cos(g), lerp(cv, nv, i / reta) + e * Math.sin(g), g); }
    path.push(path[0]); fora.push(fora[0]); b.tube(path, 0.0036, 4, mat, V.mul(tint, 0.94), { dens: 25, fora }); };
    if (vivo) costura(b, vivo); for (const c of costuras) b.detalhe((d) => costura(d, c), b.patches[inicio + 2 * c[0] + (c[1] > 0 ? 1 : 0)]);
  });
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
export function pot(b, x, y, z, r, h, tint, mat = M.matte, forma = formaDe(tint, b.seed)) {
  b.with(T.move(x, y, z), () => vasoDe(b, r, h, forma, tint, mat, 26));
}
export function bush(b, x, y, z, n, L, spread, tint, up = 0.8, subida = 0) { // folhagem baixa: folha oval, estreita e arqueada, ou redonda na ponta de uma haste
  const tipo = Math.floor(hash(b.seed ^ 4243) * 3), m = tipo === 1 ? Math.round(n * 1.5) : n;
  for (let i = 0; i < m; i++) {
    const a = i * 2.4 + b.rnd() * 0.5, t = b.rnd(), el = lerp(up * 0.45, up * 1.75, t), l = L * (0.75 + 0.5 * b.rnd()), p = [x + Math.cos(a) * spread * 0.15, y, z + Math.sin(a) * spread * 0.15];
    if (tipo === 1) { leaf(b, p, a, Math.min(1.45, el + 0.15), l * 0.95, L * 0.19, tint, 7, Math.min(1.9, (el + 0.65) / 0.8), subida); continue; }
    if (!tipo) { leaf(b, p, a, el, l, L * 0.42, tint, 6, 1.1, subida); continue; }
    const c = l * 0.56, at = (s) => [p[0] + Math.cos(a) * Math.cos(el) * c * s, p[1] + Math.sin(el) * c * s * (1.12 - 0.12 * s), p[2] + Math.sin(a) * Math.cos(el) * c * s];
    b.tube([at(0), at(0.5), at(1)], 0.0028 * Math.min(2, L / 0.13), 5, M.matte, V.mul(tint, 1.35), { dens: 20 }); leaf(b, at(0.97), a, el * 0.8, l * 0.5, L * 0.44, tint, 6, Math.min(1.2, (el * 0.8 + 0.5) / 0.8));
  }
}
