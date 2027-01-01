// Peças do escritório: mesa de trabalho, o que fica em cima e em volta dela, e a cadeira.
import { T } from '../geometry.js';
import { M } from '../materials.js';
import { C, subdivBox, soft, assentou, encostou } from '../parts.js';
import { peca, medida, numero, cor, liga, interno } from './campos.js';

const escrivaninha = peca('Escrivaninha', 'Escritório', {
  frente: 'oeste',
  campos: { largura: medida('Largura', 1.4, 0.8, 2.2), profundidade: medida('Profundidade', 0.62, 0.45, 0.9), altura: medida('Altura', 0.75, 0.65, 1.1), tampo: cor('Tampo', 'lightOak'), pes: cor('Pés', 'black'), folga: interno('Folga da parede', 0.02) },
  topo: (p) => p.altura,
  ocupa: (p) => [[-p.folga - p.profundidade - 0.01, -p.largura / 2 - 0.02, 0, p.largura / 2 + 0.02]],
  monta(b, p) {
    const x1 = -p.folga, x0 = x1 - p.profundidade, z1 = p.largura / 2, z0 = -z1, y = p.altura, leg = 0.035, o = { r: 0.003, k: 1 };
    b.box([x0, y - 0.03, z0], [x1, y, z1], M.wood, p.tampo, { r: 0.004, k: 2, grain: 2, dens: 120 });
    for (const z of [z0 + 0.03, z1 - 0.03 - leg]) {
      b.box([x0 + 0.03, 0, z], [x0 + 0.03 + leg, y - 0.03, z + leg], M.matte, p.pes, o); b.box([x1 - 0.05 - leg, 0, z], [x1 - 0.05, y - 0.03, z + leg], M.matte, p.pes, o);
      b.box([x0 + 0.03 + leg, 0.04, z], [x1 - 0.05 - leg, 0.04 + leg, z + leg], M.matte, p.pes, o);
    }
    b.box([x1 - 0.085, y - 0.3, z0 + 0.065], [x1 - 0.06, y - 0.05, z1 - 0.065], M.matte, p.pes, o);
  },
});

const gaveteiro = peca('Gaveteiro', 'Escritório', {
  frente: 'oeste',
  campos: { largura: medida('Largura', 0.4, 0.3, 0.8), profundidade: medida('Profundidade', 0.485, 0.35, 0.6), altura: medida('Altura', 0.62, 0.4, 0.9), gavetas: numero('Gavetas', 3, 1, 5, true), cor: cor('Cor', [0.7, 0.69, 0.66]), puxador: cor('Puxadores', 'steel') },
  topo: (p) => p.altura,
  ocupa: (p) => [[-p.profundidade - 0.01, -p.largura / 2, 0, p.largura / 2]],
  monta(b, p) {
    const w = p.largura / 2, xf = -p.profundidade, xc = xf + 0.015, n = p.gavetas, passo = (p.altura - 0.065) / n, g = passo - 0.007;
    b.box([xc, 0.05, -w], [0, p.altura, w], M.paint, p.cor, { r: 0.004 });
    for (let i = 0; i < n; i++) {
      const y = 0.065 + i * passo, ym = y + g / 2 - 0.004;
      b.box([xf, y, -w + 0.006], [xc, y + g, w - 0.006], M.paint, p.cor, { r: 0.003, k: 1 }); b.box([xf - 0.012, ym, -0.06], [xf, ym + 0.01, 0.06], M.metal, p.puxador, { r: 0.003, k: 1 });
    }
    for (const x of [xc + 0.04, -0.04]) for (const z of [-w + 0.04, w - 0.04]) b.sphere([x, 0.026, z], 0.025, M.plastic, C.black, 10);
  },
});

