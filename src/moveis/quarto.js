import { assentar, topoAssento, apoiosPerto, relaxar, encostar, fiosDaGrade, normaisDaGrade, separarAlmofadas } from '../tecido.js';
// Peças do quarto: cama, criado-mudo, guarda-roupa, painel ripado, TV, rack, ar-condicionado e miudezas.
import { T, V, noise2, fbm, smooth, lerp } from '../geometry.js';
import { M } from '../materials.js';
import { C, ridge, pillow, soft } from '../parts.js';
import { peca, medida, numero, cor, liga, interno } from './campos.js';

const tom = (c, de, para) => c.map((v, i) => Math.min(1, v * para[i] / de[i])); // variação de uma cor, canal por canal
const tubinhos = (b, xs, zs, perfil, mat, tint, segs = 12) => { for (const x of xs) for (const z of zs) b.with(T.move(x, 0, z), () => b.lathe(perfil, segs, mat, tint)); };

// ---------------------------------------------------------------- cama
const Z0 = -2.4; // o ruído das dobras foi desenhado com a parede da cabeceira em z = -2.4

// Tecido caindo sobre a cama em três lados. a: distância do eixo da cama; z: já somado de Z0
function drape({ hw, zf, top }, a, z, lift, { hem = 1, flare = 1, barra = 0.016 } = {}) {
  const r0 = 0.05, W = hw - r0, Zf = zf - r0, sg = Math.sign(a) || 1;
  const da = Math.max(Math.abs(a) - W, 0), db = Math.max(z - Zf, 0), d0 = Math.hypot(da, db), m = Math.max(da, db);
  const d = m * (1 + 0.2 * (da * db) / (m * m + 1e-9)); // canto arredondado: não deixa a ponta arrastar
  const ax = Math.min(Math.abs(a), W), az = Math.min(z, Zf), R = r0 + lift;
  // rugas do topo: cristas alongadas + volume macio
  const wx = a * 2.1 + 0.6 * fbm(a * 1.7, z * 1.7, 2, 31), wz = z * 1.5 + 0.6 * fbm(a * 1.5, z * 1.5, 2, 47);
  const rid = ridge(noise2(wx * 1.4 + wz * 0.8, wz * 1.0 - wx * 0.3, 5) * 1.6), rid2 = ridge(noise2(wx * 2.4 - wz * 1.3, wz * 2.0, 9) * 1.7);
  const vinco = ridge(noise2(a * 1.5 - z * 0.9 + 0.35 * noise2(a * 2, z * 2, 61), z * 2.3 + a * 0.7, 53) * 1.5); // dobras compridas, de quem puxou a borda
  const bump = 0.014 * rid + 0.006 * rid2 + 0.016 * vinco + 0.022 * fbm(a * 2.2, z * 2.2, 3, 3) + 0.004, curl = barra * Math.pow(1 - Math.min(1, Math.max(hem, 0) / 0.035), 2);
  if (d <= 0) return [a, top + lift + bump - curl, z - Z0];
  const ux = da / d0, uz = db / d0, ang = Math.atan2(db, da), s = az + ang * 0.35 + (sg > 0 ? 0 : 7.3) + (db > 0 ? W - ax : 0);
  const arc = R * Math.PI / 2, th = Math.min(d, arc) / R, hang = Math.max(0, d - arc);
  let out = R * Math.sin(th), down = R * (1 - Math.cos(th)) + hang;
  const g = smooth(0.0, 0.3, hang) * flare, fold = 0.5 + 0.5 * Math.sin(s * 21 + 3 * noise2(s * 2.3, 0.3, 77)) * (0.55 + 0.6 * noise2(s * 1.7, 4.1, 13));
  out += g * (0.01 + 0.058 * fold * fold * fold) + 0.006 * g * noise2(s * 9, hang * 7, 21) + bump * 0.5 * (1 - g) - curl * Math.sin(th);
  down -= (bump - curl) * Math.cos(th) + 0.016 * g * (fold - 0.5) * flare; // a barra sobe e desce com as quedas
  return [sg * (ax + ux * out), Math.max(0.03, top + lift - down), az + uz * out - Z0];
}

