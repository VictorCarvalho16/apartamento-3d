// Peças da academia: aparelhos, pesos e acessórios de treino.
import { T, smooth } from '../geometry.js';
import { M } from '../materials.js';
import { C, soft, spline, subdivBox } from '../parts.js';
import { peca, medida, numero, cor } from './campos.js';

const PRETO = [0.028, 0.028, 0.031], deitar = T.rotZ(Math.PI / 2); // deitar: o eixo de um torneado (Y) passa a ser X
const curva = (pontos, n = 16) => Array.from({ length: n + 1 }, (_, i) => spline(pontos, i / n));
const lados = (fn) => { for (const s of [-1, 1]) fn(s); };
const caixa = (b, x0, x1, y0, y1, z0, z1, mat, tint, o) => b.box([Math.min(x0, x1), y0, z0], [Math.max(x0, x1), y1, z1], mat, tint, o);
const disco = (b, c, r, meia, mat, tint, seg = 32) => b.with([T.move(...c), deitar], () => b.lathe([[0.0005, -meia], [r - 0.006, -meia], [r, -meia + 0.006], [r, meia - 0.006], [r - 0.006, meia], [0.0005, meia]], seg, mat, tint));

const esteira = peca('Esteira', 'Academia', { // quem corre olha para a frente (+z), onde fica o painel
  campos: { largura: medida('Largura', 0.84, 0.74, 0.96), comprimento: medida('Comprimento', 1.86, 1.6, 2.1), corpo: cor('Corpo', [0.05, 0.052, 0.056]), detalhe: cor('Detalhe', 'terracotta'), lona: cor('Lona', PRETO), metal: cor('Colunas', [0.32, 0.32, 0.33]) },
  ocupa: (p) => [[-p.largura / 2, -p.comprimento / 2, p.largura / 2, p.comprimento / 2]],
  monta(b, p) {
    const w = p.largura / 2, z1 = p.comprimento / 2, z0 = -z1, f = w - 0.12, xc = w - 0.055, zc = z1 - 0.42;
    b.box([-f, 0.095, z0 + 0.035], [f, 0.185, z1 - 0.36], M.borracha, p.lona, { r: 0.035, k: 3 }); b.box([-0.05, 0.1851, z0 + 0.32], [0.05, 0.1856, z0 + 0.36], M.paint, [0.3, 0.3, 0.3], { skip: '-y' });
    lados((s) => {
      caixa(b, s * (f + 0.005), s * (w - 0.012), 0.075, 0.196, z0 + 0.05, z1 - 0.3, M.plastic, p.corpo, { r: 0.014 }); caixa(b, s * (f + 0.012), s * (w - 0.02), 0.19, 0.2, z0 + 0.095, z1 - 0.46, M.inox, [0.42, 0.42, 0.43], { r: 0.003, k: 1 });
      caixa(b, s * (w - 0.0135), s * (w - 0.008), 0.125, 0.15, z0 + 0.12, z1 - 0.5, M.paint, p.detalhe, { r: 0.002, k: 1 });
      caixa(b, s * (f - 0.002), s * w, 0.06, 0.205, z0, z0 + 0.09, M.plastic, PRETO, { r: 0.025, k: 3 });
      for (const z of [z0 + 0.12, z1 - 0.2]) b.with(T.move(s * (w - 0.08), 0, z), () => b.lathe([[0.028, 0], [0.028, 0.012], [0.014, 0.014], [0.014, 0.08]], 16, M.plastic, PRETO));
      b.tube(curva([[s * xc, 0.12, z1 - 0.26], [s * xc, 0.6, z1 - 0.34], [s * xc, 1.02, zc], [s * (xc - 0.012), 1.16, zc - 0.01]]), 0.027, 14, M.metal, p.metal);
      b.tube(curva([[s * xc, 0.97, zc], [s * xc, 0.985, zc - 0.16], [s * xc, 0.95, zc - 0.36], [s * xc, 0.92, zc - 0.5]]), 0.019, 12, M.borracha, PRETO, { caps: true });
    });
    subdivBox(b, [-w + 0.015, 0.05, z1 - 0.44], [w - 0.015, 0.285, z1], 0.07, M.plastic, p.corpo);
    b.tube([[-xc, 0.98, zc], [xc, 0.98, zc]], 0.017, 12, M.borracha, PRETO);
    b.with([T.move(0, 1.2, zc), T.rotX(0.38)], () => { // painel inclinado para quem corre
      b.box([-w + 0.02, -0.13, 0], [w - 0.02, 0.21, 0.05], M.plastic, p.corpo, { r: 0.02, k: 3 });
      b.box([-0.2, -0.035, -0.004], [0.2, 0.18, 0.004], M.black, [0.012, 0.014, 0.018], { r: 0.003, k: 1 }); const tela = (x0, x1, y0, y1, tint) => b.box([x0, y0, -0.0052], [x1, y1, -0.0042], M.paint, tint, { skip: '+z' });
      for (let i = 0; i < 11; i++) { const x = -0.165 + i * 0.03; tela(x, x + 0.02, 0.02, 0.035 + 0.05 * Math.abs(Math.sin(i * 0.9 + 0.5)), [0.05, 0.42, 0.3]); } for (const x of [-0.11, 0, 0.11]) { tela(x - 0.035, x + 0.035, 0.122, 0.146, [0.62, 0.64, 0.6]); tela(x - 0.022, x + 0.022, 0.106, 0.112, [0.2, 0.21, 0.22]); } // percurso e números
      b.box([-0.045, -0.105, -0.008], [0.045, -0.06, 0.004], M.plastic, [0.5, 0.04, 0.03], { r: 0.004 });
      lados((s) => { for (let i = 0; i < 3; i++) { const x = s * (0.1 + i * 0.045); b.box([x - 0.016, -0.1, -0.006], [x + 0.016, -0.066, 0.004], M.plastic, [0.3, 0.3, 0.31], { r: 0.003, k: 1 }); } });
    });
  },
});

