// Objetos e tecidos que servem para qualquer cômodo.
import { T, lerp } from '../geometry.js';
import { M } from '../materials.js';
import { C, BOOKC, pillow, book, bookRow, frame, pot, bush, leaf, plant, curtainPanel, curtainRod } from '../parts.js';
import { peca, medida, numero, cor, liga, opcao, material, lista, interno } from './campos.js';

const caixa = peca('Caixa', 'Objetos', {
  apoio: 'mesa',
  campos: { largura: medida('Largura', 0.3, 0.005, 5), altura: medida('Altura', 0.2, 0.002, 3), profundidade: medida('Profundidade', 0.3, 0.005, 5), material: material('Material', 'matte', ['matte', 'paint', 'plastic', 'gloss', 'wood', 'uphol', 'cotton', 'metal', 'inox', 'stone', 'concrete', 'black']), cor: cor('Cor', 'white'), raio: medida('Arredondamento', 0.004, 0, 0.1),
    gomos: interno('Divisões do canto', 2), veio: interno('Eixo do veio', 0), oculta: interno('Faces que não aparecem', ''), pontos: interno('Pontos de luz por metro', null) },
  topo: (p) => p.altura,
  monta: (b, p) => b.box([-p.largura / 2, 0, -p.profundidade / 2], [p.largura / 2, p.altura, p.profundidade / 2], p.material, p.cor, { r: p.raio, k: p.gomos, grain: p.veio, skip: p.oculta, dens: p.pontos ?? undefined }),
});

const tapete = peca('Tapete', 'Tecidos', {
  campos: { largura: medida('Largura', 2.7, 0.4, 5), comprimento: medida('Comprimento', 2, 0.3, 5), espessura: medida('Espessura', 0.014, 0.006, 0.03), material: material('Tecido', 'rug', ['rug', 'towel', 'knit']), cor: cor('Cor', [0.58, 0.53, 0.45]), faixas: cor('Faixas nas pontas', null), raio: interno('Arredondamento', 0.006), gomos: interno('Divisões do canto', 2), pontos: interno('Pontos de luz por metro', 80) },
  topo: (p) => p.espessura,
  monta(b, p) {
    const x = p.largura / 2, z = p.comprimento / 2, h = p.espessura; b.box([-x, 0, -z], [x, h, z], p.material, p.cor, { r: p.raio, k: p.gomos, skip: '-y', dens: p.pontos ?? undefined });
    if (p.faixas) for (const s of [-1, 1]) b.box([s * (x - 0.21) - 0.03, h - 0.0005, 0.15 - z], [s * (x - 0.21) + 0.03, h + 0.0006, z - 0.15], M.rug, p.faixas, { skip: '-y' });
  },
});

const livro = peca('Livro', 'Objetos', {
  apoio: 'mesa', campos: { largura: medida('Largura', 0.18, 0.1, 0.35), comprimento: medida('Comprimento', 0.25, 0.14, 0.45), espessura: medida('Espessura', 0.026, 0.01, 0.08), cor: cor('Capa', 'marinho') },
  topo: (p) => p.espessura, monta: (b, p) => book(b, p.largura, p.comprimento, p.espessura, p.cor, []),
});
const fileira = peca('Fileira de livros', 'Objetos', { // começa na origem, com as lombadas para a frente
  frente: 'oeste', apoio: 'mesa', campos: { comprimento: medida('Comprimento', 0.4, 0.1, 2), profundidade: medida('Profundidade', 0.2, 0.13, 0.3), inclinado: liga('Último livro inclinado', false) },
  monta(b, p) { const e = bookRow(b, 0, 0, 0, p.comprimento, p.profundidade); if (p.inclinado) b.with([T.move(0.02, 0.001, e + 0.012), T.rotX(0.24)], () => b.box([0, 0, 0], [0.15, 0.21, 0.024], M.matte, BOOKC[8], { r: 0.0025, k: 1 })); },
});
const quadro = peca('Quadro', 'Objetos', {
  apoio: 'parede', campos: { largura: medida('Largura', 0.52, 0.2, 1.6), altura: medida('Altura', 0.7, 0.2, 1.6), gravura: material('Gravura', 'art1', ['art1', 'art2', 'art3', 'art4']), moldura: cor('Moldura', 'lightOak') },
  monta: (b, p) => frame(b, p.largura, p.altura, p.gravura, p.moldura),
});

