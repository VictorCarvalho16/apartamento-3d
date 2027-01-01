import { assentar } from '../tecido.js';
// Peças do banheiro: bancada com cuba, espelho, louças, box de vidro, chuveiro e acessórios.
import { T, noise2, lerp } from '../geometry.js';
import { arejador, baseTorneira, basesPuxador, fitaBorda, parafuso } from '../ferragens.js';
import { M } from '../materials.js';
import { C, loft, subdivBox } from '../parts.js';
import { peca, medida, numero, cor, liga } from './campos.js';

const PRETO = [0.025, 0.025, 0.027], PEDRA = [0.6, 0.585, 0.56], LOUCA = 'white';

const VIDRO = [0.2, 0.36, 0.31]; // borda polida do vidro temperado
// metal pintado de preto precisa de brilho para mostrar o volume; os claros são metal de verdade
const metalico = (c) => (Math.max(...c) < 0.12 ? M.plastic : M.metal);

// ---------- bancada suspensa: gavetões, tampo de pedra com rodabanca, cuba de apoio e torneira
function cuba(b, x, y, z, k, louca, metal) { // k encolhe a cuba quando a bancada é pequena
  const s = (dy, rx, rz, n) => [y + dy, x, z, rx * k, rz * k, n], q = { dens: 70 };
  loft(b, [s(0, 0.12, 0.17, 2.6), s(0.02, 0.14, 0.195, 2.7), s(0.07, 0.16, 0.225, 2.8), s(0.12, 0.17, 0.24, 2.9)], 48, 10, M.louca, louca, q);
  // Filete de silicone na junção da porcelana com a pedra.
  b.detalhe(d => loft(d, [s(0, .125, .175, 2.6), s(.0015, .123, .173, 2.6), s(.003, .121, .171, 2.6)], 48, 2, M.borracha, [.41, .39, .35]));
  loft(b, [s(0.12, 0.17, 0.24, 2.9), s(0.124, 0.166, 0.236, 2.9), s(0.12, 0.161, 0.231, 2.9)], 48, 4, M.louca, louca, q);
  loft(b, [s(0.12, 0.161, 0.231, 2.9), s(0.075, 0.15, 0.215, 2.8), s(0.035, 0.12, 0.175, 2.6), s(0.02, 0.06, 0.09, 2.2), s(0.018, 0.002, 0.002, 2)], 48, 14, M.louca, louca, q);
  b.with(T.move(x, y + 0.019, z), () => b.lathe([[0.024, 0], [0.022, 0.004], [0.0005, 0.005]], 18, M.metal, C.steel));
  // A flange toca o fundo da cuba por baixo do obturador.
  b.detalhe(d => d.with(T.move(x, y + .018, z), () => {
    d.lathe([[.031, 0], [.029, .0025], [.025, .003], [.021, .001]], 32, M.escovado, C.steel);
    d.lathe([[.0255, .0025], [.024, .003], [.021, .003]], 32, M.borracha, C.black);
  }));
  const mt = metalico(metal), arco = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  b.with(T.move(0.055, y, z), () => { // base, corpo com anel, bica em curva com arejador e alavanca
    b.lathe([[0.027, 0], [0.027, 0.005], [0.024, 0.009], [0.018, 0.012], [0.0165, 0.02], [0.0165, 0.243], [0.018, 0.245], [0.018, 0.249], [0.0165, 0.251], [0.0165, 0.268], [0.0145, 0.272], [0.0005, 0.273]], 24, mt, metal, { crease: 1 });
    b.detalhe(d => {
      baseTorneira(d, mt, metal);
      d.lathe([[.017, .241], [.017, .244]], 24, M.borracha, C.black);
      // Luva de encaixe da bica na coluna.
      d.with([T.move(.01, .222, 0), T.rotZ(-Math.PI / 2 + .065)], () =>
        d.lathe([[.015, 0], [.015, .011], [.013, .014], [.0114, .014]], 24, mt, metal));
    });
    b.tube([[0.008, 0.222, 0], ...arco(9, (t) => { const a = t * Math.PI / 2; return [0.1 + 0.037 * Math.sin(a), 0.228 + 0.012 * Math.sin(t * Math.PI) * (1 - t) - 0.028 * (1 - Math.cos(a)), 0]; }), [0.137, 0.19, 0]], 0.0115, 14, mt, metal);
    b.with(T.move(0.137, 0.178, 0), () => b.lathe([[0.0005, 0.003], [0.0095, 0.002], [0.0125, 0], [0.0135, 0.002], [0.0135, 0.013], [0.0115, 0.015]], 18, mt, metal, { crease: 1 }));
    b.detalhe(d => arejador(d, [.137, .178, 0], mt, metal));
    b.tube([[0, 0.262, 0.01], [0, 0.268, 0.03], [0, 0.277, 0.056]], (t) => 0.0062 - 0.0016 * t, 10, mt, metal, { caps: true });
  });
}
const gabinete = peca('Gabinete com cuba', 'Banheiro', {
  frente: 'leste',
  campos: {
    largura: medida('Largura', 1.06, 0.5, 2.4), profundidade: medida('Profundidade', 0.51, 0.4, 0.65), altura: medida('Altura', 0.85, 0.75, 0.95),
    corpo: medida('Altura do gabinete', 0.34, 0.2, 0.6), gavetas: numero('Gavetas', 2, 1, 3, true), cubas: numero('Cubas', 1, 1, 2, true),
    madeira: cor('Madeira', 'lightOak'), pedra: cor('Pedra', [0.64, 0.625, 0.6]), louca: cor('Cuba', LOUCA), metal: cor('Torneira e puxadores', PRETO),
  },
  topo: (p) => p.altura,
  ocupa: (p) => [[0, -p.largura / 2 - 0.01, p.profundidade + 0.01, p.largura / 2 + 0.01]],
  monta(b, p) {
    const y = p.altura, y1 = y - 0.03, y0 = y1 - p.corpo, w = p.largura / 2, v = w - 0.01, x = p.profundidade - 0.03, g = p.corpo / p.gavetas, o = { r: 0.002, k: 1 };
    b.box([0, y0, -v], [x, y1, v], M.wood, p.madeira, { ...o, skip: '-x' });
    for (let i = 0; i < p.gavetas; i++) {
      const a = y0 + g * i + 0.002, c = y0 + g * (i + 1) - 0.002;
      b.box([x, a, 0.002 - v], [x + 0.018, c, v - 0.002], M.wood, p.madeira, { ...o, grain: 2 });
      b.detalhe(d => {
        fitaBorda(d, x + .018, a, c, .002 - v, v - .002, M.wood, p.madeira);
        basesPuxador(d, x + .018, c - .0405, [-.12, .12], p.metal, metalico(p.metal));
      }, b.patches.at(-5));
      b.box([x + 0.034, c - 0.045, -0.14], [x + 0.043, c - 0.036, 0.14], M.matte, p.metal, { r: 0.003 });
      for (const z of [-0.12, 0.12]) b.box([x + 0.017, c - 0.044, z - 0.004], [x + 0.036, c - 0.037, z + 0.004], M.matte, p.metal);
    }
    b.box([0, y1, -w], [x + 0.03, y, w], M.stone, p.pedra, { r: 0.003, k: 1, skip: '-x', dens: 90 });
    b.box([0, y, -w], [0.015, y + 0.08, w], M.stone, p.pedra, { r: 0.002, k: 1, skip: '-x-y' });
    const n = Math.max(1, Math.min(p.cubas, Math.floor(p.largura / 0.6))), k = Math.min(1, (p.profundidade - 0.17) / 0.34, (p.largura / n - 0.1) / 0.48); // duas cubas só a partir de 1,20 m
    for (let i = 0; i < n; i++) cuba(b, 0.11 + 0.17 * k, y, (i - (n - 1) / 2) * p.largura / n, k, p.louca, p.metal);
  },
});

