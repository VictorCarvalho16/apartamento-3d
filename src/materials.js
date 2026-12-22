// Camadas do array de texturas (geradas em textures.js)
export const LAYER = { PLAIN: 0, PLASTER: 1, GRAIN: 2, COTTON: 3, KNIT: 4, RUG: 5, UPHOL: 6, LEAF: 7, ART1: 8, ART2: 9, SCREEN: 10, STONE: 11, CONCRETE: 12, ART3: 13, ART4: 14 };
export const NUM_LAYERS = 15;
// Grupos de luz: cada um é calculado em separado, então pode ser ligado e desligado em tempo real.
export const G = { SKY: 0, SUN: 1, CEIL: 2, BED: 3, DESK: 4, TV: 5, LIV: 6, LAMP: 7, DIN: 8, KIT: 9, BATH: 10, TV2: 11 };
export const NUM_GROUPS = 12;
export const SP = { NONE: 0, FLOOR: 1, MIRROR: 2, TV: 3, EMIT: 4, TILE: 5, SHADE: 6 };

// p: [largura, altura, desencontro, rejunte] da cerâmica, ou [altura] da cúpula
// tile: metros por repetição · two: visível dos dois lados · noBlock: ignorado pelos raios · thin: folha translúcida
const def = [
  ['wall', { layer: LAYER.PLASTER, tile: 0.42, rough: 0.85, nrm: 0.13 }],
  ['ceil', { layer: LAYER.PLASTER, tile: 0.6, rough: 0.95, nrm: 0.08 }],
  ['floor', { layer: LAYER.GRAIN, tile: 0.9, rough: 0.4, nrm: 0.35, special: SP.FLOOR }],
  ['wood', { layer: LAYER.GRAIN, tile: 0.8, rough: 0.45, nrm: 0.3 }],
  ['paint', { layer: LAYER.PLAIN, tile: 0.5, rough: 0.42, nrm: 0.12 }],
  ['matte', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.7, nrm: 0.25 }],
  ['cotton', { layer: LAYER.COTTON, tile: 0.22, rough: 0.9, nrm: 0.5, sheen: 0.25 }],
  ['duvet', { layer: LAYER.COTTON, tile: 0.3, rough: 0.92, nrm: 0.6, sheen: 0.3, two: true }],
  ['curtain', { layer: LAYER.COTTON, tile: 0.36, rough: 0.95, nrm: 0.9, sheen: 0.25, two: true, thin: true }],
  ['knit', { layer: LAYER.KNIT, tile: 0.2, rough: 1, nrm: 1, sheen: 0.4, two: true }],
  ['rug', { layer: LAYER.RUG, tile: 0.34, rough: 1, nrm: 1, sheen: 0.35 }],
  ['uphol', { layer: LAYER.UPHOL, tile: 0.24, rough: 0.95, nrm: 0.8, sheen: 0.3 }],
  ['metal', { layer: LAYER.PLAIN, tile: 0.3, rough: 0.3, metal: 1, nrm: 0.08 }],
  ['plastic', { layer: LAYER.PLAIN, tile: 0.2, rough: 0.35, nrm: 0.1 }],
  ['gloss', { layer: LAYER.PLAIN, tile: 0.3, rough: 0.12, nrm: 0.03 }],
  ['leaf', { layer: LAYER.LEAF, tile: 1, rough: 0.38, nrm: 0.6, two: true, thin: true }],
  ['soil', { layer: LAYER.RUG, tile: 0.2, rough: 1, nrm: 1 }],
  ['art1', { layer: LAYER.ART1, tile: 1, rough: 0.55, nrm: 0 }],
  ['art2', { layer: LAYER.ART2, tile: 1, rough: 0.55, nrm: 0 }],
  ['screen', { layer: LAYER.SCREEN, tile: 1, rough: 0.25, nrm: 0, special: SP.EMIT, emit: -1 }],
  ['tv', { layer: LAYER.PLAIN, tile: 1, rough: 0.2, nrm: 0, special: SP.TV, emit: G.TV }],
  ['mirror', { layer: LAYER.PLAIN, tile: 1, rough: 0.02, nrm: 0, special: SP.MIRROR }],
  ['shade', { layer: LAYER.COTTON, tile: 0.18, rough: 0.95, nrm: 0.5, special: SP.SHADE, emit: G.BED, two: true, p: [0.194, 0, 0, 0] }],
  ['bulbBed', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.BED, noBlock: true }],
  ['ceilLamp', { layer: LAYER.PLAIN, tile: 1, rough: 0.3, nrm: 0, special: SP.EMIT, emit: G.CEIL }],
  ['bulbDesk', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.DESK, noBlock: true }],
  ['shadeL', { layer: LAYER.COTTON, tile: 0.18, rough: 0.95, nrm: 0.5, special: SP.SHADE, emit: G.LAMP, two: true, p: [0.263, 0, 0, 0] }],
  ['bulbL', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.LAMP, noBlock: true }],
  ['bulbD', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.DIN, noBlock: true }],
  ['spotL', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.LIV }],
  ['spotK', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.KIT }],
  ['spotB', { layer: LAYER.PLAIN, tile: 1, rough: 0.4, nrm: 0, special: SP.EMIT, emit: G.BATH }],
  ['tv2', { layer: LAYER.PLAIN, tile: 1, rough: 0.2, nrm: 0, special: SP.TV, emit: G.TV2 }],
  ['stone', { layer: LAYER.STONE, tile: 1.7, rough: 0.16, nrm: 0.02 }],
  ['concrete', { layer: LAYER.CONCRETE, tile: 2.3, rough: 0.72, nrm: 0.25 }],
  ['tileFloor', { layer: LAYER.CONCRETE, tile: 1.6, rough: 0.34, nrm: 0.06, special: SP.TILE, p: [0.6, 0.6, 0, 0.0016] }],
  ['tileDeck', { layer: LAYER.CONCRETE, tile: 1.4, rough: 0.55, nrm: 0.15, special: SP.TILE, p: [0.6, 0.6, 0.5, 0.002] }],
  ['tileWall', { layer: LAYER.STONE, tile: 1.9, rough: 0.14, nrm: 0.02, special: SP.TILE, p: [0.6, 0.3, 0, 0.0014] }],
  ['subway', { layer: LAYER.PLAIN, tile: 0.5, rough: 0.11, nrm: 0.05, special: SP.TILE, p: [0.2, 0.075, 0.5, 0.0018] }],
  ['louca', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.07, nrm: 0.01 }],
  ['shell', { layer: LAYER.PLAIN, tile: 0.2, rough: 0.38, nrm: 0.1 }],
  ['inox', { layer: LAYER.PLAIN, tile: 0.5, rough: 0.36, metal: 1, nrm: 0.05 }],
  ['towel', { layer: LAYER.RUG, tile: 0.13, rough: 1, nrm: 0.7, sheen: 0.4, two: true }],
  ['art3', { layer: LAYER.ART3, tile: 1, rough: 0.55, nrm: 0 }],
  ['art4', { layer: LAYER.ART4, tile: 1, rough: 0.55, nrm: 0 }],
  ['black', { layer: LAYER.PLAIN, tile: 0.4, rough: 0.06, nrm: 0 }],
];
export const MATS = def.map(([name, m]) => ({ name, metal: 0, sheen: 0, special: 0, emit: 0, p: [1, 1, 0, 0], ...m }));
export const M = Object.fromEntries(def.map(([n], i) => [n, i]));