// Queda do edredom. O que está sobre o colchão fica como foi desenhado; a parte pendurada é pano solto, com sobra perto da barra,
// que procura as próprias dobras contra a lateral da cama. Devolve o quanto cada ponto (a, z) sai do desenho.
function quedaDoEdredom(B, A, z0, zMax, lift, passo = 0.036) {
  const nu = 2 * Math.round(A / passo), nv = Math.round((zMax - z0) / passo), w = nu + 1, n = w * (nv + 1), P = new Float64Array(n * 3), livre = new Uint8Array(n), solto = new Float64Array(n), r0 = 0.05, W = B.hw - r0, Zf = B.zf - r0;
  const da = 2 * A / nu, dz = (zMax - z0) / nv;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    const a = lerp(-A, A, i / nu), z = lerp(z0, zMax, j / nv); P.set(drape(B, a, z, lift, { hem: 1 }), k * 3);
    solto[k] = Math.max(Math.abs(a) - W, z - Zf) - (r0 + lift) * 0.9; livre[k] = solto[k] > 0 ? 1 : 0;
  }
  const R = Float64Array.from(P);
  // sobra: o pano pendurado é mais largo do que a cama, e não por igual
  const fios = fiosDaGrade(nu, nv, (i, j, di, dj) => {
    const k = j * w + i, a = lerp(-A, A, i / nu), z = lerp(z0, zMax, j / nv), q = smooth(0, 0.22, solto[k]), lado = Math.abs(a) - W > z - Zf, ao = lado ? z : a;
    const s = 1 + q * (0.1 + 0.12 * noise2(ao * 1.9, lado ? 3.1 + Math.sign(a) : 8.3, 41)), x = di * da * (lado ? 1 : s), y = dj * dz * (lado ? s : 1), canto = smooth(0.02, 0.16, Math.min(Math.abs(a) - W, z - Zf)), c = ((j + dj) * w + i + di) * 3;
    return lerp(Math.hypot(x, y), Math.hypot(R[k * 3] - R[c], R[k * 3 + 1] - R[c + 1], R[k * 3 + 2] - R[c + 2]), canto); // no canto o edredom é arredondado: com a ponta inteira, ele vira do avesso e a luz calculada sai errada na dobra
  }, { trama: 0.002, vies: 0.05, dobra: 0.12 });
  const saida = B.hw + 0.1, pe = B.zf + 0.078 - Z0;
  relaxar(P, livre, fios, { passos: 36, voltas: 6, inercia: 0.9, cada(P) { for (let k = 0; k < n; k++) if (livre[k]) { const a = lerp(-A, A, (k % w) / nu), z = lerp(z0, zMax, (k / w | 0) / nv), f = 0.4 * smooth(0.02, 0.1, Math.min(Math.abs(a) - W, z - Zf)); if (f) for (let e = k * 3; e < k * 3 + 3; e++) P[e] += (R[e] - P[e]) * f; } }, contato(k, P, antes) {
    const i = k * 3, x = P[i], sg = Math.sign(x) || 1, qx = Math.abs(x) - W, qz = P[i + 2] - (Zf - Z0), fora = 0.024 + r0;
    // lateral da cama em planta: retângulo de cantos redondos
    if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz); if (l < fora) encostar(P, antes, i, sg * qx / l, 0, qz / l, fora - l, 0.35); } else if (qx > qz) { if (qx < fora) encostar(P, antes, i, sg, 0, 0, fora - qx, 0.35); } else if (qz < fora) encostar(P, antes, i, 0, 0, 1, fora - qz, 0.35);
    if (Math.abs(P[i]) > saida) P[i] = sg * saida; if (P[i + 2] > pe) P[i + 2] = pe; if (P[i + 1] < 0.03) P[i + 1] = 0.03;
  } });
  const D = P.map((v, i) => v - R[i]), cubo = (p, q, r, s, f) => q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)));
  return (a, z) => {
    const x = Math.min(nu, Math.max(0, (a + A) / (2 * A) * nu)), y = Math.min(nv, Math.max(0, (z - z0) / (zMax - z0) * nv)), i = Math.min(nu - 1, Math.floor(x)), j = Math.min(nv - 1, Math.floor(y)), fx = x - i, fy = y - j;
    const g = (u, v, e) => D[(Math.min(nv, Math.max(0, v)) * w + Math.min(nu, Math.max(0, u))) * 3 + e];
    return [0, 1, 2].map((e) => { const l = (v) => cubo(g(i - 1, v, e), g(i, v, e), g(i + 1, v, e), g(i + 2, v, e), fx); return cubo(l(j - 1), l(j), l(j + 1), l(j + 2), fy); });
  };
}