const espelho = peca('Espelho de parede', 'Banheiro', {
  frente: 'leste', apoio: 'parede',
  campos: { largura: medida('Largura do espelho', 1, 0.3, 5), altura: medida('Altura do espelho', 0.9, 0.3, 2.2), moldura: cor('Moldura', PRETO) }, // a moldura soma 1,4 cm de cada lado
  espelhos: (p) => [{ n: 'x', s: 1, c: 0.03, a: [-p.largura / 2, p.largura / 2], y: [-p.altura / 2, p.altura / 2] }],
  monta(b, p) {
    const w = p.largura / 2, h = p.altura / 2, f = 0.014, F = (y0, z0, y1, z1) => b.box([0, y0, z0], [0.036, y1, z1], M.matte, p.moldura, { r: 0.003, k: 1, skip: '-x' });
    b.quad([0.03, -h, w], [0, 0, -2 * w], [0, 2 * h, 0], M.mirror, [0.9, 0.9, 0.9]);
    F(-h - f, -w - f, h + f, -w); F(-h - f, w, h + f, w + f); F(-h - f, -w, -h, w); F(h, -w, h + f, w);
  },
});

// ---------- objetos
const escovas = peca('Copo com escovas', 'Banheiro', {
  apoio: 'mesa',
  campos: { quantidade: numero('Escovas', 2, 0, 2, true), copo: cor('Copo', [0.32, 0.36, 0.31]), escova1: cor('Primeira escova', [0.1, 0.25, 0.3]), escova2: cor('Segunda escova', [0.55, 0.22, 0.12]) },
  monta(b, p) {
    b.lathe([[0.0005, 0], [0.032, 0.001], [0.034, 0.1], [0.03, 0.1], [0.028, 0.01]], 24, M.matte, p.copo, { crease: 1.2 });
    for (const [x, z, c] of [[0.02, 0.012, p.escova1], [-0.015, -0.018, p.escova2]].slice(0, p.quantidade)) {
      b.tube([[x * 0.4, 0.012, z * 0.4], [x * 1.5, 0.17, z * 1.5]], 0.0036, 7, M.plastic, c);
      b.box([x * 1.55 - 0.004, 0.165, z * 1.55 - 0.005], [x * 1.55 + 0.008, 0.19, z * 1.55 + 0.005], M.plastic, C.white, { r: 0.002 });
    }
  },
});