const bicicleta = peca('Bicicleta ergométrica', 'Academia', { // quem pedala olha para a frente (+z)
  campos: { selim: medida('Altura do selim', 0.96, 0.8, 1.1), cor: cor('Quadro', [0.05, 0.052, 0.056]), detalhe: cor('Volante', 'terracotta'), metal: cor('Metal', 'steel') },
  ocupa: () => [[-0.26, -0.55, 0.26, 0.6]],
  monta(b, p) {
    const q = (a, c, r) => b.tube([a, c], r, 14, M.paint, p.cor, { caps: true }), eixo = [0, 0.33, 0], roda = [0, 0.33, 0.37], cabeca = [0, 0.8, 0.27];
    for (const z of [-0.48, 0.53]) { b.tube([[-0.23, 0.05, z], [0.23, 0.05, z]], 0.03, 14, M.paint, p.cor); lados((s) => disco(b, [s * 0.235, 0.05, z], 0.042, 0.022, M.borracha, PRETO, 20)); }
    q([0, 0.06, -0.48], [0, 0.06, 0.53], 0.03); q([0, 0.06, -0.12], [0, 0.66, -0.2], 0.031); q([0, 0.6, -0.19], cabeca, 0.029); q([0, 0.12, -0.1], [0, 0.33, 0.02], 0.026);
    lados((s) => b.tube([[s * 0.045, 0.06, 0.45], [s * 0.045, 0.33, 0.37], [s * 0.035, 0.7, 0.29], [0, 0.8, 0.27]], 0.017, 12, M.paint, p.cor));
    disco(b, roda, 0.225, 0.014, M.cromo, [0.5, 0.5, 0.51], 48); disco(b, roda, 0.165, 0.017, M.paint, p.detalhe, 40); disco(b, roda, 0.04, 0.05, M.metal, p.metal, 20);
    // capa da corrente: vai do pedal ao volante, mais fina na frente
    b.with((v) => [v[0], v[2] > 0.1 ? 0.33 + (v[1] - 0.33) * (1 - 0.45 * smooth(0.1, 0.42, v[2])) : v[1], v[2]], () => subdivBox(b, [0.052, 0.235, -0.1], [0.085, 0.425, 0.42], 0.015, M.plastic, p.cor));
    b.tube([[-0.1, 0.33, 0], [0.115, 0.33, 0]], 0.014, 12, M.metal, p.metal, { caps: true });
    lados((s) => { const x = s * 0.112, y = eixo[1] + s * 0.165; b.tube([[x, eixo[1], 0], [x, y, 0.03 * s]], 0.012, 10, M.metal, p.metal, { caps: true }); caixa(b, s * 0.125, s * 0.215, y - 0.013, y + 0.013, 0.03 * s - 0.05, 0.03 * s + 0.05, M.plastic, PRETO, { r: 0.006 }); });
    b.tube([[0, 0.64, -0.197], [0, p.selim - 0.05, -0.197 - (p.selim - 0.69) * 0.13]], 0.021, 14, M.metal, p.metal);
    b.with([T.move(0, p.selim - 0.055, -0.21 - (p.selim - 0.69) * 0.13), (v) => [v[0] * (1 - 0.72 * smooth(-0.04, 0.12, v[2])), v[1], v[2]]], () => soft(b, [-0.115, 0, -0.12], [0.115, 0.06, 0.16], 0.026, M.couro, PRETO, [0, 0.012, 0]));
    b.tube([cabeca, [0, 1.06, 0.235]], 0.021, 14, M.metal, p.metal);
    b.tube(curva([[-0.21, 1.13, 0.42], [-0.225, 1.1, 0.24], [-0.12, 1.07, 0.225], [0, 1.065, 0.232], [0.12, 1.07, 0.225], [0.225, 1.1, 0.24], [0.21, 1.13, 0.42]], 28), 0.016, 12, M.borracha, PRETO, { caps: true });
    b.with([T.move(0, 1.13, 0.27), T.rotX(0.5)], () => { b.box([-0.065, -0.045, 0], [0.065, 0.05, 0.022], M.plastic, PRETO, { r: 0.008 }); b.box([-0.05, -0.025, -0.002], [0.05, 0.04, 0.002], M.black, [0.012, 0.014, 0.018]); });
  },
});