const cama = peca('Cama', 'Quarto', {
  frente: 'sul',
  campos: {
    largura: medida('Largura do colchão', 1.58, 0.88, 2.03), comprimento: medida('Comprimento, da parede ao pé', 2.08, 1.9, 2.3), altura: medida('Altura do colchão', 0.605, 0.5, 0.75),
    alturaCabeceira: medida('Altura da cabeceira', 1.175, 0.95, 1.6), sobraCabeceira: medida('Sobra da cabeceira de cada lado', 0.14, 0, 0.4), caimento: medida('Caimento do edredom', 0.36, 0.2, 0.42),
    cabeceira: cor('Cabeceira', [0.4, 0.335, 0.265]), base: cor('Base', [0.3, 0.25, 0.2]), pes: cor('Pés', 'walnut'), lencol: cor('Lençol e travesseiros de trás', 'sheet'), edredom: cor('Edredom', 'duvet'), travesseiros: cor('Travesseiros da frente', [0.3, 0.35, 0.29]),
    manta: liga('Manta no pé da cama', true), corManta: cor('Cor da manta', [0.42, 0.2, 0.11]), almofada: liga('Almofada', true), corAlmofada: cor('Cor da almofada', 'terracotta'),
  },
  topo: (p) => p.altura + 0.04, // por cima do edredom
  ocupa: (p) => [[-p.largura / 2 - 0.11, 0, p.largura / 2 + 0.11, p.comprimento + 0.08]],
  monta(b, p) {
    const hw = p.largura / 2, L = p.comprimento, y = p.altura, B = { hw, zf: L + Z0, top: y }, hc = hw + p.sobraCabeceira, ht = p.alturaCabeceira;
    // cabeceira estofada em gomos
    b.box([-hc, 0.12, 0.005], [hc, ht - 0.015, 0.06], M.uphol, tom(p.cabeceira, [0.4, 0.335, 0.265], [0.36, 0.3, 0.235]), { r: 0.012 });
    const n = Math.max(3, Math.round(hc * 2 / 0.2325)), w = hc * 2 / n;
    for (let i = 0; i < n; i++) soft(b, [-hc + i * w + 0.002, 0.12, 0.03], [-hc + (i + 1) * w - 0.002, ht - 0.006, 0.103], 0.032, M.uphol, p.cabeceira, [0.001, 0.006, 0.014], 10, {
      vivo: [2, 1], jeito: ([x, y, z], [u, v, e]) => [x, y, z + (e > 0 ? 0.006 * (1 - u * u) * noise2(v * 2.4 + i * 3.1, i * 1.7, 83) : 0)], // cada gomo com o enchimento de um jeito
    });
    // base box, pés e colchão
    b.box([-hw + 0.005, 0.12, 0.115], [hw - 0.005, y - 0.26, L - 0.01], M.uphol, p.base, { r: 0.015, k: 2 });
    tubinhos(b, hw < 0.6 ? [-hw + 0.1, hw - 0.1] : [-hw + 0.1, 0, hw - 0.1], [0.25, L - 0.18], [[0.02, 0.014], [0.028, 0.12]], M.wood, p.pes, 14);
    b.box([-hw, y - 0.258, 0.116], [hw, y, L], M.cotton, p.lencol, { r: 0.05, k: 4, dens: 70 });
    // edredom
    const z0 = 0.8 + Z0, A = hw + p.caimento - 0.05, zMax = B.zf + p.caimento - 0.05, nu = Math.round(150 * A / 1.1), kv = (zMax - z0) / 1.59;
    const nv = Math.round(110 * kv);
    const queda = quedaDoEdredom(B, A, z0, zMax, 0.028), pano = (a, z, lift, o) => V.add(drape(B, a, z, lift, o), queda(a, z)); // lençol e tricô acompanham a mesma queda
    const edredom = (u, v) => {
      const a = lerp(-A, A, u), z = lerp(z0, zMax, v);
      return pano(a, z, .028, { hem: Math.min(A - Math.abs(a), zMax - z) });
    };
    b.surface(edredom, nu, nv, M.duvet, p.edredom, { dens: 95, flip: true, uv: (u, v) => [u * 2 * A, v * 1.8 * kv] });
    const malhaEdredom = b.patches.at(-1);
    // dobra do edredom (avesso, da cor do lençol) com rolinho na borda
    const len = 0.36, roll = 0.075, Af = A - 0.012;
    b.surface((u, v) => {
      const a = lerp(-Af, Af, u), s = v * (len + roll); let lift, z;
      if (s < roll) { const t = (s / roll) * Math.PI; lift = 0.034 - 0.022 * Math.cos(t); z = z0 - 0.028 * Math.sin(t); } else { lift = 0.056; z = z0 + (s - roll); }
      return pano(a, z + 0.018 * noise2(a * 2.3, 1.7, 5), lift, { hem: s < roll ? 1 : Math.min(len + roll - s, Af - Math.abs(a)), flare: 1.12, barra: 0.022 });
    }, nu, 34, M.duvet, p.lencol, { dens: 95, flip: true, uv: (u, v) => [u * 2 * A, v * 0.45] });
    if (p.manta) { // tricô jogado no pé da cama: bordas tortas, um lado mais recolhido e pregas soltas, sempre por cima do edredom
      const t0 = B.zf - 0.61, t1 = B.zf - 0.1, At = Math.min(hw + 0.27, A - 0.03), dobras = [[0.12, 0.022, 0.8, -0.7], [0.34, 0.032, 1.1, -0.1], [0.55, 0.02, 0.7, 0.35], [0.8, 0.03, 0.9, -0.35]];
      const nx = Math.round(130 * At / 1.06);
      // Reavaliar a altura depois do deslizamento, inclusive sobre a quina curva.
      // A consulta usa os triângulos já emitidos na posição final do edredom.
      const apoio = topoAssento({
        patches: [{ ...malhaEdredom, assento: true }],
        stack: [...b.stack, T.move(0,y+.028,0)],
      });
      function acomodar(p) {
        const borda = Math.min(hw-Math.abs(p[0]), B.zf-p[2]-Z0);
        if (borda <= -.01) return;
        const h = apoio(p[0],p[2]);
        if (h === null) return;
        const altura = y+.028+h;
        const folga = Math.max(.00445,Math.min(.00495,p[1]-altura));
        p[1] = lerp(p[1],altura+folga,smooth(-.01,.004,borda));
      }
      // Na lateral, o tricô encosta nas dobras que o edredom formou.
      const du = Math.round(nu / 2), dv = Math.round(nv / 2), dobrado = { P: new Float64Array((du + 1) * (dv + 1) * 3), nu: du, nv: dv, zone: b.zone }; for (let j = 0, k = 0; j <= dv; j++) for (let i = 0; i <= du; i++, k += 3) dobrado.P.set(edredom(i / du, j / dv), k);
      dobrado.N = new Float64Array(dobrado.P.length).fill(0); for (let k = 1; k < dobrado.N.length; k += 3) dobrado.N[k] = 1; normaisDaGrade(dobrado);
      const lateral = apoiosPerto({ patches: [dobrado], zone: b.zone }, [-A - .1, 0, t0 - Z0 - .15], [A + .1, y + .15, B.zf - Z0 + .15], .045);
      const superficie = (p) => { const c = lateral.perto(...p); return c && c[0] < .0065 ? [.0065 - c[0], c[1]] : null; };
      const tecido = assentar(nx, 34, (u, v) => {
        const a = lerp(-At, At, u), j = smooth(-0.1, 1, a / At), z = lerp(t0 + 0.13 * j, t1 - 0.03 * j, v) + 0.045 * noise2(a * 1.3, 2.2 + v * 0.6, 8) + a * 0.05;
        const g = dobras.reduce((s, [c, l, k, n], i) => s + k * smooth(n - 0.25, n + 0.3, a / hw * (i % 2 ? 1 : -1)) * Math.exp(-(((v - c - 0.09 * noise2(a * 1.9, i * 2.7, 6)) * 0.5 / l) ** 2)), 0);
        const base = pano(a,z,.028,{hem:Math.min(A-Math.abs(a),zMax-z)});
        const ang = Math.min(Math.PI/2, Math.max(0,Math.abs(a)-hw+.05)/.078);
        const n = [Math.sign(a)*Math.sin(ang), Math.cos(ang), 0];
        const limite = V.dot(base,n)+.0046;
        const livre = smooth(hw-.02, hw+.19, Math.abs(a));
        const crista = .6*g + .4*Math.exp(-(((v-.36-.06*j)/.085)**2));
        const ponto = V.add(base,V.mul(n,.018+.013*g+.055*livre*crista));
        ponto[1] += livre*(.035*crista+.012*noise2(v*4,j,32));
        return {p:ponto, n, limite, solto: Math.abs(a) > hw+.03};
      }, {gramatura:390,atrito:.96,acomodar,superficie});
      b.surface(tecido, nx, 34, M.knit, p.corManta, { dens: 95, flip: true, uv: (u, v) => [u * 2.1 * At / 1.06, v * 0.52] });
    }
    // travesseiros: duas colunas de casal para cima, uma no solteiro
    const par = hw >= 0.64, W = par ? hw - 0.09 : Math.min(0.7, 2 * hw - 0.14), x = W / 2;
    // apoios: o que passaria para dentro do colchão, da cabeceira ou de outro travesseiro se achata ali, sem atravessar
    const liso = (d, k = 0.01) => (d >= k ? d : d <= -k ? 0 : (d + k) ** 2 / (4 * k));
    const colchao = ([px, py, pz]) => { const d = py - y - 0.002, q = liso(d); return [px, y + 0.002 + q, pz + 0.3 * (q - d) * (pz > 0.3 ? 1 : 0)]; }; // o que o peso achata sai um pouco para a frente
    const cabeceira = ([px, py, pz]) => [px, py, 0.125 + liso(pz - 0.125)];
    const feitos = [], trav = (w, h, t, tint, seed, em, ry, rx, rz, apoios, mat = M.cotton) => {
      const poe = [T.move(em[0], y + em[1], em[2]), T.rotY(ry), T.rotX(rx), T.rotZ(rz)], tira = [T.move(-em[0], -y - em[1], -em[2]), T.rotY(-ry), T.rotX(-rx), T.rotZ(-rz)];
      const inicio = b.patches.length, face = pillow(b, w, h, t, mat, tint, seed, [colchao, ...apoios, ...poe], mat === M.cotton ? { desigual: 0.16, vinco: 2 } : { desigual: 0.1 }); feitos.push(b.patches.slice(inicio));
      return (p0) => { // encostar neste travesseiro: quem chega de trás é empurrado para a frente da face
        const l = tira.reduce((q, f) => f(q), p0), f = face(l[0], l[1]); if (!f) return p0;
        const d = l[2] - f[0] - 0.007; if (d >= 0.01 || d < -0.16) return p0;
        l[2] += (liso(d) - d) * f[1]; return poe.reduceRight((q, g) => g(q), l);
      };
    };
    const atras = [trav(W, 0.48, 0.21, p.lencol, 3, [par ? -x - 0.04 : 0, 0.215, 0.27], 0.03, -0.42, 0, [cabeceira])]; if (par) atras.push(trav(W, 0.48, 0.2, p.lencol, 11, [x + 0.04, 0.215, 0.27], -0.05, -0.42, 0, [cabeceira]));
    const frente = [trav(W - 0.04, 0.45, 0.195, p.travesseiros, 23, [par ? -x - 0.01 : 0.01, 0.189, 0.47], 0.1, -0.62, 0.03, atras)]; if (par) frente.push(trav(W - 0.04, 0.45, 0.185, p.travesseiros, 37, [x + 0.02, 0.193, 0.462], -0.07, -0.6, -0.04, atras));
    if (p.almofada) trav(0.5, 0.3, 0.14, p.corAlmofada, 51, [0.03, 0.14, 0.615], 0.06, -0.66, 0.05, frente, M.uphol);
    const para = V.sub(...[[0, 0, 1], [0, 0, 0]].map((o) => b.stack.reduceRight((q, f) => f(q), o))); // os cantos livres ainda podiam se cruzar
    for (const [i, f] of feitos.entries()) for (const t of feitos.slice(0, i)) separarAlmofadas(f, t, para);
  },
});

