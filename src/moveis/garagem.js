// Peças de garagem: carro, vaga pintada, pilar, portão, carregador e sinalização.
import { T, V, lerp, smooth } from '../geometry.js';
import { M } from '../materials.js';
import { C, spline, subdivBox } from '../parts.js';
import { peca, medida, numero, cor, liga, opcao } from './campos.js';

const PRETO = [0.024, 0.024, 0.027], AMARELO = [0.72, 0.42, 0.03], PI = Math.PI;
const curva = (pontos, n = 16) => Array.from({ length: n + 1 }, (_, i) => spline(pontos, i / n));
const passos = (a, c, n) => Array.from({ length: n + 1 }, (_, i) => a + (c - a) * i / n);
const lados = (fn) => { for (const s of [-1, 1]) fn(s); };
const caixa = (b, x0, x1, y0, y1, z0, z1, mat, tint, o) => b.box([Math.min(x0, x1), y0, z0], [Math.max(x0, x1), y1, z1], mat, tint, o);

// ---------- carro
// Meio contorno visto de cima (x >= 0), da frente para trás: 0-1 frente, 1-2 canto, 2-4 lateral, 4-5 canto, 5-6 traseira.
function contorno(t, { f, a, w, r, bf, ba }) { // f, a: frente e traseira; bf, ba: quanto a frente e a traseira são arqueadas
  let x, z; const q = (k) => (t - k) * PI / 2, m = (f + a) / 2;
  if (t < 1) { x = t * (w - r); z = f; } else if (t < 2) { x = w - r + r * Math.sin(q(1)); z = f - r + r * Math.cos(q(1)); } else if (t < 4) { x = w; z = lerp(f - r, a + r, (t - 2) / 2); } else if (t < 5) { x = w - r + r * Math.cos(q(4)); z = a + r - r * Math.sin(q(4)); } else { x = (6 - t) * (w - r); z = a; }
  const k = (x / w) ** 2; return [x, z - bf * k * smooth(m, f, z) + ba * k * smooth(m, a, z)];
}
// Malha de fn(t, s) com a normal calculada na superfície, e não na grade: assim o recorte da roda não estraga o brilho.
function pele(b, fn, ts, linhas, centro, mat, tint, dens) {
  const nu = ts.length - 1, nv = linhas(0).length - 1, n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), e = 1e-3;
  for (let i = 0; i <= nu; i++) { const S = linhas(i); for (let j = 0; j <= nv; j++) {
    const k = j * (nu + 1) + i, t = ts[i], s = S[j], p = fn(t, s); let m = V.norm(V.cross(V.sub(fn(t + e, s), fn(t - e, s)), V.sub(fn(t, s + e), fn(t, s - e))));
    if (V.dot(m, V.sub(p, centro(p))) < 0) m = V.mul(m, -1); P.set(p, k * 3); N.set(m, k * 3); UV.set([p[2], p[1] + p[0]], k * 2);
  } }
  b.emit(nu, nv, P, N, UV, mat, tint, dens);
}
const FORMAS = { // medidas a partir da frente (f) e da traseira (a); cab: base e teto da cabine
  hatch: { alto: 1.48, chao: 0.21, cinta: 0.9, nariz: 0.7, roda: 0.315, capo: 0.93, para: 0.78, vidro: 0.13, teto: 0.48 },
  seda: { alto: 1.46, chao: 0.2, cinta: 0.9, nariz: 0.69, roda: 0.32, capo: 1.05, para: 0.8, vidro: 0.5, teto: 1.12 },
  suv: { alto: 1.66, chao: 0.27, cinta: 1.03, nariz: 0.86, roda: 0.35, capo: 0.98, para: 0.66, vidro: 0.13, teto: 0.36 },
};
const carro = peca('Carro', 'Garagem', { // a frente do carro olha para +z
  campos: { modelo: opcao('Modelo', 'hatch', { hatch: 'Hatch', seda: 'Sedã', suv: 'SUV' }), comprimento: medida('Comprimento', 4.05, 3.7, 4.9), largura: medida('Largura', 1.76, 1.65, 1.9), cor: cor('Pintura', [0.42, 0.055, 0.03]), rodas: cor('Rodas', [0.5, 0.5, 0.51]) },
  ocupa: (p) => [[-p.largura / 2, -p.comprimento / 2, p.largura / 2, p.comprimento / 2]],
  monta(b, p) {
    const F = FORMAS[p.modelo], h = p.comprimento / 2, w = p.largura / 2, R = 0.06, D = 30, capo = h - F.capo, eixos = [h - 0.8, 0.75 - h], arco = F.roda + 0.05;
    const corpo = { f: h, a: -h, w, r: 0.27, bf: 0.12, ba: 0.06 }, planta = (t) => contorno(t, corpo);
    const cinta = (z) => (z > capo ? F.cinta - (F.cinta - F.nariz) * ((z - capo) / (h - capo)) ** 1.8 : F.cinta + 0.045 * (capo - z) / (h + capo));
    const recuado = (t, d) => { const o = planta(t), u = planta(t + 1e-3), v = planta(t - 1e-3), dx = u[0] - v[0], dz = u[1] - v[1], l = Math.hypot(dx, dz) || 1; return [o[0] + dz / l * d, o[1] - dx / l * d]; };
    const lataria = (t, s, fora = 0) => { // s: 0 embaixo, 1 começo da quina de cima, 2 fim da quina
      const y1 = cinta(planta(t)[1]) - R, a = Math.max(0, s - 1) * PI / 2, q = Math.min(1, s), ponta = 1 - smooth(1.2, 2.2, t), rec = 0.055 * Math.max(0, 1 - q / 0.32) ** 2 + (0.035 + 0.05 * ponta) * Math.max(0, (q - 0.5) / 0.5) ** 2 + R * (1 - Math.cos(a));
      const [x, z] = recuado(t, rec - fora); return [x, F.chao + (y1 - F.chao) * q + R * Math.sin(a), z];
    };
    const tDe = (z) => { let a = 1.5, c = 4.5; for (let i = 0; i < 40; i++) { const m = (a + c) / 2; if (planta(m)[1] > z) a = m; else c = m; } return (a + c) / 2; };
    const sDe = (t, y) => (y - F.chao) / (cinta(planta(t)[1]) - R - F.chao);
    // colunas da malha: as da roda seguem o arco, e o começo delas sobe com ele
    const col = [...passos(0, 1, 7), ...passos(1, 2, 8).slice(1)].map((t) => [t, F.chao]), reto = (z0, z1, n) => { for (const z of passos(z0, z1, n)) col.push([tDe(z), F.chao]); };
    const roda = (zc) => { for (const a of passos(0, PI, 18)) col.push([tDe(zc + arco * Math.cos(a)), F.roda + arco * Math.sin(a)]); };
    const g = 0.0015; roda(eixos[0]); reto(eixos[0] - arco - g, eixos[1] + arco + g, 14); roda(eixos[1]); for (const t of [...passos(tDe(eixos[1] - arco - g), 5, 8), ...passos(5, 6, 6).slice(1)]) col.push([t, F.chao]);
    col.splice(16, 0, [tDe(eixos[0] + arco + g), F.chao]);
    const cab = { base: { f: capo, a: F.vidro - h, w: w - 0.11, r: 0.13, bf: 0.17, ba: 0.07 }, teto: { f: capo - F.para, a: F.teto - h, w: w - 0.25, r: 0.13, bf: 0.09, ba: 0.05 } }, yt = F.alto - 0.045;
    const cabine = (t, k, fora = 0) => { const A = contorno(t, cab.base), B = contorno(t, cab.teto), y0 = cinta(A[1]) - 0.03, bojo = 1 + (0.035 * Math.sin(PI * Math.min(1, k)) + fora); return [lerp(A[0], B[0], k) * bojo, lerp(y0, yt, k), lerp(A[1], B[1], k)]; };
    const eixo = (y) => (q) => [0, y, Math.max(-h + 0.7, Math.min(h - 0.7, q[2]))], meio = eixo(0.55), pint = [M.gloss, p.cor, D];
    const adesivo = (t0, t1, s0, s1, mat, tint, d = 0.004, n = 4) => pele(b, (t, s) => lataria(t, s, d), passos(t0, t1, Math.max(1, Math.ceil(Math.abs(t1 - t0) * 7))), () => passos(s0, s1, n), meio, mat, tint, 40);
    const vazio = (zc) => { // forro da caixa de roda, virado para dentro, com as duas laterais até o chão do carro
      const hr = F.roda - F.chao, total = 2 * hr + PI * arco, borda = (u) => { // a borda de fora acompanha a lataria, sem deixar fresta
        const d = u * total, a = (d - hr) / arco, [y, z] = d < hr ? [F.chao + d, zc + arco] : d > total - hr ? [F.chao + total - d, zc - arco] : [F.roda + arco * Math.sin(a), zc + arco * Math.cos(a)], t = tDe(z); return [lataria(t, sDe(t, y))[0], y, z];
      };
      b.surface((u, v) => { const [x, y, z] = borda(u); return [lerp(x, w - 0.3, v), y, z]; }, 32, 1, M.matte, PRETO, { dens: 16, flip: true });
    };
    b.box([-w + 0.29, F.chao - 0.03, -h + 0.16], [w - 0.29, 0.66, h - 0.22], M.matte, PRETO, { dens: 12 }); // assoalho e fundo das caixas de roda
    lados((lado) => b.with(lado < 0 ? [T.flip(0)] : [], () => {
      pele(b, lataria, col.map((c) => c[0]), (i) => [...passos(sDe(...col[i]), 1, 9), ...passos(1, 2, 5).slice(1)], meio, ...pint);
      // capô e tampa traseira: do contorno até o meio
      const tampa = (t, r) => { const [x, y, z] = lataria(t, 2); return [x * r, y + 0.045 * (1 - r * r) * smooth(h, h - 0.35, Math.abs(z)), z]; }, chao = (q) => [q[0], 0, q[2]];
      pele(b, tampa, [...passos(0, 2, 12), ...passos(2, tDe(capo - 0.4), 6).slice(1)], () => passos(1, 0, 8), chao, ...pint);
      pele(b, tampa, [...passos(tDe(Math.min(F.vidro + 0.35 - h, -0.5)), 4, 4), ...passos(4, 6, 12).slice(1)], () => passos(1, 0, 8), chao, ...pint);
      // cabine: vidros, colunas e teto
      const pano = (t0, t1, k0, k1, mat, tint) => pele(b, cabine, passos(t0, t1, Math.max(1, Math.ceil((t1 - t0) * 9))), () => passos(k0, k1, 6), eixo(F.cinta), mat, tint, D), fimLado = p.modelo === 'suv' ? 3.86 : 3.7;
      const vidro = [M.black, [0.02, 0.024, 0.028]]; pano(0, 1.4, 0, 0.93, ...vidro); pano(1.4, 2.05, 0, 0.93, M.gloss, p.cor); pano(2.05, 2.92, 0, 0.9, ...vidro); pano(2.92, 3.03, 0, 0.9, M.gloss, PRETO); pano(3.03, fimLado, 0, 0.9, ...vidro); pano(2.05, fimLado, 0.9, 0.93, M.gloss, p.cor); pano(fimLado, 4.65, 0, 0.93, M.gloss, p.cor); pano(4.65, 6, 0, 0.93, ...vidro);
      pele(b, (t, r) => { const [x, y, z] = cabine(t, 0.93 + 0.07 * Math.min(1, r)), q = Math.max(0, r - 1), c = lerp(cab.teto.f, cab.teto.a, 0.5); return [x * (1 - q), y + 0.045 * (1 - (1 - q) ** 2), c + (z - c) * (1 - q * 0.97)]; }, [...passos(0, 2, 14), ...passos(2, 4, 10).slice(1), ...passos(4, 6, 14).slice(1)], () => [...passos(0, 1, 2), ...passos(1, 2, 10).slice(1)], (q) => [q[0] * 0.7, F.alto - 0.5, q[2] * 0.7], ...pint);
      // frente, traseira e frisos
      adesivo(0.78, 1.86, 0.67, 0.89, M.gloss, [0.05, 0.052, 0.056]); adesivo(0.95, 1.7, 0.72, 0.85, M.gloss, [0.6, 0.62, 0.64], 0.007); adesivo(0, 0.66, 0.7, 0.86, M.gloss, PRETO); adesivo(0, 0.8, 0.1, 0.42, M.matte, PRETO); adesivo(4.3, 5.35, 0.68, 0.92, M.gloss, [0.36, 0.012, 0.012]); adesivo(5.0, 6, 0.06, 0.24, M.matte, PRETO);
      const zp = [capo - 0.06, lerp(capo, -h, 0.42), Math.max(eixos[1] + 0.3, 0.98 - h)], risco = (z, s0, s1) => adesivo(tDe(z + 0.003), tDe(z - 0.003), s0, s1, M.matte, PRETO, 0.003, 24);
      risco(zp[0], 0.12, 1.7); risco(zp[1], 0.12, 1.7); risco(zp[2], Math.max(0.12, sDe(tDe(zp[2]), F.roda + arco) + 0.03), 1.7);
      const baixo = tDe(eixos[0] - arco - 0.02); adesivo(baixo, tDe(eixos[1] + arco + 0.02), 0.01, p.modelo === 'suv' ? 0.2 : 0.1, M.matte, PRETO);
      for (const z of [zp[1] + 0.13, zp[2] + 0.13]) { const q = lataria(tDe(z), 0.84); b.box([q[0] - 0.012, q[1] - 0.012, z - 0.085], [q[0] + 0.028, q[1] + 0.014, z + 0.085], M.gloss, p.cor, { r: 0.01 }); }
      const ze = capo - 0.4, ye = cinta(ze) + 0.02; b.box([w - 0.14, ye, ze - 0.03], [w + 0.02, ye + 0.035, ze + 0.03], M.plastic, PRETO, { r: 0.008 }); subdivBox(b, [w - 0.02, ye + 0.01, ze - 0.05], [w + 0.17, ye + 0.15, ze + 0.06], 0.04, M.gloss, p.cor, 8); b.box([w + 0.005, ye + 0.03, ze - 0.053], [w + 0.15, ye + 0.13, ze - 0.049], M.black, [0.1, 0.11, 0.12]);
      if (p.modelo === 'suv') b.tube([[w - 0.31, F.alto - 0.03, capo - F.para - 0.25], [w - 0.31, F.alto + 0.012, capo - F.para - 0.35], [w - 0.31, F.alto + 0.012, F.teto - h + 0.3], [w - 0.31, F.alto - 0.03, F.teto - h + 0.2]], 0.014, 8, M.plastic, PRETO);
      for (const zc of eixos) { vazio(zc); rodaDe(b, w - 0.035, F.roda, zc, p.rodas); }
    }));
    for (const [t, s, y0] of [[0, 1, 0.43], [6, -1, 0.5]]) { const q = lataria(t === 0 ? 0.002 : 5.998, sDe(t, y0 + 0.06)), z = q[2]; b.box([-0.2, y0, z - 0.012], [0.2, y0 + 0.13, z + 0.012], M.paint, [0.7, 0.7, 0.69], { r: 0.004, k: 1 }); caixa(b, -0.196, 0.196, y0 + 0.1, y0 + 0.127, Math.min(z + s * 0.012, z + s * 0.0135), Math.max(z + s * 0.012, z + s * 0.0135), M.paint, [0.03, 0.08, 0.3]); } // placa sem número
  },
});
function rodaDe(b, x, r, z, aro) { // face de fora em x
  b.with([T.move(x, r, z), T.rotZ(-PI / 2)], () => {
    const e = 0.2, a = r * 0.69;
    b.lathe([[a - 0.012, -e], [r - 0.025, -e], [r, -e + 0.03], [r, -0.03], [r - 0.012, -0.008], [r - 0.045, 0], [a, -0.006], [a - 0.004, -0.02]], 40, M.matte, PRETO, { dens: 22 });
    b.lathe([[a - 0.004, -0.012], [a - 0.018, -0.02], [a - 0.026, -0.07], [a - 0.03, -0.09], [0.0005, -0.09]], 40, M.metal, V.mul(aro, 0.35), { dens: 22 });
    b.lathe([[a + 0.002, -0.014], [a - 0.004, -0.006], [a - 0.018, -0.012]], 40, M.metal, aro, { dens: 22 }); b.lathe([[0.062, -0.07], [0.06, -0.03], [0.045, -0.022], [0.0005, -0.02]], 20, M.metal, aro);
    for (let i = 0; i < 5; i++) b.with(T.rotY(i * 2 * PI / 5), () => lados((s) => b.with([T.move(0.04, 0, 0), T.rotY(s * 0.16)], () => b.box([0, -0.055, -0.013], [a - 0.045, -0.026, 0.013], M.metal, aro, { r: 0.006, k: 1 }))));
  });
}

