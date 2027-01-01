// Camadas do array de texturas (geradas em textures.js)
export const LAYER = { PLAIN: 0, PLASTER: 1, GRAIN: 2, COTTON: 3, KNIT: 4, RUG: 5, UPHOL: 6, LEAF: 7, ART1: 8, ART2: 9, SCREEN: 10, STONE: 11, CONCRETE: 12, ART3: 13, ART4: 14, FELPA: 15, PERCAL: 16, LINHO: 17, TERRA: 18, COURO: 19, ESCOVADO: 20, BORRACHA: 21, GARAGEM: 22 };
export const NUM_LAYERS = 21; // as que todo imóvel carrega; as seguintes são fotos baixadas só por quem as usa (extrasDe)
// Grupos de luz: o céu, o sol e, a partir de FIRST, um por circuito da planta. Cada um é calculado em separado, então liga e desliga em tempo real.
export const G = { SKY: 0, SUN: 1 }, FIRST = 2;
export const SP = { NONE: 0, FLOOR: 1, MIRROR: 2, TV: 3, EMIT: 4, TILE: 5, SHADE: 6, MODELO: 7 };

// p: [largura, altura, desencontro, rejunte] da cerâmica
// quem brilha usa a cor do circuito da peça; emit: -1 usa a do monitor do computador
// foto: valores usados quando a textura fotografada da camada carregou (ver textures.js)
// tile: metros por repetição · two: visível dos dois lados · noBlock: ignorado pelos raios · thin: folha translúcida
const def = [
  ['wall', { layer: LAYER.PLASTER, tile: 0.42, rough: 0.85, nrm: 0.08 }],
  ['ceil', { layer: LAYER.PLASTER, tile: 0.6, rough: 0.95, nrm: 0.04 }],
  ['floor', { layer: LAYER.GRAIN, tile: 0.9, rough: 0.4, nrm: 0.35, special: SP.FLOOR, foto: { tile: 1.83, nrm: 0.62 } }],
  ['wood', { layer: LAYER.GRAIN, tile: 0.8, rough: 0.45, nrm: 0.3, foto: { tile: 1.83, nrm: 0.62 } }],
  ['paint', { layer: LAYER.PLAIN, tile: 0.5, rough: 0.42, nrm: 0.12 }],
  ['matte', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.7, nrm: 0.25 }],
  ['cotton', { layer: LAYER.PERCAL, tile: 0.22, rough: 0.9, nrm: 0.5, sheen: 0.25, foto: { tile: 0.5, nrm: 1.2 } }],
  ['duvet', { layer: LAYER.PERCAL, tile: 0.3, rough: 0.92, nrm: 0.6, sheen: 0.3, two: true, foto: { tile: 0.55, nrm: 1 } }],
  ['curtain', { layer: LAYER.LINHO, tile: 0.36, rough: 0.95, nrm: 0.9, sheen: 0.25, two: true, thin: true, foto: { tile: 0.36, nrm: 0.9 } }],
  ['knit', { layer: LAYER.KNIT, tile: 0.2, rough: 1, nrm: 1, sheen: 0.4, two: true, foto: { tile: 0.44, nrm: 1 } }],
  ['rug', { layer: LAYER.RUG, tile: 0.34, rough: 1, nrm: 1, sheen: 0.35, foto: { tile: 0.55, nrm: 0.8 } }],
  ['uphol', { layer: LAYER.UPHOL, tile: 0.24, rough: 0.95, nrm: 0.8, sheen: 0.3, foto: { tile: 0.44, nrm: 1 } }],
  ['metal', { layer: LAYER.PLAIN, tile: 0.3, rough: 0.3, metal: 1, nrm: 0.08 }],
  ['plastic', { layer: LAYER.PLAIN, tile: 0.2, rough: 0.35, nrm: 0.1 }],
  ['gloss', { layer: LAYER.PLAIN, tile: 0.3, rough: 0.12, nrm: 0.03 }],
  ['leaf', { layer: LAYER.LEAF, tile: 1, rough: 0.38, nrm: 0.6, two: true, thin: true }],
  ['soil', { layer: LAYER.TERRA, tile: 0.2, rough: 1, nrm: 1 }],
  ['art1', { layer: LAYER.ART1, tile: 1, rough: 0.55, nrm: 0 }],
  ['art2', { layer: LAYER.ART2, tile: 1, rough: 0.55, nrm: 0 }],
  ['screen', { layer: LAYER.SCREEN, tile: 1, rough: 0.25, nrm: 0, special: SP.EMIT, emit: -1 }],
  ['tv', { layer: LAYER.PLAIN, tile: 1, rough: 0.2, nrm: 0, special: SP.TV }],
  ['mirror', { layer: LAYER.PLAIN, tile: 1, rough: 0.02, nrm: 0, special: SP.MIRROR }],
  ['shade', { layer: LAYER.COTTON, tile: 0.18, rough: 0.95, nrm: 0.5, special: SP.SHADE, two: true }],
  ['bulb', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, noBlock: true }],
  ['panel', { layer: LAYER.PLAIN, tile: 1, rough: 0.3, nrm: 0, special: SP.EMIT }],
  ['spot', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT }],
  ['stone', { layer: LAYER.STONE, tile: 1.7, rough: 0.16, nrm: 0.02, foto: { tile: 2.2, nrm: 0.04 } }],
  ['concrete', { layer: LAYER.CONCRETE, tile: 2.3, rough: 0.72, nrm: 0.25, foto: { tile: 1.6, nrm: 0.22 } }],
  ['tileFloor', { layer: LAYER.CONCRETE, tile: 1.6, rough: 0.34, nrm: 0.06, special: SP.TILE, p: [0.6, 0.6, 0, 0.0016], foto: { tile: 1.6, nrm: 0.1 } }],
  ['tileDeck', { layer: LAYER.CONCRETE, tile: 1.4, rough: 0.55, nrm: 0.15, special: SP.TILE, p: [0.6, 0.6, 0.5, 0.002], foto: { tile: 1.4, nrm: 0.18 } }],
  ['tileWall', { layer: LAYER.STONE, tile: 1.9, rough: 0.14, nrm: 0.02, special: SP.TILE, p: [0.6, 0.3, 0, 0.0014], foto: { tile: 2.4, nrm: 0.04 } }],
  ['subway', { layer: LAYER.PLAIN, tile: 0.5, rough: 0.11, nrm: 0.05, special: SP.TILE, p: [0.2, 0.075, 0.5, 0.0018] }],
  ['louca', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.07, nrm: 0.01 }],
  ['shell', { layer: LAYER.PLAIN, tile: 0.2, rough: 0.38, nrm: 0.1 }],
  ['inox', { layer: LAYER.PLAIN, tile: 0.5, rough: 0.36, metal: 1, nrm: 0.05 }],
  ['towel', { layer: LAYER.FELPA, tile: 0.13, rough: 1, nrm: 0.7, sheen: 0.4, two: true, foto: { tile: 0.3, nrm: 1 } }],
  ['art3', { layer: LAYER.ART3, tile: 1, rough: 0.55, nrm: 0 }],
  ['art4', { layer: LAYER.ART4, tile: 1, rough: 0.55, nrm: 0 }],
  ['black', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.06, nrm: 0 }],
  // novos sempre no fim: o número do material entra na conferência da luz calculada
  ['borracha', { layer: LAYER.PLAIN, tile: 0.3, rough: 0.82, nrm: 0.2 }],
  ['pintura', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.16, nrm: 0 }],
  ['cromo', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.12, metal: 1, nrm: 0 }],
  ['couro', { layer: LAYER.COURO, tile: 0.16, rough: 0.5, nrm: 0.2, sheen: 0.05, foto: { tile: 0.3, nrm: 0.6 } }],
  // As UV da toalha pendurada medem a distância às bordas em metros.
  ['toalhaBarra', { layer: LAYER.FELPA, tile: .13, rough: .96, nrm: .65, sheen: .38, two: true, foto: { tile: .3, nrm: .94 } }],
];
// O semipolimento só muda o reflexo no shader. A luz difusa usa o mesmo inox.
const inox = def.findIndex(([nome]) => nome === 'inox');
def.push(['inoxSemipolido', { ...def[inox][1], baseLuz: inox }]);
// Modelo importado: cor, relevo e aspereza vêm das texturas dele (modelos.js), na UV original. O número do circuito diz qual conjunto usar.
def.push(['modelo', { layer: LAYER.PLAIN, tile: 1, rough: 0.5, nrm: 0.5, special: SP.MODELO }]);
// A escovação altera a superfície do metal sem mudar sua resposta difusa.
def.push(['escovado', { layer: LAYER.ESCOVADO, tile: .12, rough: .32, metal: 1, nrm: .23, baseLuz: def.findIndex(([nome]) => nome === 'metal') }]);
// Pisos de áreas comuns. A foto cobre uns 2 m, e a cor média continua sendo a da planta.
def.push(['pisoBorracha', { layer: LAYER.BORRACHA, tile: 2, rough: 0.74, nrm: 0.9, foto: { tile: 2 } }]);
def.push(['pisoGaragem', { layer: LAYER.GARAGEM, tile: 1.9, rough: 0.42, nrm: 0.16, foto: { tile: 2.6 } }]);
// Vidro em superfície curva, desenhado por cima do resto. O vermelho da cor diz quanto a película escurece (0 a 1).
def.push(['vidroCurvo', { layer: LAYER.PLAIN, tile: 1, rough: 0.05, nrm: 0, noBlock: true, vidro: true }]);
export const MATS = def.map(([name, m]) => ({ name, metal: 0, sheen: 0, special: 0, emit: 0, p: [1, 1, 0, 0], ...m }));
export const M = Object.fromEntries(def.map(([n], i) => [n, i]));
// camadas de foto além das comuns que a planta cita em "mat" ou "material"
export const extrasDe = (planta) => [...new Set([...JSON.stringify(planta).matchAll(/"mat(?:erial)?":"(\w+)"/g)].map(([, n]) => MATS[M[n]]?.layer).filter((l) => l >= NUM_LAYERS))];