// ---------------------------------------------------------------- criado-mudo
const criado = peca('Criado-mudo', 'Quarto', {
  frente: 'sul',
  campos: {
    largura: medida('Largura', 0.45, 0.3, 0.8), profundidade: medida('Profundidade', 0.4, 0.28, 0.55), altura: medida('Altura', 0.5, 0.38, 0.75), pes: medida('Altura dos pés', 0.14, 0.04, 0.2),
    gavetas: numero('Gavetas', 2, 1, 4, true), madeira: cor('Madeira', 'walnut'), puxador: cor('Puxadores', 'brass'), folga: interno('Folga da parede', 0.02),
  },
  topo: (p) => p.altura,
  ocupa: (p) => [[-p.largura / 2 - 0.025, 0, p.largura / 2 + 0.025, p.folga + p.profundidade + 0.02]],
  monta(b, p) {
    const x1 = p.largura / 2, x0 = -x1, z0 = p.folga, z1 = z0 + p.profundidade, h = p.altura, a = p.pes, ht = h - 0.02, wd = p.madeira, o = { r: 0.003, k: 1 };
    b.box([x0, a, z0], [x1, a + 0.02, z1], M.wood, wd, o); b.box([x0, ht, z0], [x1, h, z1], M.wood, wd, { ...o, dens: 110 });
    b.box([x0, a + 0.02, z0], [x0 + 0.018, ht, z1], M.wood, wd, { ...o, grain: 1 }); b.box([x1 - 0.018, a + 0.02, z0], [x1, ht, z1], M.wood, wd, { ...o, grain: 1 });
    b.box([x0 + 0.018, a + 0.02, z0], [x1 - 0.018, ht, z1 - 0.03], M.wood, V.mul(wd, 0.6), { skip: '-z' });
    const y0 = a + 0.024, vao = ht + 0.002 - y0, n = Math.max(1, Math.min(p.gavetas, Math.floor(vao / 0.06))), passo = vao / n; // gaveta com pelo menos 6 cm
    for (let i = 0; i < n; i++) {
      const ya = y0 + i * passo, yb = ya + passo - 0.006, ym = (ya + yb) / 2;
      b.box([x0 + 0.021, ya, z1 - 0.02], [x1 - 0.021, yb, z1 - 0.001], M.wood, wd, o);
      b.box([-0.06, ym - 0.005, z1 + 0.012], [0.06, ym + 0.005, z1 + 0.022], M.metal, p.puxador, { r: 0.004, k: 2 });
      for (const s of [-0.045, 0.045]) b.box([s - 0.004, ym - 0.004, z1 - 0.002], [s + 0.004, ym + 0.004, z1 + 0.014], M.metal, p.puxador);
    }
    tubinhos(b, [x0 + 0.04, x1 - 0.04], [z0 + 0.04, z1 - 0.04], [[0.01, 0], [0.017, a]], M.wood, wd);
  },
});