const cesto = peca('Cesto com toalhas', 'Banheiro', {
  campos: {
    raio: medida('Raio', 0.15, 0.14, 0.2), altura: medida('Altura do cesto', 0.3, 0.22, 0.45), toalhas: numero('Toalhas', 3, 0, 3, true),
    cesto: cor('Cesto', [0.46, 0.35, 0.22]), toalha: cor('Toalhas', [0.72, 0.7, 0.66]), destaque: cor('Toalha de destaque', [0.3, 0.35, 0.29]),
  },
  ocupa: (p) => [[-p.raio, -p.raio, p.raio, p.raio]],
  monta(b, p) {
    const r = p.raio, h = p.altura, n = p.toalhas, d = n > 1 ? r - 0.095 : 0;
    b.lathe([[0.0005, 0.003], [r - 0.02, 0.003], [r, h * 0.4], [r - 0.005, h], [r - 0.015, h], [r - 0.015, 0.04]], 34, M.knit, p.cesto, { crease: 1.1 });
    for (let i = 0; i < n; i++) { // rolos em pé, abertos para fora
      const a = i * 6.3 / n, s = d ? 0.15 : 0;
      b.with([T.move(d * Math.cos(a), h, d * Math.sin(a)), T.rotX(s * Math.sin(a)), T.rotZ(-s * Math.cos(a))], () => b.lathe([[0.046, -0.14], [0.052, 0.04], [0.044, 0.058], [0.0005, 0.05]], 20, M.towel, i === 1 ? p.destaque : p.toalha, { crease: 2 }));
    }
  },
});

// ---------- vaso com caixa acoplada
const vaso = peca('Vaso sanitário', 'Banheiro', {
  campos: { profundidade: medida('Profundidade', 0.687, 0.6, 0.76), altura: medida('Altura da caixa', 0.79, 0.7, 0.95), louca: cor('Louça', LOUCA), assento: cor('Assento', LOUCA), metal: cor('Botão', 'steel') },
  ocupa: (p) => [[-0.19, 0, 0.19, p.profundidade]],
  monta(b, p) {
    const q = { dens: 60 }, H = p.altura, z0 = 0.153, k = (p.profundidade - z0) / 0.534; // a bacia estica a partir da caixa
    const s = (y, z, rx, rz, n) => [y, 0, z0 + (z - z0) * k, rx, rz * k, n];
    loft(b, [s(0, 0.36, 0.12, 0.24, 2.6), s(0.03, 0.36, 0.118, 0.235, 2.6), s(0.16, 0.37, 0.12, 0.235, 2.4), s(0.28, 0.4, 0.155, 0.255, 2.3), s(0.36, 0.415, 0.178, 0.262, 2.3), s(0.39, 0.42, 0.182, 0.265, 2.3)], 48, 18, M.louca, p.louca, q);
    loft(b, [s(0.39, 0.42, 0.182, 0.265, 2.3), s(0.396, 0.42, 0.18, 0.263, 2.3), s(0.396, 0.42, 0.13, 0.2, 2.2)], 48, 6, M.louca, p.louca, q);
    // assento e tampa fechados
    loft(b, [s(0.398, 0.42, 0.18, 0.262, 2.3), s(0.404, 0.42, 0.185, 0.267, 2.3), s(0.414, 0.42, 0.185, 0.267, 2.3)], 48, 5, M.louca, p.assento, q);
    loft(b, [s(0.417, 0.42, 0.184, 0.266, 2.3), s(0.428, 0.42, 0.184, 0.266, 2.3), s(0.437, 0.42, 0.172, 0.25, 2.3), s(0.441, 0.42, 0.1, 0.15, 2.2), s(0.442, 0.42, 0.0002, 0.0002, 2)], 48, 14, M.louca, p.assento, q);
    subdivBox(b, [-0.185, 0.38, 0.012], [0.185, H - 0.03, 0.18], 0.03, M.louca, p.louca, 10); subdivBox(b, [-0.192, H - 0.028, 0.008], [0.192, H, 0.188], 0.011, M.louca, p.louca, 10);
    b.box([-0.1, 0.1, 0.012], [0.1, 0.38, 0.2], M.louca, p.louca, { r: 0.03, k: 3 });
    b.with(T.move(0, H, 0.095), () => b.lathe([[0.024, 0], [0.024, 0.004], [0.0005, 0.005]], 22, M.metal, p.metal));
  },
});

