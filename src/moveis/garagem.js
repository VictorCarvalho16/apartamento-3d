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
// dentro: a face olha para o centro, como o forro da cabine
function pele(b, fn, ts, linhas, centro, mat, tint, dens, dentro = false) {
  const nu = ts.length - 1, nv = linhas(0).length - 1, n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), e = 1e-3;
  for (let i = 0; i <= nu; i++) { const S = linhas(i); for (let j = 0; j <= nv; j++) {
    const k = j * (nu + 1) + i, t = ts[i], s = S[j], p = fn(t, s); let m = V.norm(V.cross(V.sub(fn(t + e, s), fn(t - e, s)), V.sub(fn(t, s + e), fn(t, s - e))));
    if (V.dot(m, V.sub(p, centro(p))) < 0 !== dentro) m = V.mul(m, -1); P.set(p, k * 3); N.set(m, k * 3); UV.set([p[2], p[1] + p[0]], k * 2);
  } }
  b.emit(nu, nv, P, N, UV, mat, tint, dens);
}
// Medidas da carroceria. Da frente: eixo, capo (até o para-brisa) e para (avanço dele). Da traseira: tras (eixo), vidro (base do vidro) e teto.
// cinta e nariz: altura das janelas e do bico · sobe: quanto a cinta ganha até a traseira · cai: quanto o teto desce na frente e atrás
const FORMAS = {
  hatch: { alto: 1.46, chao: 0.19, cinta: 0.93, sobe: 0.075, nariz: 0.79, roda: 0.318, eixo: 0.8, tras: 0.7, capo: 1.02, para: 0.76, vidro: 0.1, teto: 0.42, cai: [0.045, 0.075], raios: [5, 0.17, 0.026], cara: { quadro: false, focos: [0.3], neblina: true } },
  seda: { alto: 1.43, chao: 0.18, cinta: 0.9, sobe: 0.1, nariz: 0.76, roda: 0.325, eixo: 0.86, tras: 0.98, capo: 1.2, para: 0.8, vidro: 0.5, teto: 1.2, cai: [0.04, 0.085], raios: [10, 0.08, 0.018], cara: { quadro: true, focos: [0.2, 0.46], neblina: false } },
  suv: { alto: 1.64, chao: 0.25, cinta: 1.05, sobe: 0.05, nariz: 0.93, roda: 0.36, eixo: 0.84, tras: 0.8, capo: 1.06, para: 0.66, vidro: 0.12, teto: 0.36, cai: [0.035, 0.05], raios: [5, 0.12, 0.04], cara: { quadro: true, focos: [0.17, 0.4], neblina: true } },
  picape: { alto: 1.6, chao: 0.26, cinta: 1.02, sobe: 0.03, nariz: 0.9, roda: 0.35, eixo: 0.84, tras: 0.92, capo: 1.08, para: 0.68, vidro: 1.62, teto: 1.78, cai: [0.035, 0.02], raios: [6, 0.11, 0.034], cara: { quadro: false, focos: [0.24], neblina: true, barra: true } },
};
// quanto a lataria recua do contorno, de baixo até a quina de cima
const PERFIL = { lado: [0.075, 0.034, 0.014, 0.008, 0.007, 0.012, 0.011, 0, 0.017], frente: [0.08, 0.022, 0.002, 0, 0.004, 0.012, 0.02, 0.03, 0.045], tras: [0.075, 0.03, 0.008, 0, 0.002, 0.018, 0.026, 0.034, 0.055] };
const PERFIS = Object.fromEntries(Object.entries(PERFIL).map(([k, l]) => [k, l.map((v) => [v])]));
const CINZA = [0.05, 0.052, 0.056], CROMO = [0.72, 0.73, 0.74];