// ---------------------------------------------------------------- guarda-roupa de três portas de correr
// meia largura da folha do meio, sem o caixilho; as portas de fora ficam com pelo menos 35 cm
const meio = (p) => (p.espelho ? Math.min(p.larguraEspelho, p.largura - 0.792) : (p.largura - 0.048) / 3 - 0.044) / 2;
const guarda = peca('Guarda-roupa', 'Quarto', {
  frente: 'leste',
  campos: {
    largura: medida('Largura', 2.4, 1.3, 3.2), altura: medida('Altura', 2.4, 1.9, 2.65), profundidade: medida('Profundidade', 0.595, 0.45, 0.7), madeira: cor('Madeira', 'lightOak'), puxador: cor('Puxadores', [0.2, 0.19, 0.18]),
    espelho: liga('Espelho na porta do meio', true), larguraEspelho: medida('Largura do espelho', 0.74, 0.4, 1.2), caixilho: cor('Caixilho do espelho', [0.35, 0.33, 0.31]),
  },
  ocupa: (p) => [[0, -p.largura / 2 - 0.02, p.profundidade + 0.005, p.largura / 2 + 0.02]],
  espelhos: (p) => (p.espelho ? [{ n: 'x', s: 1, c: p.profundidade - 0.001, a: [-meio(p), meio(p)], y: [0.1, p.altura - 0.1] }] : []),
  monta(b, p) {
    const xb = p.profundidade, xf = xb - 0.035, z1 = p.largura / 2, z0 = -z1, h = p.altura, wd = p.madeira, o = { r: 0.002, k: 1, grain: 1 };
    b.box([0, 0, z0], [xb, h, z0 + 0.022], M.wood, wd, o); b.box([0, 0, z1 - 0.022], [xb, h, z1], M.wood, wd, o);
    b.box([0, h - 0.025, z0 + 0.022], [xb, h, z1 - 0.022], M.wood, wd, { ...o, grain: 2 });
    b.box([0, 0, z0 + 0.022], [xf + 0.02, 0.06, z1 - 0.022], M.wood, V.mul(wd, 0.75), { ...o, grain: 2 });
    b.box([0.01, 0.06, z0 + 0.022], [xf - 0.03, h - 0.025, z1 - 0.022], M.matte, [0.08, 0.065, 0.05], { skip: '-x-y+y-z+z' });
    b.box([xf - 0.03, 0.06, z0 + 0.022], [xf + 0.02, 0.07, z1 - 0.022], M.metal, C.steel); b.box([xf - 0.03, h - 0.037, z0 + 0.022], [xf + 0.02, h - 0.025, z1 - 0.022], M.metal, C.steel);
    const y0 = 0.075, y1 = h - 0.042, m = meio(p), zm1 = m + 0.022, zm0 = -zm1;
    const puxa = (x, z) => b.box([x, 0.85, z - 0.012], [x + 0.01, 1.45, z], M.metal, p.puxador, { r: 0.003, k: 1 });
    for (const [a, c, hz] of [[z0 + 0.024, zm0 + 0.03, zm0 - 0.02], [zm1 - 0.03, z1 - 0.024, zm1 + 0.012]]) {
      b.box([xf - 0.018, y0, a], [xf + 0.002, y1, c], M.wood, wd, { r: 0.002, k: 1, grain: 1, dens: 70 }); puxa(xf + 0.002, hz);
    }
    // porta do meio, no trilho da frente
    const fx = xf + 0.012, xe = xf + 0.034;
    if (!p.espelho) { b.box([fx, y0, zm0], [xf + 0.03, y1, zm1], M.wood, wd, { r: 0.002, k: 1, grain: 1, dens: 70 }); puxa(xf + 0.03, zm1 - 0.03); return; }
    const f = 0.022, F = (a, c) => b.box(a, c, M.metal, p.caixilho, { r: 0.002, k: 1 }), ya = 0.1, yb = h - 0.1;
    F([fx, y0, zm0], [xf + 0.04, y1, zm0 + f]); F([fx, y0, zm1 - f], [xf + 0.04, y1, zm1]); F([fx, y0, zm0 + f], [xf + 0.04, ya, zm1 - f]); F([fx, yb, zm0 + f], [xf + 0.04, y1, zm1 - f]);
    b.quad([xe, ya, m], [0, 0, -2 * m], [0, yb - ya, 0], M.mirror, [0.9, 0.9, 0.9]);
    b.box([fx, ya, zm0 + f], [xe - 0.004, yb, zm1 - f], M.matte, C.black, { skip: '+x-y+y-z+z' });
  },
});