// ---------- vaga e sinalização
const SEGMENTOS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const vaga = peca('Vaga pintada', 'Garagem', { // origem no fundo da vaga; quem chega vem de +z
  campos: { largura: medida('Largura', 2.5, 2.2, 3.8), comprimento: medida('Comprimento', 5, 4.2, 5.5), numero: numero('Número (0 não pinta)', 1, 0, 99, true), cor: cor('Tinta', [0.72, 0.71, 0.68]), batente: liga('Batente das rodas', true) },
  monta(b, p) {
    const w = p.largura / 2, L = p.comprimento, tinta = (x0, x1, z0, z1) => b.quad([x0, 0.004, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], M.paint, p.cor);
    lados((s) => tinta(Math.min(s * w, s * (w - 0.05)), Math.max(s * w, s * (w - 0.05)), 0.02, L)); // a vizinha pinta a outra metade da faixa
    if (p.numero) { const t = 0.055, a = 0.24, h = 0.24, ds = String(p.numero).padStart(2, '0'); [...ds].forEach((d, i) => {
      const x = (i - (ds.length - 1) / 2) * 0.36 - a / 2, z = L - 0.2, q = { a: [0, a, 2 * h - t, 2 * h], d: [0, a, 0, t], g: [t, a - t, h - t / 2, h + t / 2], f: [0, t, h + t / 2, 2 * h - t], e: [0, t, t, h + t / 2], b: [a - t, a, h, 2 * h - t], c: [a - t, a, t, h] };
      for (const k of SEGMENTOS[d]) { const [x0, x1, y0, y1] = q[k]; tinta(x + x0, x + x1, z - y1, z - y0); }
    }); }
    if (p.batente) lados((s) => { const x = s * 0.62; b.with((v) => [v[0], v[1], v[2] + (v[2] > 0.6 ? -1 : 1) * v[1] * 0.35], () => { for (let i = 0; i < 5; i++) b.box([x - 0.275 + i * 0.11, 0, 0.53], [x - 0.165 + i * 0.11, 0.1, 0.67], M.matte, i % 2 ? AMARELO : PRETO, { skip: i === 0 ? '-y+x' : i === 4 ? '-y-x' : '-y-x+x' }); }); });
  },
});
const pilar = peca('Pilar', 'Garagem', {
  campos: { largura: medida('Largura', 0.35, 0.2, 0.8), profundidade: medida('Profundidade', 0.5, 0.2, 1.2), altura: medida('Altura', 2.6, 2.2, 3.5), cor: cor('Concreto', [0.5, 0.49, 0.47]), faixa: cor('Faixa', AMARELO), protecao: liga('Faixa de proteção', true) },
  ocupa: (p) => [[-p.largura / 2, -p.profundidade / 2, p.largura / 2, p.profundidade / 2]],
  monta(b, p) {
    const x = p.largura / 2, z = p.profundidade / 2, y = p.protecao ? 1.12 : 0, bloco = (y0, y1, mat, tint, e = 0) => b.box([-x - e, y0, -z - e], [x + e, y1, z + e], mat, tint, { skip: '-y+y', r: 0 });
    bloco(y, p.altura, M.concrete, p.cor); if (p.protecao) { bloco(0, 0.32, M.concrete, p.cor); for (let i = 0; i < 4; i++) bloco(0.32 + i * 0.2, 0.52 + i * 0.2, M.paint, i % 2 ? PRETO : p.faixa); }
  },
});
const faixa = peca('Faixa pintada na parede', 'Garagem', {
  apoio: 'parede', campos: { largura: medida('Largura', 3, 0.2, 20), altura: medida('Altura', 0.35, 0.05, 1.5), cor: cor('Tinta', 'petroleo') },
  monta: (b, p) => b.box([-p.largura / 2, 0, 0], [p.largura / 2, p.altura, 0.003], M.paint, p.cor, { skip: '-z' }),
});