// ---------- vasos e plantas
const MODELOS = {
  bojudo: [[[0.0005, 0.001], [0.04, 0.001], [0.062, 0.05], [0.055, 0.11], [0.028, 0.15], [0.032, 0.18], [0.028, 0.179], [0.024, 0.15]], 28, 'gloss', C.sage],
  garrafa: [[[0.0005, 0], [0.05, 0.001], [0.075, 0.05], [0.07, 0.12], [0.04, 0.17], [0.02, 0.24], [0.024, 0.27], [0.02, 0.27], [0.014, 0.24]], 30, 'matte', C.terracotta],
  anfora: [[[0.0005, 0], [0.06, 0.001], [0.07, 0.08], [0.05, 0.15], [0.03, 0.19], [0.034, 0.21], [0.03, 0.21], [0.024, 0.19]], 28, 'gloss', [0.12, 0.17, 0.19]],
};
const vaso = peca('Vaso', 'Plantas', {
  apoio: 'mesa', campos: { modelo: opcao('Modelo', 'bojudo', { bojudo: 'Bojudo', garrafa: 'Garrafa', anfora: 'Ânfora' }), cor: cor('Cor', null) },
  topo: (p) => MODELOS[p.modelo][0].at(-1)[1], monta(b, p) { const [prof, n, mat, tint] = MODELOS[p.modelo]; b.lathe(prof, n, M[mat], p.cor ?? tint, { crease: 1.5 }); },
});
const galhos = peca('Vaso com galhos secos', 'Plantas', {
  apoio: 'mesa', campos: { cor: cor('Vaso', [0.55, 0.5, 0.43]), galho: cor('Galhos', [0.4, 0.29, 0.17]), flor: cor('Pontas', [0.6, 0.48, 0.32]) },
  monta(b, p) {
    b.lathe([[0.0005, 0], [0.035, 0.001], [0.05, 0.02], [0.06, 0.055], [0.054, 0.1], [0.032, 0.14], [0.022, 0.17], [0.025, 0.19], [0.021, 0.189], [0.018, 0.17]], 28, M.matte, p.cor, { crease: 1.5 });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + 0.4, s = 0.05 + 0.03 * b.rnd(), H = 0.26 + 0.1 * b.rnd(), at = (t) => [Math.cos(a) * s * t * t * 1.6, 0.135 + H * t, Math.sin(a) * s * t * t * 1.2];
      b.tube(Array.from({ length: 7 }, (_, k) => at(k / 6)), 0.0016, 5, M.matte, p.galho);
      for (let k = 0; k < 7; k++) { const q = at(0.55 + k * 0.07); b.sphere([q[0] + 0.006 * Math.cos(k * 2.4), q[1], q[2] + 0.006 * Math.sin(k * 2.4)], 0.0065, M.matte, p.flor, 6, 20); }
    }
  },
});
const FOLHAS = { folhas: numero('Folhas', 20, 5, 60, true), comprimento: medida('Tamanho da folha', 0.13, 0.05, 0.5), abertura: medida('Abertura', 0.12, 0.02, 0.4), subida: numero('Subida', 0.9, 0.3, 1.3), folha: cor('Folhas', [0.13, 0.27, 0.08]) };
const folhagem = peca('Folhagem', 'Plantas', { apoio: 'mesa', campos: { ...FOLHAS, folhas: numero('Folhas', 9, 5, 60, true), comprimento: medida('Tamanho da folha', 0.2, 0.05, 0.5) }, monta: (b, p) => bush(b, 0, 0, 0, p.folhas, p.comprimento, p.abertura, p.folha, p.subida) });
const vasoPlanta = peca('Vaso com planta', 'Plantas', {
  apoio: 'mesa', campos: { raio: medida('Raio do vaso', 0.07, 0.03, 0.25), altura: medida('Altura do vaso', 0.12, 0.05, 0.5), vaso: cor('Vaso', [0.62, 0.6, 0.56]), estilo: opcao('Planta', 'arbusto', { arbusto: 'Arbusto', lanca: 'Folhas em lança', pendente: 'Pendente' }), ...FOLHAS, terra: interno('Altura onde nascem as folhas', null) },
  ocupa: (p) => (p.raio >= 0.09 ? [[-p.raio, -p.raio, p.raio, p.raio]] : []),
  monta(b, p) {
    const y = p.terra ?? p.altura - 0.01; pot(b, 0, 0, 0, p.raio, p.altura, p.vaso);
    if (p.estilo === 'arbusto') bush(b, 0, y, 0, p.folhas, p.comprimento, p.abertura, p.folha, p.subida);
    else if (p.estilo === 'lanca') for (let i = 0; i < p.folhas; i++) leaf(b, [0, y, 0], i * 2.4, lerp(0.3, 1.3, b.rnd()), p.comprimento + 0.05 * b.rnd(), p.comprimento * 0.045 / 0.13, p.folha, 5);
    else for (let i = 0; i < p.folhas; i++) { const a = i * 2.4, dn = i > 11; leaf(b, [(dn ? 0.1 : 0.03) * Math.cos(a), y - (dn ? 0.02 * (i - 11) : 0), 0.01 + (dn ? 0.13 + 0.02 * b.rnd() : 0.03 * Math.sin(a))], dn ? Math.PI / 2 + (b.rnd() - 0.5) * 1.8 : a, dn ? -0.9 : 0.7, p.comprimento, p.comprimento * 0.6, p.folha, 5); }
  },
});
const jiboia = peca('Jiboia', 'Plantas', { // cai para a frente da prateleira
  frente: 'oeste', apoio: 'mesa', campos: { vaso: cor('Vaso', [0.6, 0.57, 0.52]), folha: cor('Folhas', [0.13, 0.27, 0.07]) },
  monta(b, p) {
    b.with(T.move(0, 0, 0), () => { b.lathe([[0.0005, 0.001], [0.038, 0.001], [0.05, 0.075], [0.046, 0.075], [0.044, 0.062]], 24, M.matte, p.vaso); b.lathe([[0.0455, 0.063], [0.0005, 0.066]], 16, M.soil, [0.05, 0.03, 0.02]); });
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 0.03 + 0.07 * b.rnd(), h = i < 14 ? 0.09 + 0.07 * b.rnd() : lerp(0.06, -0.26, (i - 14) / 12);
      const dir = i < 14 ? a : Math.PI + (b.rnd() - 0.5) * 1.6, rr = i < 14 ? r : 0.12 + 0.03 * b.rnd();
      leaf(b, [Math.cos(dir) * rr * 0.6, 0.002 + h, Math.sin(dir) * rr], dir, i < 14 ? 0.5 : -0.9, 0.075 + 0.03 * b.rnd(), 0.055, p.folha, 5);
    }
  },
});
const plantaAlta = peca('Planta alta', 'Plantas', { // o canto das paredes fica atrás e à direita: as folhas encolhem desse lado
  campos: { cheia: numero('Quantidade de folhas', 1, 0.5, 1.6), vaso: cor('Vaso', [0.62, 0.58, 0.52]), folha: cor('Folhas', [0.065, 0.16, 0.045]) }, ocupa: () => [[-0.2, -0.2, 0.2, 0.2]],
  monta: (b, p) => plant(b, p.cheia, p.vaso, p.folha),
});