const carro = peca('Carro', 'Garagem', { // a frente do carro olha para +z
  campos: { modelo: opcao('Modelo', 'hatch', { hatch: 'Hatch', seda: 'Sedã', suv: 'SUV', picape: 'Picape' }), comprimento: medida('Comprimento', 4.05, 3.7, 4.9), largura: medida('Largura', 1.76, 1.65, 1.9), cor: cor('Pintura', [0.42, 0.055, 0.03]), rodas: cor('Rodas', [0.5, 0.5, 0.51]) },
  ocupa: (p) => [[-p.largura / 2, -p.comprimento / 2, p.largura / 2, p.comprimento / 2]],
  monta(b, p) {
    const F = FORMAS[p.modelo], h = p.comprimento / 2, w = p.largura / 2 - 0.012, D = 30, capo = h - F.capo, eixos = [h - F.eixo, F.tras - h], arco = F.roda + 0.045, alta = p.modelo === 'suv' || p.modelo === 'picape', cacamba = p.modelo === 'picape';
    const corpo = { f: h, a: -h, w, r: 0.3, bf: 0.15, ba: 0.07 }, planta = (t) => contorno(t, corpo), pint = [M.pintura, p.cor, D];
    const cinta = (z) => (z > capo ? F.cinta - (F.cinta - F.nariz) * ((z - capo) / (h - capo)) ** 1.9 : F.cinta + F.sobe * smooth(0, 1, (capo - z) / (h + capo)));
    const recuado = (t, d) => { const o = planta(t), u = planta(t + 1e-3), v = planta(t - 1e-3), dx = u[0] - v[0], dz = u[1] - v[1], l = Math.hypot(dx, dz) || 1; return [o[0] + dz / l * d, o[1] - dx / l * d]; };
    const frente = (t) => 1 - smooth(1.1, 2.05, t), tras = (t) => smooth(3.95, 4.9, t), quina = (t) => 0.055 + 0.055 * frente(t) + 0.02 * tras(t), altura = (t) => cinta(planta(t)[1]) - quina(t) - F.chao;
    const lataria = (t, s, fora = 0) => { // s: 0 embaixo, 1 começo da quina de cima, 2 fim da quina
      const R = quina(t), a = Math.max(0, s - 1) * PI / 2, q = Math.max(0, Math.min(1, s)), y = F.chao + altura(t) * q + R * Math.sin(a), f = frente(t), r = tras(t), c = (l) => spline(PERFIS[l], q)[0];
      const z0 = planta(t)[1], labio = Math.min(...eixos.map((z) => Math.hypot(y - F.roda, z0 - z))), aba = 0.013 * (1 - smooth(arco, arco + 0.13, labio)) * (1 - smooth(0.85, 1.2, s)); // para-lama saltado em volta da roda
      const boca = 0.022 * f * smooth(1.1, 0.8, t) * smooth(0.06, 0.1, q) * smooth(0.46, 0.42, q); // entrada de ar rebaixada
      const [x, z] = recuado(t, c('lado') * (1 - f) * (1 - r) + c('frente') * f + c('tras') * r + R * (1 - Math.cos(a)) + boca - aba - fora); return [x, y, z];
    };
    const tDe = (z) => { let a = 1.5, c = 4.5; for (let i = 0; i < 40; i++) { const m = (a + c) / 2; if (planta(m)[1] > z) a = m; else c = m; } return (a + c) / 2; };
    const sDe = (t, y) => (y - F.chao) / altura(t);
    // colunas da malha: as da roda seguem o arco, e o começo delas sobe com ele
    const col = [...passos(0, 1, 11), ...passos(1, 2, 12).slice(1)].map((t) => [t, F.chao]).filter(([t]) => t < tDe(eixos[0] + arco) - 0.02), reto = (z0, z1, n) => { for (const z of passos(z0, z1, n)) col.push([tDe(z), F.chao]); };
    const roda = (zc) => { for (const a of passos(0, PI, 26)) col.push([tDe(zc + arco * Math.cos(a)), F.roda + arco * Math.sin(a)]); }, g = 0.0015;
    col.push([tDe(eixos[0] + arco + g), F.chao]); roda(eixos[0]); reto(eixos[0] - arco - g, eixos[1] + arco + g, 16); roda(eixos[1]); for (const t of [...passos(tDe(eixos[1] - arco - g), 5, 10), ...passos(5, 6, 8).slice(1)]) col.push([t, F.chao]);
    // cabine: base e teto vistos de cima, ligados por uma parede levemente curva
    const base = { f: capo, a: F.vidro - h, w: w - 0.085, r: 0.15, bf: 0.2, ba: cacamba ? 0.03 : 0.08 }, cima = { f: capo - F.para, a: F.teto - h, w: w - 0.245, r: 0.15, bf: 0.09, ba: cacamba ? 0.02 : 0.05 };
    const zm = lerp(cima.f, cima.a, 0.38), yTeto = (z) => F.alto - 0.045 - (z > zm ? F.cai[0] : F.cai[1]) * ((z - zm) / ((z > zm ? cima.f : cima.a) - zm)) ** 2;
    const cabine = (t, k, fora = 0) => { const A = contorno(t, base), B = contorno(t, cima), y0 = cinta(A[1]) - 0.03, bojo = 0.035 * Math.sin(PI * Math.max(0, Math.min(1, k))), l = Math.hypot(A[0], A[1] - zm) || 1; return [lerp(A[0], B[0], k) * (1 + bojo) + fora * A[0] / l, lerp(y0, yTeto(B[1]), k) + fora * 0.4, lerp(A[1], B[1], k) + (fora + bojo * 0.6) * (A[1] - zm) / l]; };
    const tCab = (z, k) => { let a = 1.3, c = 4.7; for (let i = 0; i < 30; i++) { const m = (a + c) / 2; if (cabine(m, k)[2] > z) a = m; else c = m; } return (a + c) / 2; };
    const eixo = (y) => (q) => [0, y, Math.max(-h + 0.7, Math.min(h - 0.7, q[2]))], meio = eixo(0.55), dentro = eixo(F.cinta);
    const adesivo = (t0, t1, s0, s1, mat, tint, d = 0.004, n = 4, nt = Math.max(1, Math.ceil(Math.abs(t1 - t0) * 9))) => { const f = (v) => (typeof v === 'function' ? v : () => v), a = f(s0), c = f(s1); pele(b, (u, v) => { const t = lerp(t0, t1, u); return lataria(t, lerp(a(u), c(u), v), d); }, passos(0, 1, nt), () => passos(0, 1, n), meio, mat, tint, 26); };
    // pano: pedaço da cabine entre duas bordas, que podem inclinar com a altura
    const pano = (t0, t1, k0, k1, mat, tint, fora = 0, nu = 6, nv = 5) => { const f = (v) => (typeof v === 'function' ? v : () => v), a = f(t0), c = f(t1); pele(b, (u, v) => { const k = lerp(k0, k1, v); return cabine(lerp(a(k), c(k), u), k, fora); }, passos(0, 1, nu), () => passos(0, 1, nv), dentro, mat, tint, 22); };
    // ponto do para-brisa na distância x do meio do carro
    const frontal = (x, k, fora) => { const m = lerp(base.w - base.r, cima.w - cima.r, k) * (1 + 0.035 * Math.sin(PI * k)); return cabine(x / m, k, fora); };
    const vazio = (zc) => { // forro da caixa de roda, virado para dentro, com as duas laterais até o chão do carro
      const hr = F.roda - F.chao, total = 2 * hr + PI * arco, borda = (u) => { // a borda de fora acompanha a lataria, sem deixar fresta
        const d = u * total, a = (d - hr) / arco, [y, z] = d < hr ? [F.chao + d, zc + arco] : d > total - hr ? [F.chao + total - d, zc - arco] : [F.roda + arco * Math.sin(a), zc + arco * Math.cos(a)], t = tDe(z); return [lataria(t, sDe(t, y))[0], y, z];
      };
      b.surface((u, v) => { const [x, y, z] = borda(u); return [lerp(x, w - 0.3, v), y, z]; }, 32, 1, M.matte, PRETO, { dens: 16, flip: true });
      if (alta) b.surface((u, v) => { const r = arco - 0.008 + v * 0.062, d = u * total, a = Math.max(0, Math.min(PI, (d - hr) / arco)), z = zc + r * Math.cos(a), y = d < hr ? F.chao + d : d > total - hr ? F.chao + total - d : F.roda + r * Math.sin(a), t = tDe(z); return [lataria(t, sDe(t, y), 0.009 * Math.sin(PI * Math.min(1, 0.35 + v * 0.65)))[0], y, z]; }, 28, 3, M.plastic, PRETO, { dens: 22 }); // moldura de plástico
    };
    // peça redonda (lente, emblema) assentada na lataria: em t e s, com o eixo do torno para fora
    const cravar = (t, s, d, fn) => { const o = lataria(t, s, d), X = V.norm(V.sub(lataria(t + 0.02, s, d), lataria(t - 0.02, s, d))), Y0 = V.sub(lataria(t, s + 0.03, d), lataria(t, s - 0.03, d)), n = V.norm(V.cross(X, Y0)), Z = V.cross(X, n), g = (v) => V.add(V.mul(X, v[0]), V.add(V.mul(n, v[1]), V.mul(Z, v[2]))), f = (v) => V.add(o, g(v)); f.n = g; b.with(f, fn); };

    b.box([-w + 0.29, F.chao - 0.03, -h + 0.16], [w - 0.29, Math.max(0.66, F.roda + arco + 0.02), h - 0.24], M.matte, PRETO, { dens: 12 }); // assoalho e fundo das caixas de roda
    // divisões das portas
    const z1 = capo - 0.1, z2 = cacamba ? cima.a + 0.06 : lerp(cima.f, cima.a, p.modelo === 'seda' ? 0.44 : 0.5), z3 = Math.max(eixos[1] + (p.modelo === 'seda' ? 0.22 : 0.3), F.vidro - h + 0.2), fimVidro = cacamba ? (k) => tCab(z2 + 0.03, k) : () => ({ hatch: 3.6, seda: 3.76, suv: 4.12 })[p.modelo];
    lados((lado) => b.with(lado < 0 ? [T.flip(0)] : [], () => {
      pele(b, lataria, col.map((c) => c[0]), (i) => [...passos(sDe(...col[i]), 1, 11), ...passos(1, 2, 5).slice(1)], meio, ...pint);
      // fundo: fecha o vão entre a saia e o assoalho, senão o chão enxerga o verso da lataria
      for (const [t0, t1, n] of [[0, tDe(eixos[0] + arco + g), 16], [tDe(eixos[0] - arco - g), tDe(eixos[1] + arco + g), 8], [tDe(eixos[1] - arco - g), 6, 16]]) pele(b, (u, v) => { const q = lataria(lerp(t0, t1, u), 0); return [lerp(q[0], Math.min(q[0], w - 0.3), v), q[1], lerp(q[2], Math.max(-h + 0.17, Math.min(h - 0.25, q[2])), v)]; }, passos(0, 1, n), () => [0, 1], meio, M.matte, PRETO, 12);
      // capô e tampa traseira: r vai do meio (0) à borda (1) e v, da ponta do carro até perto da cabine
      const chao = (q) => [q[0], 0, q[2]], tampo = (ponta, canto, zf, alto, vinco) => { // ponta: t no meio do carro; canto: t onde a borda vira lateral
        const E = lataria(canto, 2), tf = tDe(zf), Lz = E[2] - zf, tx = (x) => { let a = ponta, c = canto; for (let i = 0; i < 24; i++) { const m = (a + c) / 2; if (lataria(m, 2)[0] < x) a = m; else c = m; } return (a + c) / 2; };
        return (r, v, d = 0) => { const L = lataria(lerp(canto, tf, v), 2), q = Math.min(1, Math.abs(r)), P = lataria(tx(q * E[0]), 2), k = (E[2] - L[2]) / Lz; return [r * L[0], P[1] + L[1] - E[1] + d + smooth(0, 0.3, v) * (alto * (1 - q * q) + vinco * smooth(0.8, 0.6, q)), lerp(P[2], zf, k)]; };
      };
      const rs = [0, 0.2, 0.4, 0.55, 0.62, 0.68, 0.74, 0.8, 0.88, 1], vs = [0, 0.03, 0.07, 0.13, 0.21, 0.31, 0.45, 0.6, 0.8, 1], capuz = tampo(0, 1.5, capo - 0.34, 0.035, 0.012), mala = tampo(6, 4.5, cacamba ? cima.a + 0.05 : Math.min(F.vidro + 0.35 - h, -0.5), 0.03, 0);
      pele(b, capuz, rs, () => vs, chao, ...pint);
      if (cacamba) { pele(b, mala, [0.97, 1], () => vs, chao, ...pint); pele(b, (r, v) => { const q = mala(r, lerp(0.035, 1, v)); return [q[0], q[1] + 0.012 * smooth(1, 0.92, r) + 0.006 * smooth(0.06, 0, Math.abs((v * 4) % 1 - 0.5)), q[2]]; }, [0, 0.45, 0.88, 0.95, 0.985], () => passos(0, 1, 32), chao, M.borracha, [0.03, 0.03, 0.032], 22); } // capota marítima sobre a caçamba
      else pele(b, mala, [0, 0.3, 0.6, 0.85, 1], () => vs, chao, ...pint);
      // cabine: uma casca de vidro com película, com colunas, molduras e teto por cima
      const vidro = (t0, t1, filme, n) => pele(b, (u, v) => cabine(lerp(t0, t1, u), lerp(0, 0.98, v), 0), passos(0, 1, n), () => passos(0, 1, 8), dentro, M.vidroCurvo, [filme, 0, 0], 2); vidro(0, 1.5, 0.18, 12); vidro(1.5, 4.5, 0.42, 16); vidro(4.5, 6, 0.5, 10);
      const lata = (t0, t1, k0, k1, nu, nv, d = 0.007) => pano(t0, t1, k0, k1, M.pintura, p.cor, d, nu, nv), preto = (t0, t1, k0, k1, nu = 3, nv = 5, d = 0.004) => pano(t0, t1, k0, k1, M.plastic, PRETO, d, nu, nv);
      lata(1.32, 1.8, 0, 0.93, 6, 6); lata(0, 6, 0.93, 1, 44, 2); if (alta && !cacamba) preto(4.12, 4.55, 0, 0.93, 5, 6, 0.007); else lata(fimVidro, 4.62, 0, 0.93, 12, 7); // colunas e canaleta
      preto(0, 1.32, 0, 0.055, 9, 1); preto(1.16, 1.32, 0.05, 0.93, 2); preto(0, 1.2, 0.9, 0.93, 9, 1); preto(1.8, 1.9, 0, 0.93, 1); preto(1.8, fimVidro, 0, 0.07, 14, 1, 0.006); preto(1.8, fimVidro, 0.895, 0.93, 14, 1); preto(4.62, 4.74, 0, 0.93, 2); preto(4.62, 6, 0, 0.08, 9, 1); preto(4.62, 6, 0.88, 0.93, 9, 1);
      if (!cacamba) preto((k) => tCab(z2 + 0.045, k), (k) => tCab(z2 - 0.045, k), 0.05, 0.92, 2, 5); preto((k) => fimVidro(k) - (cacamba ? 0.14 : 0.09), fimVidro, 0.05, 0.92, 2, 5); if (p.modelo !== 'hatch') pano(1.82, fimVidro, 0.045, 0.075, M.cromo, CROMO, 0.009, 14, 1);
      // interior: forro e colunas por dentro, portas, assoalho, painel, volante e bancos
      const FORRO = [0.3, 0.29, 0.27], ESCURO = [0.035, 0.035, 0.037], TECIDO = [0.06, 0.061, 0.065], yp = Math.max(0.66, F.roda + arco + 0.02) + 0.004, cima0 = (q) => [q[0], 0, q[2]];
      const avesso = (t0, t1, k0, k1, tint, nu, nv) => { const g = (v) => (typeof v === 'function' ? v : () => v), a = g(t0), c = g(t1); pele(b, (u, v) => { const k = lerp(k0, k1, v); return cabine(lerp(a(k), c(k), u), k, -0.012); }, passos(0, 1, nu), () => passos(0, 1, nv), dentro, M.matte, tint, 12, true); };
      const encolhe = (t, e) => { const A = contorno(t, base); return [A[0] * e, zm + (A[1] - zm) * e, A[1]]; };
      avesso(0, 6, 0.9, 0.99, FORRO, 40, 1); avesso(0, 6, 0, 0.06, ESCURO, 40, 1); avesso(1.32, 1.9, 0.05, 0.92, FORRO, 5, 5); avesso((k) => fimVidro(k) - 0.12, 4.74, 0.05, 0.92, FORRO, 8, 5); if (!cacamba) avesso((k) => tCab(z2 + 0.045, k), (k) => tCab(z2 - 0.045, k), 0.05, 0.92, FORRO, 2, 5);
      pele(b, (t, v) => { const [x, z, z0] = encolhe(t, 0.985); return [x, lerp(yp, cinta(z0) - 0.02, v), z]; }, passos(0, 6, 44), () => passos(0, 1, 2), dentro, M.plastic, ESCURO, 12, true);
      pele(b, (t, v) => { const [x, z] = encolhe(t, 0.985 * Math.max(0.01, v)); return [x, yp, z]; }, passos(0, 6, 24), () => passos(0, 1, 2), cima0, M.matte, ESCURO, 8);
      const yd = cinta(capo), perfil = [[0.02, -0.01], [0.17, 0.05], [0.3, 0.064], [0.42, 0.066], [0.465, 0.045], [0.475, 0], [0.48, yp - yd]];
      b.surface((u, v) => { const x = u * (base.w - 0.05), n = perfil.length - 1, i = Math.min(n - 1, Math.floor(v * n + 1e-9)), g = v * n - i, [d, y] = [0, 1].map((c) => lerp(perfil[i][c], perfil[i + 1][c], g)); return [x, yd + y, capo - base.bf * (x / base.w) ** 2 * (1 - v) - d]; }, 10, perfil.length - 1, M.plastic, ESCURO, { dens: 20, eps: 0.03 });
      caixa(b, 0, 0.115, yd + 0.04, yd + 0.165, capo - 0.455, capo - 0.44, M.black, [0.012, 0.014, 0.018], { r: 0.004, k: 1, skip: '-x' });
      if (lado > 0) b.with([T.move(0.36, yd + 0.035, capo - 0.57), T.rotX(-0.42)], () => { // volante
        b.tube(passos(0, 2 * PI, 28).map((a) => [0.178 * Math.cos(a), 0.178 * Math.sin(a), 0]), 0.0135, 8, M.plastic, PRETO); subdivBox(b, [-0.062, -0.05, -0.012], [0.062, 0.045, 0.03], 0.018, M.plastic, PRETO, 6);
        for (const a of [0, PI, -PI / 2]) b.tube([[0.05 * Math.cos(a), 0.05 * Math.sin(a), 0.01], [0.17 * Math.cos(a), 0.17 * Math.sin(a), 0]], 0.012, 6, M.plastic, PRETO); });
      const banco = (x, z, larg, n) => { const alto = F.alto - 0.34 - yp; b.with([T.move(x, yp, z), T.rotX(-0.2)], () => { subdivBox(b, [-larg, 0, -0.05], [larg, alto, 0.06], 0.045, M.uphol, TECIDO, 10); for (const k of n) { for (const s of [-1, 1]) b.tube([[k + s * 0.05, alto - 0.03, 0], [k + s * 0.05, alto + 0.07, 0]], 0.006, 6, M.metal, [0.4, 0.4, 0.4]); subdivBox(b, [k - 0.125, alto + 0.035, -0.045], [k + 0.125, alto + 0.19, 0.045], 0.04, M.uphol, TECIDO, 8); } }); };
      banco(0.36, z2 + 0.16, 0.235, [0]);
      if (!cacamba) { const zr = eixos[1] + 0.16, l = (base.w - 0.1) / 2; banco(l, zr, l, [0.36 - l]);
        const tz = tDe(zr - 0.1); pele(b, (u, v) => { const [x, z, z0] = encolhe(lerp(tz, 6, u), 0.92); return [x, cinta(z0) + 0.05, lerp(Math.min(z, zr - 0.1), zr - 0.1, v)]; }, passos(0, 1, 16), () => passos(0, 1, 2), cima0, M.matte, ESCURO, 12); } // tampão do porta-malas
      const teto = (t, r) => { const q = Math.max(0, r - 1), c = lerp(cima.f, cima.a, 0.5), [x, y, z] = cabine(t, 1, 0.007), zn = c + (z - c) * (1 - q * 0.97); return [x * (1 - q), y - yTeto(contorno(t, cima)[1]) + yTeto(zn) + 0.045 * (1 - (1 - q) ** 2), zn]; }; pele(b, teto, [...passos(0, 2, 16), ...passos(2, 4, 10).slice(1), ...passos(4, 6, 16).slice(1)], () => passos(1, 2, 10), (q) => [q[0] * 0.7, F.alto - 0.6, q[2] * 0.7], ...pint);
      pele(b, (t, r) => { const [x, y, z] = teto(t, r); return [x, y - 0.022, z]; }, passos(0, 6, 24), () => passos(1, 2, 4), (q) => [q[0] * 0.7, F.alto - 0.6, q[2] * 0.7], M.matte, FORRO, 10, true);
      b.tube(passos(0.1, 0.62, 6).map((x) => frontal(x, 0.045 + 0.05 * (x - 0.1), 0.012)), 0.006, 6, M.matte, PRETO); // limpador
      // farol: caixa preta brilhante, dois projetores e uma lâmina de luz
      const fb = (u) => (alta ? 0.78 : 0.8) + 0.1 * u + 0.1 * u * u, fc = (u) => 1.06 + 0.2 * u + 0.08 * u * u, tf = [0.68, 1.78], farol = (x) => lerp(tf[0], tf[1], x);
      adesivo(...tf, (u) => fb(u) - 0.035, (u) => fc(u) + 0.035, M.matte, PRETO, 0.0015, 4, 14); adesivo(...tf, fb, fc, M.black, [0.03, 0.032, 0.035], 0.004, 6, 14); adesivo(farol(0.04), farol(0.95), (u) => fc(0.04 + u * 0.91) - 0.055, (u) => fc(0.04 + u * 0.91) - 0.02, M.louca, [0.86, 0.87, 0.88], 0.007, 1, 12); adesivo(farol(0.05), farol(0.6), (u) => fb(0.05 + u * 0.55) + 0.02, (u) => fb(0.05 + u * 0.55) + 0.045, M.cromo, CROMO, 0.006, 1, 7);
      for (const x of F.cara.focos) cravar(farol(x), (fb(x) + fc(x)) / 2 - 0.02, 0.003, () => { const r = F.cara.focos[1] ? 0.034 : 0.042; b.lathe([[r + 0.008, 0], [r + 0.007, 0.007], [r, 0.008], [r - 0.004, 0.003]], 20, M.cromo, CROMO, { dens: 20 }); b.lathe([[r - 0.003, 0.003], [r * 0.75, 0.011], [r * 0.4, 0.016], [0.0005, 0.018]], 18, M.louca, [0.2, 0.22, 0.25], { dens: 20, crease: 2 }); });
      // grade com lâminas, entrada de ar com colmeia, farol de neblina e bico
      const gb = alta ? 0.66 : 0.8, gc = alta ? 1.1 : 1.04; adesivo(0, 0.64, gb, gc, M.matte, [0.012, 0.012, 0.013], 0.002, 4, 7); for (const k of passos(0.12, 0.88, alta ? 5 : 3)) adesivo(0, 0.63, lerp(gb, gc, k) - 0.014, lerp(gb, gc, k) + 0.014, M.gloss, PRETO, 0.012, 1, 7);
      b.tube([...passos(0, 0.65, 8).map((t) => lataria(t, gb, 0.006)), ...passos(gb, gc, 4).slice(1, -1).map((s) => lataria(0.65, s, 0.006)), ...passos(0.65, 0, 8).map((t) => lataria(t, gc, 0.006))], 0.006, 6, F.cara.quadro ? M.cromo : M.gloss, F.cara.quadro ? CROMO : PRETO, { dens: 20 }); if (F.cara.barra) adesivo(0, 0.62, 0.84, 0.92, M.pintura, p.cor, 0.018, 2, 7); cravar(0, (gb + gc) / 2, F.cara.barra ? 0.018 : 0.012, () => b.with((v) => [v[0] * 1.5, v[1], v[2]], () => b.lathe([[0.031, 0], [0.03, 0.007], [0.022, 0.009], [0.0005, 0.008]], 22, M.cromo, CROMO, { dens: 20 })));
      adesivo(0, 0.86, 0.08, 0.42, M.matte, [0.012, 0.012, 0.013], 0.002, 5, 9); for (const s of [0.16, 0.25, 0.34]) adesivo(0, 0.82, s - 0.012, s + 0.012, M.plastic, PRETO, 0.009, 1, 8); adesivo(0, Math.min(1.75, tDe(eixos[0] + arco) - 0.03), 0.0, 0.055, M.plastic, PRETO, 0.007, 2, 14);
      adesivo(1.02, 1.5, (u) => 0.16 + 0.05 * u, (u) => 0.42 - 0.05 * u, M.plastic, PRETO, 0.003, 3, 5); if (F.cara.neblina) cravar(1.22, 0.29, 0.004, () => { b.lathe([[0.034, 0], [0.033, 0.008], [0.026, 0.007]], 18, M.cromo, CROMO, { dens: 20 }); b.lathe([[0.027, 0.006], [0.0005, 0.013]], 16, M.louca, [0.5, 0.52, 0.55], { dens: 20 }); }); else adesivo(1.08, 1.46, 0.35, 0.375, M.louca, [0.86, 0.87, 0.88], 0.006, 1, 5);
      // traseira: lanterna em volta do canto, refletor, para-choque e escapamento
      const la = cacamba ? [4.45, 5.2, 0.5, 0.98] : p.modelo === 'suv' ? [4.35, 5.62, 0.74, 0.98] : [4.3, 5.42, 0.68, 0.98]; adesivo(la[0], la[1], la[2] - 0.02, la[3] + 0.02, M.matte, PRETO, 0.0015, 3, 10); adesivo(la[0], la[1], la[2], la[3], M.black, [0.17, 0.006, 0.006], 0.004, 4, 10); adesivo(la[0] + 0.1, la[1] - 0.08, lerp(la[2], la[3], 0.6), lerp(la[2], la[3], 0.82), M.louca, [0.55, 0.02, 0.015], 0.007, 1, 9); adesivo(la[1] - 0.42, la[1] - 0.08, lerp(la[2], la[3], 0.14), lerp(la[2], la[3], 0.36), M.louca, [0.6, 0.6, 0.6], 0.007, 1, 3);
      adesivo(4.7, 6, 0.0, 0.2, M.plastic, PRETO, 0.006, 3, 11); adesivo(4.85, 5.25, 0.24, 0.28, M.louca, [0.4, 0.015, 0.012], 0.005, 1, 3); adesivo(4.95, 6, 0.462, 0.474, M.matte, PRETO, 0.002, 1, 9); if (lado > 0) { const [x, , z] = lataria(5.45, 0.02); b.tube([[x, F.chao + 0.01, z + 0.2], [x, F.chao + 0.005, z - 0.005]], 0.028, 14, M.cromo, CROMO, { caps: true }); }
      // frestas de portas, capô e para-choques
      const risco = (z, s0, s1, dz = 0) => pele(b, (u, v) => { const s = lerp(s0, s1, v); return lataria(tDe(z + (0.5 - u) * 0.006 + dz * Math.max(0, 0.42 - s)), s, 0.004); }, [0, 1], () => passos(0, 1, 22), meio, M.matte, PRETO, 30);
      risco(z1, 0.12, 1.85, -0.16); risco(z2, 0.12, 1.85); if (!cacamba) risco(z3, Math.max(0.12, sDe(tDe(z3), F.roda + arco) + 0.02), 1.85); adesivo(1.2, tDe(eixos[0] + arco) - 0.02, 0.56, 0.572, M.matte, PRETO, 0.0025, 1, 5);
      pele(b, (u, v) => capuz(0.884 - u * 0.008, v, 0.0025), [0, 1], () => vs.filter((v) => v >= 0.07), chao, M.matte, PRETO, 30); pele(b, (r, v) => capuz(r, 0.07 + v * 0.008, 0.0015), rs.filter((r) => r <= 0.88), () => [0, 1], chao, M.matte, PRETO, 30);
      const baixo = tDe(eixos[0] - arco - 0.02); adesivo(baixo, tDe(eixos[1] + arco + 0.02), 0, alta ? 0.2 : 0.09, M.plastic, PRETO, 0.007, 3, 10);
      for (const z of cacamba ? [z2 + 0.17] : [z2 + 0.15, z3 + 0.15]) { const s = 0.86, q = lataria(tDe(z), s); pele(b, (u, v) => { const a = u * 2 * PI, zc = z + 0.05 * v * Math.cos(a), sc = s - 0.03 + 0.04 * v * Math.sin(a); return lataria(tDe(zc), sc, 0.002); }, passos(0, 1, 14), () => [0.02, 1], meio, M.matte, V.mul(p.cor, 0.4), 30); b.box([q[0] + 0.012, q[1] - 0.011, z - 0.09], [q[0] + 0.028, q[1] + 0.012, z + 0.09], M.pintura, p.cor, { r: 0.008, k: 2 }); for (const s of [-1, 1]) b.box([q[0] - 0.004, q[1] - 0.009, z + s * 0.078 - 0.01], [q[0] + 0.02, q[1] + 0.01, z + s * 0.078 + 0.01], M.pintura, p.cor, { r: 0.004, k: 1 }); }
      // retrovisor
      { const [x, y, z] = cabine(1.95, 0.1, 0.006); b.tube([[x - 0.02, y - 0.015, z], [x + 0.04, y + 0.005, z], [x + 0.08, y + 0.03, z]], 0.016, 8, M.plastic, PRETO); b.with([T.move(x + 0.13, y + 0.065, z), (v) => [v[0], v[1] * (1 - 0.9 * Math.max(0, v[0])), v[2] - 0.35 * v[0] * (v[2] > 0 ? 1.4 : 0.35)]], () => { subdivBox(b, [-0.09, -0.052, -0.045], [0.09, 0.062, 0.055], 0.042, M.pintura, p.cor, 7); b.box([-0.082, -0.058, -0.04], [0.082, -0.034, 0.05], M.plastic, PRETO, { r: 0.012 }); b.box([-0.075, -0.042, -0.049], [0.075, 0.05, -0.043], M.cromo, [0.4, 0.42, 0.44], { r: 0.002, k: 1 }); }); }
      if (p.modelo === 'suv') b.tube(passos(0, 1, 14).map((u) => { const z = lerp(cima.f - 0.16, cima.a + 0.12, u); return [cima.w - 0.06, yTeto(z) + 0.01 + 0.042 * Math.min(1, 9 * u, 9 * (1 - u)), z]; }), 0.013, 8, M.metal, [0.45, 0.45, 0.46]);
      for (const zc of eixos) { vazio(zc); rodaDe(b, w - 0.022, F.roda, zc, p.rodas, F.raios); }
    }));
    if (!cacamba) { const z = cima.a + 0.16, y = yTeto(z) + 0.04; b.surface((u, v) => { const l = 1 - v, a = u * 2 * PI; return [0.018 * l * Math.cos(a), y + 0.055 * v, z + 0.075 * l * Math.sin(a) - 0.05 * v]; }, 14, 5, M.pintura, p.cor, { flip: true }); } // antena
    for (const [t, s, y0] of [[0, 1, F.chao + altura(0) * 0.46], [6, -1, cacamba ? 0.42 : F.chao + altura(6) * (p.modelo === 'seda' ? 0.7 : 0.52)]]) { // placa sem número real: só zeros
      const z = lataria(t === 0 ? 0.002 : 5.998, sDe(t, y0 + 0.06))[2] + s * 0.004, frenteDe = (d) => [Math.min(z, z + s * d), Math.max(z, z + s * d)], c = (x0, x1, y, y1, d, tint) => { const [a, e] = frenteDe(d); caixa(b, x0, x1, y0 + y, y0 + y1, a, e, M.paint, tint, { skip: s > 0 ? '-z' : '+z' }); };
      b.box([-0.205, y0 - 0.005, Math.min(z - s * 0.03, z + s * 0.004)], [0.205, y0 + 0.135, Math.max(z - s * 0.03, z + s * 0.004)], M.plastic, PRETO, { r: 0.003, k: 1 }); c(-0.2, 0.2, 0, 0.13, 0.008, [0.7, 0.7, 0.69]); c(-0.198, 0.198, 0.102, 0.128, 0.0095, [0.03, 0.08, 0.3]);
      for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.052 + (i > 2 ? 0.008 : -0.008), l = 0.007; c(x - 0.018, x - 0.018 + l, 0.018, 0.09, 0.0095, PRETO); c(x + 0.018 - l, x + 0.018, 0.018, 0.09, 0.0095, PRETO); c(x - 0.011, x + 0.011, 0.018, 0.018 + l, 0.0095, PRETO); c(x - 0.011, x + 0.011, 0.09 - l, 0.09, 0.0095, PRETO); }
    }
  },
});
function rodaDe(b, x, r, z, aro, [n, abre, grosso]) { // face de fora em x; n raios duplos, separados por "abre" e com largura "grosso"
  b.with([T.move(x, r, z), T.rotZ(-PI / 2)], () => {
    const e = 0.205, a = r * 0.7, fosco = V.mul(aro, 0.3), o = { dens: 18 }, contato = (v) => [Math.min(v[0], r - 0.001), v[1], v[2]]; // o pneu assenta no chão
    b.with(contato, () => b.lathe([[a - 0.012, -e], [r - 0.04, -e - 0.004], [r - 0.012, -e + 0.012], [r, -e + 0.035], [r, -0.135], [r - 0.007, -0.133], [r - 0.007, -0.123], [r, -0.121], [r, -0.09], [r - 0.007, -0.088], [r - 0.007, -0.078], [r, -0.076], [r, -0.035], [r - 0.012, -0.012], [r - 0.032, -0.001], [r - 0.036, -0.004], [r - 0.055, 0.001], [a + 0.012, -0.007], [a + 0.004, -0.016]], 36, M.borracha, PRETO, { ...o, crease: 0.9 }));
    b.lathe([[a - 0.006, -0.012], [a - 0.02, -0.03], [a - 0.012, -e + 0.01]], 36, M.metal, fosco, o); b.lathe([[a + 0.005, -0.02], [a + 0.006, -0.012], [a + 0.004, -0.006], [a - 0.02, -0.014], [a - 0.03, -0.026]], 36, M.cromo, aro, { ...o, crease: 2 }); // calota e borda polida: a ordem dos pontos decide para que lado a face olha
    b.lathe([[a - 0.012, -0.15], [0.0005, -0.15]], 24, M.matte, [0.01, 0.01, 0.011], o); b.lathe([[a - 0.05, -0.115], [a - 0.05, -0.1], [0.07, -0.1], [0.065, -0.085], [0.0005, -0.085]], 36, M.inox, [0.42, 0.42, 0.43], o); // fundo e disco de freio
    b.with(T.rotY(0.9), () => b.box([a - 0.075, -0.13, -0.055], [a - 0.022, -0.07, 0.055], M.plastic, [0.09, 0.09, 0.095], { r: 0.01, k: 1, dens: 18 }));
    b.lathe([[0.064, -0.07], [0.062, -0.034], [0.05, -0.024], [0.034, -0.026]], 24, M.metal, aro, o); b.lathe([[0.033, -0.027], [0.029, -0.018], [0.0005, -0.016]], 20, M.plastic, CINZA, o);
    for (let i = 0; i < n; i++) b.with(T.rotY(i * 2 * PI / n), () => { lados((s) => b.surface((u, v) => { // raio: arco baixo, mais largo na borda
      const g = u * 2 - 1, l = lerp(0.045, a - 0.016, v), q = grosso * (0.75 + 0.35 * v) / 2, c = s * abre * l * (0.55 + 0.45 * v); return [l, -0.03 + 0.017 * v * v - 0.02 * Math.abs(g) ** 4 - 0.01 * Math.sin(PI * v), c + g * q];
    }, 6, 4, M.metal, aro, { dens: 18 })); if (n < 7) b.with(T.move(0.045, -0.028, 0), () => b.lathe([[0.0075, -0.01], [0.007, 0.001], [0.0005, 0.002]], 8, M.metal, fosco, o)); });
  });
}