// ---------- parede e teto
const portao = peca('Portão automático', 'Garagem', {
  campos: { largura: medida('Largura', 4, 2.4, 5.5), altura: medida('Altura', 2.3, 2, 2.8), cor: cor('Pintura', [0.2, 0.21, 0.22]) }, ocupa: (p) => [[-p.largura / 2, 0, p.largura / 2, 0.12]],
  monta(b, p) {
    const w = p.largura / 2, h = p.altura, o = { r: 0.004, k: 1 }, n = Math.round((h - 0.16) / 0.13), d = (h - 0.16) / n;
    lados((s) => caixa(b, s * (w - 0.08), s * w, 0, h, 0, 0.12, M.paint, p.cor, o)); b.box([-w + 0.081, h - 0.12, 0], [w - 0.081, h, 0.119], M.paint, p.cor, o); b.box([-w + 0.081, 0, 0.02], [w - 0.081, h - 0.121, 0.03], M.matte, PRETO);
    for (let i = 0; i < n; i++) b.box([-w + 0.085, 0.03 + i * d, 0.031], [w - 0.085, 0.03 + (i + 1) * d - 0.018, 0.06], M.paint, p.cor, o);
    lados((s) => caixa(b, s * 0.02, s * 0.08, 0.02, h - 0.13, 0.0605, 0.085, M.paint, p.cor, o)); b.box([-0.2, h - 0.115, 0.1195], [0.2, h - 0.01, 0.24], M.plastic, [0.55, 0.55, 0.54], { r: 0.012 });
  },
});
const elevador = peca('Porta de elevador', 'Garagem', {
  campos: { largura: medida('Largura da porta', 0.9, 0.8, 1.2), altura: medida('Altura da porta', 2.1, 2, 2.3), metal: cor('Metal', [0.55, 0.55, 0.55]) },
  monta(b, p) {
    const w = p.largura / 2, h = p.altura, o = { r: 0.003, k: 1 };
    lados((s) => { caixa(b, s * w, s * (w + 0.1), 0, h + 0.1, 0, 0.05, M.inox, p.metal, o); caixa(b, s * 0.002, s * (w - 0.001), 0.012, h, 0, 0.018, M.inox, p.metal, { r: 0.001, k: 1 }); }); b.box([-w + 0.001, h + 0.002, 0], [w - 0.001, h + 0.1, 0.05], M.inox, p.metal, o); b.box([-w, 0, 0], [w, 0.01, 0.05], M.metal, p.metal);
    b.box([w + 0.2, 0.98, 0], [w + 0.3, 1.24, 0.012], M.inox, p.metal, o); for (const y of [1.07, 1.15]) b.with([T.move(w + 0.25, y, 0.012), T.rotX(PI / 2)], () => b.lathe([[0.017, 0], [0.017, 0.005], [0.0005, 0.006]], 20, M.plastic, C.white));
    b.box([-0.11, h + 0.025, 0.0502], [0.11, h + 0.08, 0.054], M.black, PRETO); b.box([-0.012, h + 0.036, 0.0542], [0.012, h + 0.07, 0.0555], M.paint, [0.75, 0.12, 0.05]);
  },
});
const carregador = peca('Carregador de carro elétrico', 'Garagem', {
  apoio: 'parede', campos: { cor: cor('Caixa', C.white), sinal: cor('Luz de sinal', [0.06, 0.5, 0.2]), cabo: cor('Cabo', PRETO) },
  monta(b, p) {
    subdivBox(b, [-0.11, -0.17, 0], [0.11, 0.17, 0.11], 0.03, M.plastic, p.cor, 10); b.box([-0.07, 0.08, 0.108], [0.07, 0.088, 0.1125], M.paint, p.sinal); b.box([-0.055, -0.1, 0.106], [0.055, 0.01, 0.116], M.plastic, PRETO, { r: 0.004 });
    b.tube(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * 6 * PI, r = 0.15; return [r * Math.sin(a) * 0.9, -0.33 - r * Math.cos(a) * 1.25 + 0.0, 0.03 + i / 72 * 0.07]; }), 0.01, 8, M.matte, p.cabo, { caps: true });
    b.box([-0.03, -0.17, 0.0], [0.03, -0.12, 0.14], M.plastic, PRETO, { r: 0.008 }); b.tube(curva([[0, -0.12, 0.1], [0, -0.07, 0.15], [0, -0.05, 0.17]], 8), 0.024, 12, M.plastic, PRETO, { caps: true });
  },
});
const extintor = peca('Extintor', 'Garagem', {
  apoio: 'parede', campos: { cor: cor('Cor', [0.5, 0.02, 0.015]) },
  monta(b, p) {
    b.with(T.move(0, 0, 0.095), () => { b.lathe([[0.0005, 0], [0.07, 0], [0.078, 0.012], [0.078, 0.36], [0.066, 0.4], [0.03, 0.43], [0.02, 0.45]], 28, M.gloss, p.cor); b.lathe([[0.024, 0.45], [0.024, 0.49], [0.0005, 0.495]], 14, M.metal, C.brass); b.box([-0.014, 0.49, -0.03], [0.014, 0.505, 0.1], M.paint, PRETO, { r: 0.004 }); b.box([-0.012, 0.504, -0.028], [0.012, 0.53, 0.004], M.paint, PRETO); b.with([T.move(0, 0.524, -0.02), T.rotX(-0.12)], () => b.box([-0.0125, 0, 0], [0.0125, 0.012, 0.13], M.paint, PRETO, { r: 0.004 })); b.tube(curva([[0.02, 0.47, 0], [0.09, 0.44, 0.01], [0.1, 0.3, 0.02], [0.092, 0.14, 0.02]]), 0.009, 8, M.matte, PRETO, { caps: true }); b.box([-0.05, 0.14, 0.0785], [0.05, 0.28, 0.08], M.paint, C.white); });
    b.box([-0.03, 0.3, 0], [0.03, 0.34, 0.03], M.metal, C.steel); b.box([-0.12, 0.72, 0], [0.12, 0.96, 0.004], M.paint, p.cor, { r: 0.002, k: 1 }); b.box([-0.022, 0.76, 0.0042], [0.022, 0.88, 0.005], M.paint, C.white); b.box([-0.01, 0.885, 0.0042], [0.03, 0.9, 0.005], M.paint, C.white);
  },
});
const camera = peca('Câmera de segurança', 'Garagem', {
  apoio: 'parede', campos: { cor: cor('Cor', C.white) },
  monta(b, p) { b.with(T.rotX(PI / 2), () => b.lathe([[0.045, 0], [0.045, 0.02], [0.0005, 0.022]], 20, M.plastic, p.cor)); b.tube([[0, 0, 0.02], [0, 0, 0.08], [0, -0.03, 0.11]], 0.011, 10, M.plastic, p.cor); b.with([T.move(0, -0.06, 0.13), T.rotX(0.35)], () => { b.box([-0.035, -0.035, -0.06], [0.035, 0.035, 0.12], M.plastic, p.cor, { r: 0.016, k: 3 }); b.with([T.move(0, 0, 0.12), T.rotX(PI / 2)], () => b.lathe([[0.027, 0], [0.027, 0.006], [0.0005, 0.007]], 20, M.black, PRETO)); }); },
});
const linear = peca('Luminária linear', 'Garagem', { // comprida no sentido norte-sul com giro 0
  apoio: 'teto', campos: { comprimento: medida('Comprimento', 1.25, 0.6, 2.4), cor: cor('Corpo', [0.6, 0.6, 0.59]) },
  luz: { nome: 'Garagem', alvo: 'luz da garagem', cor: [1, 0.93, 0.82], forca: 21, brilho: { cor: [1, 0.95, 0.87], forca: 4 } },
  luzes: (p) => [{ type: 'strip', p: [0, -0.081, 0], d: [0, -1, 0], w: 0.07, h: p.comprimento - 0.04, n: 28 }],
  monta(b, p) { const z = p.comprimento / 2; b.box([-0.055, -0.05, -z], [0.055, 0, z], M.paint, p.cor, { r: 0.004, k: 1 }); b.box([-0.04, -0.076, -z + 0.015], [0.04, -0.0505, z - 0.015], M.panel, C.white, { r: 0.012, k: 2 }); },
});

export default { carro, 'vaga-garagem': vaga, pilar, 'portao-garagem': portao, 'porta-elevador': elevador, 'carregador-carro': carregador, extintor, 'camera-seguranca': camera, 'faixa-parede': faixa, 'luminaria-linear': linear };