// ---------------------------------------------------------------- parede da TV
const painel = peca('Painel ripado', 'Quarto', {
  frente: 'norte',
  campos: {
    largura: medida('Largura', 1.84, 0.4, 4), altura: medida('Altura', 2.12, 0.6, 2.65), ripa: medida('Largura da ripa', 0.03, 0.015, 0.08), vao: medida('Vão entre ripas', 0.015, 0.006, 0.05),
    madeira: cor('Madeira', 'walnut'), fundo: cor('Fundo', [0.03, 0.022, 0.017]),
  },
  monta(b, p) {
    const x0 = -p.largura / 2, n = Math.floor((p.largura - p.ripa) / (p.ripa + p.vao) + 1e-6) + 1; let passo = p.ripa + p.vao;
    if (p.largura - p.ripa - (n - 1) * passo > 0.011) passo = (p.largura - p.ripa) / (n - 1); // sobrou mais de 1 cm na ponta: abre os vãos por igual
    b.box([x0, 0, -0.012], [-x0, p.altura, 0], M.matte, p.fundo, { skip: '+z' });
    for (let i = 0; i < n; i++) { const x = x0 + i * passo; b.box([x, 0, -0.034], [x + p.ripa, p.altura, -0.012], M.wood, V.mul(p.madeira, 0.95 + 0.35 * b.rnd()), { grain: 1, skip: '+z-y', dens: 50 }); }
  },
});