// ---------- vaga e sinalização
// Algarismos de estêncil: traços em um quadro de 1 × 1, com o y para cima. arco: centro, raios e ângulos de início e fim, em quartos de volta.
const arco = (x, y, rx, ry, a0, a1, n = 10) => passos(a0, a1, n).map((a) => [x + rx * Math.cos(a * PI / 2), y + ry * Math.sin(a * PI / 2)]);
const ALGARISMOS = [[arco(0.5, 0.5, 0.42, 0.5, 0, 4, 28)], [[[0.22, 0.8], [0.56, 1]], [[0.56, 1], [0.56, 0]]], [[...arco(0.5, 0.7, 0.4, 0.3, 1.9, -0.5, 14), [0.08, 0]], [[0.08, 0], [0.94, 0]]], [arco(0.46, 0.75, 0.38, 0.25, 1.8, -1, 14), arco(0.46, 0.25, 0.44, 0.25, 1, -1.8, 14)], [[[0.7, 0], [0.7, 1]], [[0.7, 1], [0.02, 0.28]], [[0.02, 0.28], [1, 0.28]]],
  [[[0.88, 1], [0.18, 1]], [[0.18, 1], [0.12, 0.55]], arco(0.46, 0.32, 0.45, 0.32, 1.7, -1.7, 18)], [arco(0.5, 0.3, 0.42, 0.3, 0, 4, 24), [[0.09, 0.34], [0.2, 0.68], [0.42, 0.9], [0.74, 1]]], [[[0.06, 1], [0.94, 1]], [[0.94, 1], [0.36, 0]]], [arco(0.5, 0.75, 0.36, 0.25, 0, 4, 20), arco(0.5, 0.26, 0.42, 0.26, 0, 4, 22)], [arco(0.5, 0.7, 0.42, 0.3, 0, 4, 24), [[0.91, 0.66], [0.8, 0.32], [0.58, 0.1], [0.26, 0]]]];