const papeleira = peca('Papeleira', 'Banheiro', { // origem na altura do suporte, no meio do rolo
  frente: 'norte', apoio: 'parede',
  campos: { metal: cor('Suporte', PRETO), papel: cor('Papel', 'white') },
  monta(b, p) {
    b.tube([[-0.07, 0, 0], [-0.07, 0, -0.075], [-0.06, 0, -0.08], [0.06, 0, -0.08]], 0.006, 8, M.matte, p.metal, { caps: true });
    b.with([T.move(-0.05, 0, -0.08), T.rotZ(-Math.PI / 2)], () => b.lathe([[0.02, 0], [0.052, 0], [0.052, 0.1], [0.02, 0.1]], 28, M.cotton, p.papel, { crease: 0.6 }));
  },
});

// ---------- box: vidro fixo encostado na parede de -X e passagem livre até a outra (use "espelhado" para inverter)
const vaoBox = (p) => { const x0 = -p.largura / 2; return [x0, x0 + Math.min(p.vidro, p.largura - 0.5), -x0]; }; // sobra sempre 50 cm para entrar
const box = peca('Box de vidro', 'Banheiro', {
  campos: {
    largura: medida('Largura do vão', 2.35, 1, 4), vidro: medida('Largura do vidro', 1.28, 0.5, 2), altura: medida('Altura do vidro', 2, 1.8, 2.3),
    soleira: liga('Soleira de pedra', true), metal: cor('Perfis', PRETO), pedra: cor('Soleira', PEDRA),
  },
  ocupa: (p) => { const [a, c] = vaoBox(p); return [[a, -0.02, c + 0.01, 0.02]]; },
  vidros: (p) => { const [a, c] = vaoBox(p); return [{ eixo: 'z', c: 0, a: [a, c], y: [0.014, p.altura], k: 0.03 }]; },
  monta(b, p) {
    const [x0, x, x1] = vaoBox(p), h = p.altura;
    // perfis finos só onde seguram o vidro; a ponta livre mostra a espessura da chapa, de 8 mm, em vez de um montante
    const mt = metalico(p.metal), o = { r: 0.0015, k: 1 }; b.box([x0, 0, -0.008], [x, 0.014, 0.008], mt, p.metal, { ...o, skip: '-y-x' }); b.box([x0, h, -0.008], [x + 0.004, h + 0.016, 0.008], mt, p.metal, { ...o, skip: '-x' });
    b.box([x - 0.003, 0.014, -0.004], [x, h, 0.004], M.gloss, VIDRO, { skip: '-y+y' }); b.box([x0, 0.014, -0.008], [x0 + 0.012, h, 0.008], mt, p.metal, { ...o, skip: '-x-y+y' });
    b.tube([[x, h + 0.008, 0], [x1, h + 0.008, 0]], 0.0075, 10, mt, p.metal); b.with([T.move(x1, h + 0.008, 0), T.rotZ(Math.PI / 2)], () => b.lathe([[0.02, 0], [0.02, 0.004], [0.008, 0.007]], 18, mt, p.metal));
    // O reforço abraça o vidro de 8 mm. Não avança sobre o vão da porta.
    b.detalhe(d => {
      const vedacao = [.07, .078, .075], inicio = x0 + .012;
      for (const lado of [-1, 1]) {
        const z = lado * .006;
        for (const y of [.014, h - .003]) {
          d.box([inicio, y, z - .002], [x, y + .003, z + .002], M.borracha, vedacao, { r: .0007, k: 1 });
        }
        d.box([inicio, .017, z - .002], [inicio + .003, h - .003, z + .002], M.borracha, vedacao);
        // Presilhas com cabeça sextavada nos cantos superior e inferior.
        for (const y of [.019, h - .020]) {
          d.with([T.move(x - .035, y, 0), T.rotX(lado * Math.PI / 2)], () => {
            d.box([-.028, .004, -.018], [.028, .0105, .018], mt, p.metal, { r: .002, k: 2 });
            for (const u of [-.015, .015]) parafuso(d, [u, .0105, 0]);
          });
        }
      }
      d.with([T.move(x, h + .008, 0), T.rotZ(-Math.PI / 2)], () => {
        d.lathe([[.011, 0], [.011, .024], [.009, .027], [.0074, .027]], 20, mt, p.metal);
        d.lathe([[.0111, .019], [.0111, .021]], 20, M.borracha, vedacao);
      });
    });
    if (p.soleira) b.box([x + 0.01, 0, -0.03], [x1, 0.012, 0.03], M.stone, p.pedra, { r: 0.002, k: 1, skip: '-y' });
  },
});