const monitor = peca('Monitor', 'Escritório', {
  frente: 'oeste', apoio: 'mesa', // origem na mesa, no plano da tela
  campos: { largura: medida('Largura', 0.616, 0.45, 1), altura: medida('Altura da tela', 0.367, 0.27, 0.5), centro: medida('Altura do centro da tela', 0.365, 0.25, 0.5), moldura: cor('Moldura', 'black'), pe: cor('Pé', [0.3, 0.3, 0.31]) },
  monta(b, p) {
    const w = p.largura / 2, h = p.altura / 2, y = Math.max(p.centro, h + 0.04), ya = y - h - 0.0015, yb = y + h - 0.0015, lombo = Math.min(0.11, h - 0.03);
    b.box([0, ya, -w], [0.016, yb, w], M.plastic, p.moldura, { r: 0.004 });
    b.box([0.016, y - lombo, -0.15], [0.05, y + lombo, 0.15], M.plastic, p.moldura, { r: 0.015, k: 3 });
    b.quad([-0.0007, ya + 0.013, -w + 0.006], [0, 0, 2 * w - 0.012], [0, 2 * h - 0.018, 0], M.screen, [0.5, 0.5, 0.5], { uv01: true });
    b.box([0.05, 0.012, -0.025], [0.068, y + 0.04, 0.025], M.metal, p.pe, { r: 0.004 }); b.box([-0.06, 0.0005, -0.13], [0.12, 0.012, 0.13], M.metal, p.pe, { r: 0.005 });
  },
});

// larguras das teclas em cada fileira, da mais distante para a da barra de espaço
const um = (n) => Array(n).fill(1), FILEIRAS = [[...um(13), 1.9], [1.4, ...um(12), 1.5], [1.7, ...um(11), 2], [2, ...um(11), 2.35], [1.3, 1.3, 1.3, 6.4, 1.3, 1.3, 1.3, 1.3]];
const teclado = peca('Teclado', 'Escritório', {
  frente: 'oeste', apoio: 'mesa',
  campos: { corpo: cor('Corpo', [0.45, 0.45, 0.46]), teclas: cor('Teclas', [0.62, 0.62, 0.61]), especiais: cor('Teclas largas', [0.3, 0.3, 0.31]) },
  monta(b, p) {
    b.box([-0.063, 0, -0.18], [0.063, 0.014, 0.18], M.metal, p.corpo, { r: 0.004 });
    FILEIRAS.forEach((ws, r) => {
      const x = 0.045 - r * 0.0225, u = 0.342 / ws.reduce((a, c) => a + c, 0); let z = -0.171;
      for (const w of ws) { b.box([x - 0.0098, 0.013, z + 0.001], [x + 0.0098, 0.0185, z + w * u - 0.001], M.plastic, w > 1.2 ? p.especiais : p.teclas, { skip: '-y', dens: 30 }); z += w * u; }
    });
  },
});
const mouse = peca('Mouse', 'Escritório', {
  frente: 'oeste', apoio: 'mesa', campos: { cor: cor('Cor', [0.03, 0.03, 0.033]) },
  monta(b, p) { b.surface((u, v) => { const a = v * Math.PI * 2, r = Math.sin(u * Math.PI / 2); return [0.055 * r * Math.cos(a), 0.034 * Math.pow(Math.max(0, 1 - r * r), 0.42), 0.032 * r * Math.sin(a)]; }, 10, 24, M.plastic, p.cor, { flip: true, eps: 0.01 }); },
});