function halter(b, r, tint, metal) { // deitado no eixo z, com o centro na origem
  const m = 0.062, t = r * 0.95; b.with(T.rotX(Math.PI / 2), () => {
    b.lathe([[0.0145, -m], [0.0135, -m * 0.6], [0.0165, 0], [0.0135, m * 0.6], [0.0145, m]], 14, M.cromo, metal, { crease: 2 });
    lados((s) => b.with([T.move(0, s * (m + t / 2), 0), T.scale(1), (v) => [v[0], v[1] * s, v[2]]], () => {
      b.lathe([[0.02, -t / 2], [r * 0.76, -t / 2], [r, -t / 2 + r * 0.24], [r, t / 2 - r * 0.24], [r * 0.76, t / 2], [r * 0.62, t / 2]], 24, M.borracha, tint, { crease: 0.6 });
      b.lathe([[r * 0.62, t / 2 - 0.0005], [r * 0.58, t / 2 + 0.002], [r * 0.2, t / 2 + 0.002]], 20, M.inox, [0.5, 0.5, 0.51], { crease: 2 }); b.lathe([[r * 0.2, t / 2 + 0.002], [r * 0.18, t / 2 - 0.001], [0.0005, t / 2 - 0.001]], 10, M.metal, [0.12, 0.12, 0.125]);
    }));
  });
}
const suporteHalteres = peca('Suporte com halteres', 'Academia', {
  campos: { largura: medida('Largura', 1.6, 0.9, 2.4), niveis: numero('Níveis', 3, 2, 3, true), cor: cor('Estrutura', [0.05, 0.052, 0.056]), pesos: cor('Pesos', PRETO), metal: cor('Pegadas', 'steel') },
  ocupa: (p) => [[-p.largura / 2, 0, p.largura / 2, 0.58]],
  monta(b, p) {
    const w = p.largura / 2, n = p.niveis, alto = 0.2 + (n - 1) * 0.32, o = { r: 0.006, k: 2 };
    lados((s) => {
      const x = s * (w - 0.03); caixa(b, x - 0.03, x + 0.03, 0, 0.05, 0.02, 0.57, M.paint, p.cor, o);
      b.with((v) => [v[0], v[1], v[2] - (v[1] - 0.05) * 0.38], () => caixa(b, x - 0.025, x + 0.025, 0.05, alto + 0.1, 0.36, 0.42, M.paint, p.cor, o));
    });
    for (let i = 0; i < n; i++) {
      const r = [0.086, 0.07, 0.054][i], y = 0.2 + i * 0.32, zc = 0.36 - (y - 0.05) * 0.38 + 0.03, passo = 2 * r + 0.028, k = Math.floor((p.largura - 0.14) / passo);
      b.with([T.move(0, y, zc), T.rotX(0.26)], () => { // bandeja caída para a frente, para ler e pegar o peso
        for (const z of [-0.105, 0.105]) b.box([-w + 0.056, -0.02, z - 0.035], [w - 0.056, 0, z + 0.035], M.paint, p.cor, { r: 0.004, k: 1 });
        b.box([-w + 0.056, -0.02, 0.141], [w - 0.056, 0.022, 0.149], M.inox, [0.5, 0.5, 0.51], { r: 0.003, k: 1 }); for (const z of [-0.105, 0.105]) b.box([-w + 0.06, 0, z - 0.02], [w - 0.06, 0.004, z + 0.02], M.borracha, PRETO, { skip: '-y' });
        for (let j = 0; j < k; j++) b.with(T.move((j - (k - 1) / 2) * passo, r + 0.004, 0), () => halter(b, r, p.pesos, p.metal));
      });
    }
  },
});