const chuveiro = peca('Chuveiro', 'Banheiro', { // origem no chão, junto à parede
  frente: 'leste',
  campos: {
    altura: medida('Altura da ducha', 2.04, 1.9, 2.3), braco: medida('Braço', 0.38, 0.25, 0.6), raio: medida('Raio da ducha', 0.12, 0.07, 0.2),
    registros: numero('Registros', 2, 1, 2, true), alturaRegistro: medida('Altura do registro', 1.02, 0.8, 1.3), metal: cor('Metal', PRETO),
  },
  monta(b, p) {
    const y = p.altura, x = p.braco, r = p.raio, v = p.alturaRegistro;
    b.tube([[0, y + 0.06, 0], [x - 0.18, y + 0.08, 0], [x - 0.02, y + 0.08, 0], [x, y + 0.06, 0], [x, y + 0.02, 0]], 0.01, 10, metalico(p.metal), p.metal);
    b.with(T.move(x, y, 0), () => b.lathe([[0.0005, 0], [r, 0], [r + 0.002, 0.006], [r - 0.005, 0.012], [0.02, 0.02], [0.012, 0.03]], 40, metalico(p.metal), p.metal, { crease: 1 }));
    for (let i = 0; i < p.registros; i++) b.with([T.move(0, v + 0.18 * i, 0), T.rotZ(-Math.PI / 2)], () => b.lathe([[0.04, 0], [0.04, 0.008], [0.02, 0.01], [0.02, 0.05], [0.0005, 0.052]], 26, metalico(p.metal), p.metal));
    b.box([0.04, v - 0.01, -0.005], [0.05, v + 0.01, 0.06], metalico(p.metal), p.metal, { r: 0.003 });
  },
});

const nicho = peca('Prateleira de banho', 'Banheiro', { // origem na face de cima da pedra
  apoio: 'parede',
  campos: {
    largura: medida('Largura', 0.6, 0.4, 1.2), profundidade: medida('Profundidade', 0.12, 0.08, 0.2), pedra: cor('Pedra', PEDRA), frascos: numero('Frascos', 3, 0, 3, true),
    frasco1: cor('Primeiro frasco', 'gelo'), frasco2: cor('Segundo frasco', [0.36, 0.17, 0.06]), frasco3: cor('Terceiro frasco', [0.3, 0.36, 0.3]),
  },
  monta(b, p) {
    const w = p.largura, d = p.profundidade;
    b.box([-w / 2, -0.02, 0], [w / 2, 0, d], M.stone, p.pedra, { r: 0.003, k: 1, skip: '-z' });
    for (const [x, h, c] of [[-0.35, 0.2, p.frasco1], [-0.11 / 0.6, 0.17, p.frasco2], [0.05 / 0.6, 0.12, p.frasco3]].slice(0, p.frascos)) b.with(T.move(x * w, 0, d / 2), () => b.lathe([[0.0005, 0], [0.032, 0.001], [0.032, h - 0.03], [0.014, h - 0.018], [0.014, h], [0.0005, h + 0.001]], 22, M.gloss, c, { crease: 0.8 }));
  },
});