const caneca = peca('Caneca', 'Objetos', {
  frente: 'oeste', apoio: 'mesa', // alça à direita de quem está sentado à mesa, em -z
  campos: { cor: cor('Cor', [0.6, 0.55, 0.47]), bebida: cor('Bebida', [0.035, 0.015, 0.007]) },
  monta(b, p) {
    b.lathe([[0.0005, 0.001], [0.034, 0.001], [0.039, 0.006], [0.04, 0.09], [0.0385, 0.093], [0.036, 0.09], [0.035, 0.07]], 28, M.gloss, p.cor, { crease: 1.2, dens: 120 });
    b.lathe([[0.0355, 0.071], [0.0005, 0.0711]], 20, M.gloss, p.bebida);
    b.tube(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [0, 0.048 + 0.028 * Math.sin(a), -0.037 - 0.026 * Math.cos(a)]; }), 0.0052, 8, M.gloss, p.cor);
  },
});
const caneta = peca('Caneta', 'Objetos', { // deitada, com o centro do corpo na altura do item
  apoio: 'mesa', campos: { cor: cor('Cor', 'brass') },
  monta(b, p) { b.tube([[0, 0, -0.07], [0, 0, 0.055], [0, -0.001, 0.069]], (t) => (t > 0.9 ? 0.001 : 0.004), 8, M.metal, p.cor, { caps: true }); },
});
const LAPIS = [[0.5, 0.3, 0.05], C.black, [0.05, 0.12, 0.3], [0.45, 0.07, 0.05]];
const portaLapis = peca('Porta-lápis', 'Objetos', {
  apoio: 'mesa', campos: { cor: cor('Cor', 'sage'), lapis: numero('Lápis e canetas', 4, 0, 8, true) },
  monta(b, p) {
    b.lathe([[0.0005, 0.001], [0.036, 0.001], [0.037, 0.095], [0.034, 0.095], [0.034, 0.02]], 24, M.matte, p.cor, { dens: 100 });
    for (let i = 0; i < p.lapis; i++) { const a = i * 1.7, c = Math.cos(a), s = Math.sin(a); b.tube([[0.015 * c, 0.02, 0.015 * s], [0.03 * c, 0.15 + 0.012 * (i % 4), 0.03 * s]], 0.0038, 7, M.plastic, LAPIS[i % 4], { caps: true }); }
  },
});

const prateleira = peca('Prateleira', 'Escritório', {
  frente: 'oeste', apoio: 'parede', // origem embaixo da tábua
  campos: { largura: medida('Largura', 1.28, 0.4, 2.4), profundidade: medida('Profundidade', 0.24, 0.14, 0.4), espessura: medida('Espessura', 0.028, 0.018, 0.05), madeira: cor('Madeira', 'lightOak'), suporte: cor('Suportes', 'black'), recuos: interno('Distância dos suportes às pontas', [0.17, 0.155]) },
  topo: (p) => p.espessura,
  monta(b, p) {
    const w = p.largura / 2, x0 = -p.profundidade, [ra, rb] = p.recuos.map((r) => Math.min(r, p.largura * 0.2)), za = -w + ra, zb = w - rb - 0.025, n = Math.max(2, Math.ceil((zb - za) / 1.2) + 1); // no máximo 1,2 m entre suportes
    b.box([x0, 0, -w], [0, p.espessura, w], M.wood, p.madeira, { r: 0.003, k: 1, grain: 2, skip: '+x' });
    for (let i = 0; i < n; i++) { const z = za + (zb - za) * i / (n - 1); b.box([x0 + 0.04, -0.006, z], [-0.006, 0, z + 0.025], M.matte, p.suporte); b.box([-0.006, -0.14, z], [0, 0, z + 0.025], M.matte, p.suporte, { skip: '+x' }); }
  },
});

const cesto = peca('Cesto de lixo', 'Escritório', {
  campos: { altura: medida('Altura', 0.28, 0.2, 0.5), raio: medida('Raio da boca', 0.13, 0.09, 0.2), cor: cor('Cor', [0.06, 0.06, 0.062]) },
  ocupa: (p) => [[-p.raio, -p.raio, p.raio, p.raio]],
  monta(b, p) {
    const r = p.raio, f = r / 1.3, h = p.altura;
    b.lathe([[0.0005, 0.004], [f, 0.004], [r, h], [r - 0.003, h], [f - 0.002, 0.01]], 32, M.matte, p.cor); b.lathe([[f - 0.002, 0.012], [0.0005, 0.013]], 20, M.matte, p.cor);
  },
});