const banco = peca('Banco de treino', 'Academia', { // a pessoa senta em +z e apoia as costas em -z
  campos: { altura: medida('Altura do assento', 0.45, 0.4, 0.52), inclinacao: numero('Inclinação do encosto, em graus', 30, 0, 80), cor: cor('Estofado', PRETO), estrutura: cor('Estrutura', [0.05, 0.052, 0.056]) },
  ocupa: () => [[-0.24, -0.68, 0.24, 0.58]],
  monta(b, p) {
    const h = p.altura - 0.07, a = p.inclinacao * Math.PI / 180, o = { r: 0.008 }, cx = -0.45 * Math.cos(a), sy = 0.45 * Math.sin(a);
    for (const [z, m] of [[-0.6, 0.23], [0.5, 0.17]]) { b.box([-m, 0.012, z - 0.03], [m, 0.062, z + 0.03], M.paint, p.estrutura, o); lados((s) => caixa(b, s * (m - 0.05), s * (m + 0.004), 0, 0.066, z - 0.034, z + 0.034, M.borracha, PRETO, { r: 0.008 })); }
    b.box([-0.03, 0.02, -0.57], [0.03, 0.075, 0.47], M.paint, p.estrutura, o); b.box([-0.028, 0.07, 0.06], [0.028, h, 0.12], M.paint, p.estrutura, o); b.box([-0.03, h - 0.045, 0.02], [0.03, h - 0.001, 0.38], M.paint, p.estrutura, o);
    b.tube([[0, 0.07, -0.4], [0, h - 0.02 + sy, 0.04 + cx]], 0.02, 12, M.cromo, C.steel); b.tube([[-0.05, 0.1, -0.4], [0.05, 0.1, -0.4]], 0.012, 10, M.cromo, C.steel, { caps: true });
    const vivo = (x, z0, z1) => { const q = 0.03, l = []; for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const g = (a + i / 4) * Math.PI / 2; l.push([sx * (x - q) + q * Math.cos(g), 0, (sz > 0 ? z1 - q : z0 + q) + q * Math.sin(g)]); } b.tube([...l, l[0]], 0.0035, 6, M.couro, p.cor.map((c) => c * 0.45)); }; // costura em volta do estofado
    soft(b, [-0.16, h, 0.08], [0.16, h + 0.07, 0.42], 0.022, M.couro, p.cor, [0, 0.008, 0], 12); b.with(T.move(0, h + 0.045, 0), () => vivo(0.161, 0.079, 0.421)); b.box([-0.14, h - 0.001, 0.1], [0.14, h + 0.004, 0.4], M.matte, PRETO);
    b.with([T.move(0, h, 0.055), T.rotX(a)], () => { b.box([-0.03, -0.04, -0.72], [0.03, -0.001, -0.01], M.paint, p.estrutura, o); soft(b, [-0.145, 0, -0.82], [0.145, 0.07, 0], 0.022, M.couro, p.cor, [0, 0.008, 0], 12); b.with(T.move(0, 0.045, 0), () => vivo(0.146, -0.821, 0.001)); });
  },
});