// escreve um número com faixas de largura t; por(x, y) leva do quadro do texto (centrado em x, y de 0 a alto) para o lugar
function escrever(b, texto, larg, alto, t, por, mat, tint) {
  const passo = larg + t * 1.9; [...texto].forEach((d, i) => { const x0 = (i - (texto.length - 1) / 2) * passo - larg / 2; for (const l of ALGARISMOS[d]) {
    const P = l.map(([x, y]) => [x0 + x * larg, t / 2 + y * (alto - t)]), n = P.length - 1, reta = n === 1, dir = (k) => { const a = P[Math.max(0, k - 1)], c = P[Math.min(n, k + 1)], q = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[0] - a[0]) / q, (c[1] - a[1]) / q]; };
    b.surface((u, v) => { const k = Math.min(n - 1, Math.floor(u * n)), f = u * n - k, p = [0, 1].map((c) => lerp(P[k][c], P[k + 1][c], f)), a = dir(k), c = dir(k + 1), g = [0, 1].map((q) => lerp(a[q], c[q], f)), s = (v - 0.5) * t, e = reta ? (u - 0.5) * t * 0.98 : 0; return por(p[0] - g[1] * s + g[0] * e, p[1] + g[0] * s + g[1] * e); }, n, 1, mat, tint, { dens: 20 });
  } });
}
const vaga = peca('Vaga pintada', 'Garagem', { // origem no fundo da vaga; quem chega vem de +z
  campos: { largura: medida('Largura', 2.5, 2.2, 3.8), comprimento: medida('Comprimento', 5, 4.2, 5.5), numero: numero('Número (0 não pinta)', 1, 0, 99, true), cor: cor('Tinta', [0.72, 0.71, 0.68]), batente: liga('Batente das rodas', true), entrada: liga('Número no chão da entrada, fora da vaga', false), placa: liga('Número também na parede do fundo', false) },
  monta(b, p) {
    const w = p.largura / 2, L = p.comprimento, tinta = (x0, x1, z0, z1) => b.quad([x0, 0.004, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], M.paint, p.cor);
    lados((s) => tinta(Math.min(s * w, s * (w - 0.05)), Math.max(s * w, s * (w - 0.05)), 0.02, L)); // a vizinha pinta a outra metade da faixa
    const texto = String(p.numero).padStart(2, '0'), z = p.entrada ? L + 0.78 : L - 0.2; if (p.numero) escrever(b, texto, 0.26, p.entrada ? 0.6 : 0.48, 0.075, (x, y) => [x, 0.004, z - y], M.paint, p.cor);
    if (p.numero && p.placa) escrever(b, texto, 0.13, 0.24, 0.036, (x, y) => [x, 1.78 + y, 0.004], M.paint, PRETO); // pintado direto na parede
    if (p.batente) lados((s) => { const x = s * 0.62; b.with((v) => [v[0], v[1], v[2] + (v[2] > 0.6 ? -1 : 1) * v[1] * 0.35], () => { for (let i = 0; i < 5; i++) b.box([x - 0.275 + i * 0.11, 0, 0.53], [x - 0.165 + i * 0.11, 0.1, 0.67], M.borracha, i % 2 ? AMARELO : PRETO, { skip: i === 0 ? '-y+x' : i === 4 ? '-y-x' : '-y-x+x' }); }); });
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

const tubulacao = peca('Tubulação aparente', 'Garagem', { // corre no sentido norte-sul com giro 0
  apoio: 'teto', campos: { comprimento: medida('Comprimento', 6, 0.5, 20), raio: medida('Raio do tubo', 0.03, 0.01, 0.1), descida: medida('Distância do teto', 0.14, 0.04, 0.6), cor: cor('Pintura', [0.42, 0.03, 0.02]), aspersores: liga('Aspersores de incêndio', true) },
  monta(b, p) {
    const z = p.comprimento / 2, y = -p.descida, n = Math.max(2, Math.round(p.comprimento / 1.8)), aco = [0.42, 0.42, 0.41];
    b.tube([[0, y, -z], [0, y, z]], p.raio, 14, M.paint, p.cor, { caps: true, dens: 30 });
    for (let i = 0; i < n; i++) { const c = lerp(-z + 0.3, z - 0.3, i / (n - 1)); b.tube([[0, 0, c], [0, y + p.raio, c]], 0.005, 6, M.metal, aco); b.with([T.move(0, y, c), T.rotX(PI / 2)], () => b.lathe([[p.raio + 0.0005, -0.014], [p.raio + 0.004, -0.014], [p.raio + 0.004, 0.014], [p.raio + 0.0005, 0.014]], 14, M.metal, aco)); }
    if (p.aspersores) for (let i = 0; i + 1 < n; i += 2) b.with(T.move(0, y - p.raio, lerp(-z + 0.3, z - 0.3, (i + 0.5) / (n - 1))), () => { b.lathe([[0.012, 0.006], [0.012, -0.03], [0.005, -0.034], [0.005, -0.055], [0.022, -0.057], [0.022, -0.06], [0.0005, -0.06]].reverse(), 14, M.metal, C.brass); });
  },
});
const placaSaida = peca('Placa de saída', 'Garagem', { // a seta aponta para a direita de quem olha
  apoio: 'parede', campos: { largura: medida('Largura', 0.36, 0.2, 0.6), cor: cor('Fundo', [0.01, 0.2, 0.07]) },
  monta(b, p) {
    const w = p.largura / 2, h = p.largura * 0.24, t = h * 0.18, tinta = [0.75, 0.76, 0.73], o = { skip: '-z' };
    b.box([-w, -h, 0], [w, h, 0.006], M.plastic, p.cor, { r: 0.002, k: 1 });
    b.box([w * 0.05, -t / 2, 0.006], [w * 0.72, t / 2, 0.0068], M.paint, tinta, o); for (const s of [-1, 1]) b.with([T.move(w * 0.74, 0, 0), T.rotZ(s * 0.75)], () => b.box([-h * 0.85, -t / 2, 0.006], [t * 0.3, t / 2, 0.0069], M.paint, tinta, o));
    b.box([-w * 0.78, -h * 0.62, 0.006], [-w * 0.7, h * 0.62, 0.0068], M.paint, tinta, o); b.box([-w * 0.3, -h * 0.62, 0.006], [-w * 0.22, h * 0.62, 0.0068], M.paint, tinta, o); b.box([-w * 0.7, h * 0.5, 0.006], [-w * 0.3, h * 0.62, 0.0068], M.paint, tinta, o); // vão da porta
  },
});

export default { tubulacao, 'placa-saida': placaSaida, carro, 'vaga-garagem': vaga, pilar, 'portao-garagem': portao, 'porta-elevador': elevador, 'carregador-carro': carregador, extintor, 'camera-seguranca': camera, 'faixa-parede': faixa, 'luminaria-linear': linear };