const afasta = (p) => Math.max(p.afastamento, p.recuo + 0.035); // da parede até a frente da tela, sempre com lugar para o suporte
const tv = peca('TV', 'Sala e quarto', {
  frente: ['sul', 'norte'], apoio: 'parede', tv: true, // origem no centro da tela, no plano da parede
  campos: {
    largura: medida('Largura', 1.232, 0.7, 2), altura: medida('Altura', 0.697, 0.4, 1.15), afastamento: medida('Distância da parede à tela', 0.1, 0.05, 0.3),
    recuo: medida('Espessura do painel atrás', 0.034, 0, 0.1), suporte: interno('Suporte [largura, altura]', [0.4, 0.3]), moldura: cor('Moldura', 'black'),
  },
  luzes: (p, { frente = 'sul' } = {}) => { const s = frente === 'sul' ? 1 : -1; return [{ type: 'rect', p: [0, 0, s * (afasta(p) + 0.012)], d: [0, 0, s], w: p.largura - 0.02, h: p.altura - 0.02, n: 28 }]; },
  alvos: (p, { frente = 'sul' } = {}) => [{ p: [0, 0, (frente === 'sul' ? 1 : -1) * afasta(p)], r: Math.round(22 + 22.75 * p.largura) / 100 }],
  monta(b, p, { frente }) {
    const s = frente === 'sul' ? 1 : -1, w = p.largura / 2, h = p.altura / 2, a = afasta(p), sw = Math.min(p.suporte[0] / 2, w - 0.05), sh = Math.min(p.suporte[1] / 2, h - 0.05);
    const bx = (x, y, za, zb, mat, tint, o) => b.box([-x, -y, Math.min(s * za, s * zb)], [x, y, Math.max(s * za, s * zb)], mat, tint, o);
    bx(sw, sh, p.recuo, a - 0.03, M.matte, C.black, { skip: s > 0 ? '-z' : '+z' }); bx(w, h, a - 0.03, a, M.plastic, p.moldura, { r: 0.004 });
    b.quad([s * (0.009 - w), 0.014 - h, s * (a + 0.0008)], [s * (2 * w - 0.018), 0, 0], [0, 2 * h - 0.023, 0], M.tv, C.black, { uv01: true });
  },
});

const rack = peca('Rack com pés', 'Quarto', {
  frente: 'norte',
  campos: {
    largura: medida('Largura', 1.8, 1, 2.8), altura: medida('Altura', 0.425, 0.32, 0.7), profundidade: medida('Profundidade', 0.374, 0.28, 0.55), pes: medida('Altura dos pés', 0.13, 0.05, 0.2), nicho: medida('Largura do nicho aberto', 0.56, 0.3, 1.2),
    recuo: medida('Distância da parede', 0.036, 0, 0.1), madeira: cor('Madeira', 'lightOak'), portas: cor('Portas', [0.66, 0.64, 0.6]), corPes: cor('Pés', 'black'),
  },
  topo: (p) => p.altura,
  ocupa: (p) => [[-p.largura / 2 - 0.02, -p.recuo - p.profundidade - 0.02, p.largura / 2 + 0.02, 0]],
  monta(b, p) {
    const o = { r: 0.004, k: 1 }, a1 = p.largura / 2, a0 = -a1, zb = -p.recuo, zr = zb - p.profundidade, wd = p.madeira, h = p.altura, ht = h - 0.025, y0 = p.pes, yi = y0 + 0.02, m = Math.min(p.nicho, p.largura - 0.6) / 2; // porta de pelo menos 26 cm
    b.box([a0, ht, zr], [a1, h, zb], M.wood, wd, { ...o, dens: 100 }); b.box([a0, y0, zr], [a1, yi, zb], M.wood, wd, o);
    b.box([a0, yi, zr], [a0 + 0.02, ht, zb], M.wood, wd, { ...o, grain: 1 }); b.box([a1 - 0.02, yi, zr], [a1, ht, zb], M.wood, wd, { ...o, grain: 1 });
    b.box([a0 + 0.02, yi, zb - 0.01], [a1 - 0.02, ht, zb], M.matte, V.mul(wd, 0.5), { skip: '+z-y+y-x+x' });
    for (const x of [-m - 0.02, m]) b.box([x, yi, zr + 0.004], [x + 0.02, ht, zb - 0.01], M.wood, wd, { ...o, grain: 1 });
    for (const [x, q] of [[a0 + 0.022, -m - 0.022], [m + 0.022, a1 - 0.022]]) b.box([x, yi + 0.003, zr + 0.002], [q, ht - 0.008, zr + 0.02], M.paint, p.portas, o);
    tubinhos(b, [a0 + 0.12, a1 - 0.12], [zr + 0.05, zb - 0.05], [[0.009, 0], [0.016, y0]], M.metal, p.corPes);
  },
});