const estacao = peca('Estação de musculação', 'Academia', {
  campos: { altura: medida('Altura', 2.1, 1.95, 2.3), placas: numero('Placas de peso', 15, 8, 18, true), cor: cor('Estrutura', [0.05, 0.052, 0.056]), estofado: cor('Estofado', 'terracotta'), metal: cor('Metal', 'steel') },
  ocupa: () => [[-0.48, 0, 0.48, 1.4]],
  monta(b, p) {
    const h = p.altura, o = { r: 0.008 }, viga = (a, c) => b.box(a, c, M.paint, p.cor, o), cabo = (l) => b.tube(l, 0.0045, 8, M.matte, PRETO), zl = 1.0;
    lados((s) => { viga([s * 0.27 - 0.03, 0.07, 0.03], [s * 0.27 + 0.03, h, 0.09]); viga([s * 0.27 - 0.03, 0, 0.02], [s * 0.27 + 0.03, 0.069, 1.34]); b.tube([[s * 0.1, 0.07, 0.17], [s * 0.1, h - 0.07, 0.17]], 0.011, 10, M.cromo, p.metal); });
    viga([-0.46, 0, 1.341], [0.46, 0.06, 1.4]); viga([-0.239, 0, 0.03], [0.239, 0.069, 0.28]); viga([-0.239, h - 0.07, 0.03], [0.239, h, 0.09]); viga([-0.035, h - 0.07, 0.091], [0.035, h - 0.001, zl + 0.03]); viga([-0.239, h - 0.07, 0.14], [0.239, h - 0.03, 0.2]); viga([-0.239, 0.005, 0.46], [0.239, 0.065, 0.53]); viga([-0.035, 0.066, 0.46], [0.035, h - 0.071, 0.53]);
    for (let i = 0; i < p.placas; i++) { const y = 0.085 + i * 0.05; b.box([-0.165, y, 0.105], [0.165, y + 0.045, 0.235], M.metal, [0.2, 0.2, 0.21], { r: 0.006, k: 1 }); b.box([-0.02, y + 0.014, 0.2355], [0.02, y + 0.031, 0.237], M.paint, C.white, { skip: '-z' }); }
    const topo = 0.085 + p.placas * 0.05; b.box([-0.012, topo - 0.22, 0.238], [0.012, topo - 0.2, 0.275], M.plastic, [0.55, 0.32, 0.03], { r: 0.004 }); cabo([[0, topo - 0.005, 0.17], [0, h - 0.09, 0.17]]);
    for (const z of [0.21, zl]) disco(b, [0, h - 0.115, z], 0.048, 0.012, M.plastic, PRETO, 24); lados((s) => caixa(b, s * 0.014, s * 0.02, h - 0.14, h - 0.069, zl - 0.02, zl + 0.02, M.metal, p.metal));
    // barra das costas
    const yb = h - 0.36; cabo([[0, h - 0.115, zl + 0.048], [0, yb, zl + 0.048]]); b.tube(curva([[-0.5, yb - 0.12, zl + 0.048], [-0.38, yb - 0.02, zl + 0.048], [-0.2, yb, zl + 0.048], [0.2, yb, zl + 0.048], [0.38, yb - 0.02, zl + 0.048], [0.5, yb - 0.12, zl + 0.048]], 24), 0.014, 12, M.cromo, p.metal, { caps: true });
    // assento, encosto e roletes das pernas
    viga([-0.03, 0.39, 0.531], [0.03, 0.439, 0.99]); b.tube([[0, 0.06, 1.36], [0, 0.4, 0.96]], 0.026, 12, M.paint, p.cor);
    subdivBox(b, [-0.19, 0.44, 0.6], [0.19, 0.515, 1.0], 0.028, M.couro, p.estofado); subdivBox(b, [-0.145, 0.6, 0.531], [0.145, 1.28, 0.6], 0.028, M.couro, p.estofado);
    b.tube([[0, 0.41, 1.02], [0, 0.17, 1.1]], 0.02, 12, M.metal, p.metal);
    for (const [y, z] of [[0.41, 1.045], [0.17, 1.125]]) { b.tube([[-0.23, y, z], [0.23, y, z]], 0.012, 10, M.metal, p.metal); lados((s) => disco(b, [s * 0.145, y, z], 0.046, 0.085, M.borracha, PRETO, 24)); }
    // braços do supino
    b.tube([[-0.2, 1.4, 0.5], [0.2, 1.4, 0.5]], 0.028, 14, M.metal, p.metal);
    lados((s) => { b.tube(curva([[s * 0.17, 1.4, 0.5], [s * 0.36, 1.38, 0.52], [s * 0.42, 1.2, 0.62], [s * 0.42, 1.03, 0.76]]), 0.021, 12, M.paint, p.cor); b.tube([[s * 0.42, 1.03, 0.76], [s * 0.42, 1.01, 0.9]], 0.018, 12, M.borracha, PRETO, { caps: true }); });
  },
});

