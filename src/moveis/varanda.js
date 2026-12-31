// Peças da varanda: guarda-corpo de vidro, cadeira de corda, mesinha e xícara.
import { T, V, lerp } from '../geometry.js';
import { M } from '../materials.js';
import { C, pillow } from '../parts.js';
import { peca, medida, cor, liga } from './campos.js';

// Origem na borda de fora do piso: o corpo e o resto da varanda ficam em x < 0
const guarda = peca('Guarda-corpo de vidro', 'Varanda', {
  frente: 'leste',
  campos: { comprimento: medida('Comprimento', 4.6, 0.6, 12), altura: medida('Altura', 1.1, 0.9, 1.4), mureta: medida('Altura da mureta', 0.12, 0.05, 0.5), cor: cor('Perfis', [0.05, 0.05, 0.052]), pedra: cor('Pedra', [0.5, 0.49, 0.47]) },
  ocupa: (p) => [[-0.13, -p.comprimento / 2, 0.2, p.comprimento / 2]],
  vidros: (p) => [{ eixo: 'x', c: -0.08, a: [-p.comprimento / 2, p.comprimento / 2], y: [p.mureta, p.altura - 0.04], k: 0.03 }],
  monta(b, p) {
    const w = p.comprimento / 2, x = -0.08, m = p.mureta, y = p.altura - 0.04, n = Math.max(1, Math.ceil((p.comprimento - 0.04) / 1.2)); // no máximo 1,20 m entre montantes
    b.box([-0.14, 0, -w], [0, m, w], M.stone, p.pedra, { r: 0.004, k: 1, skip: '-y-z+z' });
    b.box([x - 0.025, y, -w], [x + 0.025, p.altura, w], M.paint, p.cor, { r: 0.008, k: 2, skip: '-z+z' });
    for (let i = 0; i <= n; i++) { const z = 0.02 - w + i * (p.comprimento - 0.04) / n; b.box([x - 0.015, m, z - 0.02], [x + 0.015, y, z + 0.02], M.paint, p.cor, { r: 0.004, k: 1, skip: '-y+y' }); }
  },
});