const ar = peca('Ar-condicionado', 'Quarto', {
  frente: 'norte', apoio: 'parede', // origem no centro do aparelho, no plano da parede
  campos: { largura: medida('Largura', 0.84, 0.65, 1.2), altura: medida('Altura', 0.285, 0.24, 0.35), profundidade: medida('Profundidade', 0.2, 0.17, 0.28), cor: cor('Cor', [0.78, 0.78, 0.77]) },
  monta(b, p) {
    const x = p.largura / 2, y = p.altura / 2, z = -p.profundidade;
    b.box([-x, -y, z], [x, y, 0], M.plastic, p.cor, { r: 0.03, k: 4, skip: '+z' });
    b.box([-x + 0.06, -y + 0.006, z + 0.015], [x - 0.06, -y + 0.014, z + 0.065], M.matte, C.black, { skip: '+y' });
    b.box([-x + 0.05, -y - 0.004, z + 0.005], [x - 0.05, -y + 0.004, z + 0.05], M.plastic, tom(p.cor, [0.78, 0.78, 0.77], [0.74, 0.74, 0.73]), { r: 0.003, k: 1 });
  },
});

// ---------------------------------------------------------------- miudezas
const celular = peca('Celular', 'Objetos', {
  apoio: 'mesa', campos: { cor: cor('Corpo', [0.2, 0.2, 0.22]), tela: cor('Tela', [0.008, 0.008, 0.01]) },
  monta(b, p) { b.box([-0.036, 0, -0.074], [0.036, 0.008, 0.074], M.metal, p.cor, { r: 0.003 }); b.box([-0.034, 0.008, -0.072], [0.034, 0.0084, 0.072], M.gloss, p.tela); },
});
const copo = peca('Copo', 'Objetos', {
  apoio: 'mesa', campos: { altura: medida('Altura', 0.1, 0.06, 0.18), raio: medida('Raio da boca', 0.036, 0.025, 0.05), cor: cor('Cor', [0.4, 0.45, 0.46]) },
  monta(b, p) { const r = p.raio, h = p.altura; b.lathe([[0.0005, 0.001], [r - 0.003, 0.001], [r - 0.001, 0.004], [r, h], [r - 0.0015, h], [r - 0.003, 0.012]], 28, M.gloss, p.cor, { crease: 1.2 }); },
});
const chinelos = peca('Par de chinelos', 'Objetos', {
  campos: { sola: cor('Sola', [0.42, 0.36, 0.28]), tira: cor('Tira', [0.4, 0.32, 0.24]) },
  monta(b, p) {
    for (const [x, z, a] of [[-0.055, 0.01, 0.08], [0.055, -0.01, -0.05]]) b.with([T.move(x, 0, z), T.rotY(a)], () => {
      b.surface((u, v) => { const t = v * Math.PI * 2, r = Math.sqrt(Math.max(u, 1e-6)), zz = Math.cos(t) * r; return [0.044 * r * Math.sin(t) * (1 + 0.12 * zz), 0.02 * Math.pow(1 - Math.pow(r, 8), 0.4), 0.125 * zz]; }, 8, 28, M.uphol, p.sola, { eps: 0.01 });
      b.surface((u, v) => { const t = u * Math.PI, w = 0.047 * (1 - 0.35 * v * v); return [-w * Math.cos(t), 0.012 + 0.043 * Math.sin(t) * (1 - 0.45 * v), lerp(0.015, 0.105, v)]; }, 14, 6, M.duvet, p.tira, { flip: true });
    });
  },
});

export default { cama, 'criado-mudo': criado, 'guarda-roupa': guarda, 'painel-ripado': painel, tv, rack, 'ar-condicionado': ar, celular, copo, chinelos };