const toalheiro = peca('Toalheiro', 'Banheiro', { // origem na altura da barra
  frente: 'oeste', apoio: 'parede',
  campos: { largura: medida('Largura', 0.62, 0.3, 1.2), toalha: liga('Toalha', true), queda: medida('Comprimento da toalha', 0.62, 0.25, 0.8), cor: cor('Toalha', [0.68, 0.66, 0.61]), metal: cor('Barra', PRETO) },
  ocupa: (p) => [[-0.09, -p.largura / 2 - 0.02, 0, p.largura / 2 + 0.02]],
  monta(b, p) {
    const x = -0.07, w = p.largura / 2, t = w - 0.08, L1 = p.queda, L2 = L1 * 0.42 / 0.62; // a parte de trás é mais curta
    b.tube([[0, 0, -w], [x, 0, -w], [x, 0, w], [0, 0, w]], 0.008, 10, metalico(p.metal), p.metal);
    if (!p.toalha) return;
    const r = .011, arco = r * Math.PI / 2;
    // Reservar oito segmentos para que a curva abrace a barra, inclusive em toalhas longas.
    // Em peças estreitas os vértices não vizinhos precisam começar separados
    // por pelo menos a espessura da felpa. Manter uma coluna central.
    const colunas = 2 * Math.min(24, Math.floor(.78*t/.006));
    const tecido = assentar(colunas, 60, (u, v) => {
      const j = v * 60 - 25;
      const a = Math.max(-1, Math.min(1, j/4)) * Math.PI/2;
      const d = Math.max(0, Math.abs(j)-4) * (j<0 ? (L2-arco)/21 : (L1-arco)/31);
      const n = [-Math.sin(a),Math.cos(a),0];
      // A toalha se abre abaixo da barra. As duas abas têm comprimentos
      // diferentes e perdem a simetria à medida que se afastam da dobra.
      const livre = d / ((j<0 ? L2 : L1)-arco);
      const queda = (1 - (1-livre)**4);
      const fase = j<0 ? .09 : 0;
      const prega = (centro,largura) => Math.exp(-(((u-centro-fase)/largura)**2));
      const volume = .80*prega(.10+.12*livre,.093) + prega(.50-.092*livre,.105)
        + .58*prega(.62+.10*livre,.075) + .85*prega(.95-.055*livre,.08);
      const ondula = (j<0?.023:.067)*queda*(.13+volume) * Math.min(1,t/.18);
      const bainha = .059*(u-.5)+.014*noise2(u*4,1,9)+.028*volume-.016*Math.sin(u*6);
      const largura = t*(.78+.13*livre);
      const p = [x+n[0]*(r+ondula), r*n[1]-d+livre*bainha,
        lerp(-largura,largura,u)+.006*noise2(v*4,u,7)+.07*t*Math.sin(livre*4)];
      return {p,n,limite:x*n[0]+r,fixo:Math.abs(j)<=4};
    }, {gramatura:530,passo:.016,espessura:.006});
    // A curva da barra ocupa oito linhas da grade. Cada aba tem seu próprio
    // comprimento de trama para as bainhas terem a mesma largura dos dois lados.
    const distancia = (u,v) => {
      const j = v * 60;
      const fim = j < 21 ? j*(L2-arco)/21 : j>29 ? (60-j)*(L1-arco)/31
        : lerp(L2-arco,L1-arco,(j-21)/8);
      return [Math.min(u,1-u)*1.75*t, fim];
    };
    b.surface(tecido,colunas,60,M.toalhaBarra,p.cor,{dens:70,flip:true,uv:distancia});
    // O fio dobrado acompanha os vértices da simulação, inclusive na volta da barra.
    const vivo = (n, curva, raio) => {
      const caminho = Array.from({length:n+1}, (_,i)=>curva(i/n));
      b.tube(caminho, s=>raio*(1+.07*noise2(s*26,2,18)), 8, M.cotton, p.cor, {dens:48});
    };
    for (const lado of [0,1]) {
      vivo(colunas,u=>tecido(u,lado),.0019);
      vivo(60,v=>tecido(lado,v),.00135);
    }
  },
});

export default {
  'gabinete-banheiro': gabinete, 'espelho-parede': espelho, escovas, 'cesto-toalhas': cesto, 'vaso-sanitario': vaso, papeleira, 'box-banheiro': box, chuveiro, 'nicho-banho': nicho, toalheiro,
};