const cadeira = peca('Cadeira de escritório', 'Escritório', {
  frente: 'sul',
  campos: { assento: medida('Altura do assento', 0.505, 0.42, 0.6), bracos: liga('Braços', true), tecido: cor('Tecido', [0.17, 0.18, 0.18]), plastico: cor('Plástico', [0.03, 0.03, 0.032]), metal: cor('Metal', 'steel') },
  ocupa: () => [[-0.3, -0.3, 0.3, 0.3]],
  monta(b, p) {
    const sobe = p.assento - 0.505, bk = p.plastico; // o pistão estica; o resto sobe junto
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a);
      b.tube([[0.02 * c, 0.105, 0.02 * s], [0.14 * c, 0.095, 0.14 * s], [0.27 * c, 0.072, 0.27 * s], [0.29 * c, 0.068, 0.29 * s]], (t) => 0.024 - 0.01 * t, 10, M.metal, p.metal, { caps: true });
      for (const o of [-0.013, 0.013]) b.with([T.move(0.28 * c - s * o, 0.028, 0.28 * s + c * o), T.rotY(-a), T.rotX(Math.PI / 2)], () => b.lathe([[0.0005, -0.01], [0.024, -0.01], [0.028, -0.006], [0.028, 0.006], [0.024, 0.01], [0.0005, 0.01]], 16, M.plastic, bk));
    }
    b.lathe([[0.028, 0.07], [0.028, 0.24], [0.016, 0.242], [0.016, 0.42 + sobe]], 18, M.metal, p.metal);
    b.with(T.move(0, sobe, 0), () => {
      b.box([-0.13, 0.4, -0.13], [0.13, 0.43, 0.13], M.plastic, bk, { r: 0.012 });
      // assento e encosto curvos
      b.with((q) => [q[0], q[1] + 0.09 * q[0] * q[0] - (q[2] > 0.1 ? 0.5 * (q[2] - 0.1) ** 2 : 0), q[2]], () => {
        const gasto = assentou(b.seed, 0.02, 0.006);
        soft(b, [-0.248, 0.43, -0.228], [0.248, 0.498, 0.256], 0.033, M.uphol, p.tecido, [0.008, 0.016, 0.01], 18, { vivo: [1, 1], jeito: (m, q) => { const [x, y, z] = gasto(m, q); return [x, Math.max(0.43, y), z]; } });
      });
      b.with([T.move(0, 0.62, -0.25), T.rotX(-0.13), (q) => [q[0], q[1], q[2] + 0.55 * q[0] * q[0] + 0.12 * (q[1] - 0.14) ** 2]], () => {
        const gasto = encostou(b.seed + 1, 1, 0); // sem pregas: o encosto é fino, e elas dobrariam o pano sobre si mesmo; o estofado cresce para a frente; atrás fica a concha de plástico
        soft(b, [-0.222, -0.018, -0.025], [0.222, 0.466, 0.033], 0.029, M.uphol, p.tecido, [0.008, 0.008, 0.02], 18, { vivo: [2, 1], jeito: (m, q) => { const [x, y, z] = gasto(m, q); return [x, y, Math.max(-0.025, z)]; } }); subdivBox(b, [-0.2, 0.02, -0.04], [0.2, 0.42, -0.022], 0.008, M.plastic, bk);
      });
      b.tube([[0, 0.415, -0.08], [0, 0.42, -0.24], [0, 0.46, -0.3], [0, 0.56, -0.312], [0, 0.72, -0.325]], 0.02, 10, M.metal, p.metal);
      if (p.bracos) for (const s of [-1, 1]) {
        b.tube([[s * 0.12, 0.415, 0], [s * 0.27, 0.42, 0], [s * 0.295, 0.45, -0.005], [s * 0.295, 0.63, -0.02]], 0.011, 8, M.metal, p.metal);
        b.box([s * 0.295 - 0.03, 0.63, -0.14], [s * 0.295 + 0.03, 0.655, 0.11], M.plastic, bk, { r: 0.011, k: 3 });
      }
    });
  },
});

export default { escrivaninha, gaveteiro, monitor, teclado, mouse, caneca, caneta, 'porta-lapis': portaLapis, prateleira, 'cesto-lixo': cesto, 'cadeira-escritorio': cadeira };