const bola = peca('Bola de pilates', 'Academia', {
  campos: { raio: medida('Raio', 0.32, 0.2, 0.4), cor: cor('Cor', 'petroleo') },
  ocupa: (p) => [[-p.raio * 0.8, -p.raio * 0.8, p.raio * 0.8, p.raio * 0.8]],
  monta(b, p) { b.with((q) => [q[0], Math.max(0.001, q[1]), q[2]], () => b.sphere([0, p.raio * 0.985, 0], p.raio, M.plastic, p.cor, 40)); },
});

const espaldar = peca('Espaldar de madeira', 'Academia', {
  campos: { largura: medida('Largura', 0.9, 0.7, 1.2), altura: medida('Altura', 2.35, 1.8, 2.6), madeira: cor('Madeira', 'lightOak') },
  ocupa: (p) => [[-p.largura / 2, 0, p.largura / 2, 0.13]],
  monta(b, p) {
    const w = p.largura / 2, n = Math.round((p.altura - 0.25) / 0.16);
    for (const s of [-1, 1]) b.box([Math.min(s * w, s * (w - 0.035)), 0, 0.004], [Math.max(s * w, s * (w - 0.035)), p.altura, 0.11], M.wood, p.madeira, { r: 0.006, k: 2 });
    for (let i = 0; i < n; i++) { const y = 0.16 + i * (p.altura - 0.25) / (n - 1), z = i === n - 1 ? 0.125 : 0.07; b.tube([[-w + 0.034, y, z], [w - 0.034, y, z]], 0.018, 12, M.wood, p.madeira, { dens: 40 }); }
  },
});
const relogio = peca('Relógio de parede', 'Academia', {
  apoio: 'parede', campos: { raio: medida('Raio', 0.17, 0.1, 0.3), aro: cor('Aro', [0.02, 0.02, 0.022]), fundo: cor('Mostrador', 'white') },
  monta(b, p) {
    const r = p.raio, PRETO = [0.02, 0.02, 0.022];
    b.with(T.rotX(Math.PI / 2), () => { b.lathe([[r, 0], [r, 0.03], [r - 0.012, 0.034], [r - 0.016, 0.022]], 40, M.plastic, p.aro); b.lathe([[r - 0.015, 0.02], [0.0005, 0.02]], 40, M.paint, p.fundo); b.lathe([[0.009, 0.02], [0.009, 0.029], [0.0005, 0.03]], 14, M.plastic, PRETO); });
    const traco = (a, l0, l1, e, z) => b.with([T.rotZ(-a), T.move(0, 0, z)], () => b.box([-e / 2, l0, 0], [e / 2, l1, 0.001], M.paint, PRETO, { skip: '-z' }));
    for (let i = 0; i < 12; i++) traco(i * Math.PI / 6, r * (i % 3 ? 0.76 : 0.68), r * 0.84, i % 3 ? 0.005 : 0.009, 0.0202);
    traco(10.15 * Math.PI / 6, -0.02, r * 0.45, 0.01, 0.0235); traco(9 * Math.PI / 30, -0.025, r * 0.7, 0.007, 0.0255);
  },
});

export default { espaldar, 'relogio-parede': relogio, esteira, 'bicicleta-ergometrica': bicicleta, 'estacao-musculacao': estacao, 'suporte-halteres': suporteHalteres, 'banco-treino': banco, 'bola-pilates': bola };