// ---------- tecidos
const almofada = peca('Almofada', 'Tecidos', {
  apoio: 'mesa', campos: { largura: medida('Largura', 0.5, 0.25, 0.9), altura: medida('Altura', 0.5, 0.2, 0.7), espessura: medida('Espessura', 0.17, 0.08, 0.25), material: material('Tecido', 'cotton', ['cotton', 'knit', 'uphol']), cor: cor('Cor', 'terracotta'), inclina: numero('Inclinação (graus)', 17, -90, 90), tomba: numero('Tombamento (graus)', 0, -45, 45) },
  monta: (b, p) => pillow(b, p.largura, p.altura, p.espessura, p.material, p.cor, b.seed, [T.rotX(p.inclina * Math.PI / 180), T.rotZ(p.tomba * Math.PI / 180)]),
});
const cortina = peca('Cortina', 'Tecidos', {
  frente: 'oeste', campos: { trilho: medida('Largura do varão', 2.88, 0.8, 6), altura: medida('Altura do varão', 2.44, 1.2, 3.2), cor: cor('Tecido', 'linen'), paineis: lista('Folhas', null, 'começo e fim em metros a partir do centro, número de pregas e semente'), pontos: interno('Pontos de luz por metro', 65) },
  monta(b, p) {
    const h = p.trilho / 2, w = Math.min(0.55, p.trilho * 0.17), n = Math.max(3, Math.round(w * 14)), y = p.altura; curtainRod(b, -0.11, y, -h, h, 0);
    for (const [za, zb, folds, seed] of p.paineis ?? [[-h + 0.05, -h + 0.05 + w, n, b.seed], [h - 0.05 - w, h - 0.05, n, b.seed + 16]]) curtainPanel(b, -0.11, y, za, zb, folds, seed, M.curtain, p.cor, p.pontos);
  },
});
export default { caixa, tapete, livro, 'fileira-livros': fileira, quadro, vaso, 'vaso-galhos': galhos, folhagem, 'vaso-planta': vasoPlanta, jiboia, 'planta-alta': plantaAlta, almofada, cortina };