const ASSENTO = 0.36;
const cadeira = peca('Cadeira de corda', 'Varanda', {
  campos: {
    largura: medida('Largura', 0.686, 0.6, 0.9), altura: medida('Altura do encosto', 0.773, 0.7, 1), estrutura: cor('Estrutura', 'black'), corda: cor('Corda', [0.5, 0.45, 0.36]),
    estofado: cor('Assento', [0.6, 0.56, 0.48]), almofada: liga('Almofada', true), corAlmofada: cor('Cor da almofada', 'sage'),
  },
  ocupa: (p) => { const k = p.largura / 0.686; return [[-0.34 * k, -0.31 * k, 0.34 * k, 0.26 * k]]; },
  monta(b, p) {
    const k = (p.largura - 0.026) / 0.66, e = (p.altura - 0.013 - ASSENTO) / 0.4, n = Math.round(26 * k), ferro = p.estrutura; // k: raio da cadeira · e: altura do encosto · n: cordas
    const A = (t) => lerp(-0.5, Math.PI + 0.5, t), rim = (t) => [0.33 * k * Math.cos(A(t)), ASSENTO + e * (0.26 + 0.14 * Math.max(0, Math.sin(A(t)))), -0.3 * k * Math.sin(A(t))], sb = (t) => [0.28 * k * Math.cos(A(t)), ASSENTO, -0.25 * k * Math.sin(A(t))];
    b.tube(Array.from({ length: 41 }, (_, i) => rim(i / 40)), 0.013, 10, M.matte, ferro, { caps: true });
    b.tube(Array.from({ length: 41 }, (_, i) => [0.28 * k * Math.cos(i / 20 * Math.PI), ASSENTO, 0.26 * k * Math.sin(i / 20 * Math.PI)]), 0.012, 8, M.matte, ferro);
    for (let i = 0; i <= n; i++) { const t = i / n; b.tube([sb(t), V.mul(V.add(sb(t), rim(t)), 0.5), rim(t)], 0.0065, 6, M.matte, p.corda, { dens: 14 }); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.tube([[x * 0.2 * k, ASSENTO, z * 0.18 * k], [x * 0.27 * k, 0, z * 0.25 * k]], 0.011, 8, M.matte, ferro);
    const r = 0.27 * k; b.lathe([[0.0005, 0.35], [r, 0.35]], 24, M.matte, ferro); b.lathe([[0.0005, 0.352], [r, 0.352], [r, 0.356], [0.0005, 0.356]], 24, M.matte, ferro);
    b.with(T.move(0, 0.356, 0), () => b.lathe([[0.24 * k, 0], [0.265 * k, 0.025], [0.26 * k, 0.06], [0.2 * k, 0.078], [0.0005, 0.084]], 32, M.uphol, p.estofado, { crease: 2 }));
    if (p.almofada) pillow(b, 0.4 * k, 0.36, 0.13, M.cotton, p.corAlmofada, b.seed, [T.move(0, 0.6, -0.15 * k), T.rotX(-0.25)]);
  },
});

const mesinha = peca('Mesa lateral', 'Varanda', {
  campos: { raio: medida('Raio', 0.2, 0.15, 0.35), altura: medida('Altura', 0.452, 0.3, 0.7), madeira: cor('Tampo', 'oak'), metal: cor('Pé', 'black') },
  topo: (p) => p.altura,
  ocupa: (p) => { const r = p.raio - 0.015; return [[-r, -r, r, r]]; },
  monta(b, p) {
    const r = p.raio, h = p.altura, q = r * 0.7;
    b.lathe([[0.0005, h - 0.022], [r - 0.01, h - 0.022], [r, h - 0.012], [r, h - 0.002], [0.0005, h]], 36, M.wood, p.madeira);
    b.lathe([[0.014, 0.012], [0.014, h - 0.022]], 12, M.matte, p.metal); b.lathe([[0.0005, 0.001], [q, 0.001], [q, 0.01], [0.014, 0.013]], 30, M.matte, p.metal);
  },
});

const xicara = peca('Xícara', 'Varanda', {
  apoio: 'mesa', campos: { cor: cor('Xícara', 'gelo'), bebida: cor('Bebida', [0.03, 0.015, 0.008]) },
  monta(b, p) {
    b.lathe([[0.0005, 0.001], [0.03, 0.001], [0.036, 0.02], [0.037, 0.075], [0.034, 0.075], [0.032, 0.066]], 24, M.gloss, p.cor, { crease: 1.2 });
    const giro = (b.marca(93) - .5) * .68;
    b.detalhe(d => d.with(T.rotY(giro), () => {
      const alca = Array.from({ length: 17 }, (_, i) => {
        const a = Math.PI * i / 16;
        return [.035 + .026 * Math.sin(a), .041 + .021 * Math.cos(a), 0];
      });
      d.tube(alca, .0046, 10, M.gloss, p.cor);
      // Descanso de cortiça e colher apoiada ao lado.
      d.lathe([[.053, 0], [.053, .001], [.0005, .001]], 36, M.matte, [.26, .13, .065]);
      const inox = [.65, .61, .53];
      d.tube([[-.076, .003, -.034], [-.071, .004, .01], [-.065, .0016, .074]], .0016, 8, M.inox, inox, { caps: true });
      d.with(q => [q[0], q[1] * .24, q[2] * 1.45], () => d.sphere([-.077, .012, -.033], .012, M.inox, inox, 16));
    }));
    b.lathe([[0.033, 0.066], [0.0005, 0.067]], 20, M.gloss, p.bebida);
    b.detalhe(d => {
      const espuma = Array.from({ length: 21 }, (_, i) => [.032 * Math.cos(.21 * i), .0661, .032 * Math.sin(.21 * i)]);
      d.tube(espuma, t => .00055 + .00031 * Math.sin(33 * t), 5, M.matte, [.28, .126, .042]);
    });
  },
});

export default { 'guarda-corpo': guarda, 'cadeira-corda': cadeira, 'mesa-lateral': mesinha, xicara };
