// Planta do apartamento. Unidade: metro. Y para cima. Fachada em +X (janela do quarto e varanda).
import { V } from './geometry.js';
import { G } from './materials.js';

export const ROOM = { x0: -2.4, x1: 2.4, z0: -2.4, z1: 2.4, h: 2.65 }; // quarto
export const SOC = { x0: -4.9, x1: 2.4, z0: 2.55, z1: 7.15, h: 2.65 }; // sala, jantar e cozinha
export const BATH = { x0: -4.9, x1: -2.55, z0: -0.2, z1: 2.4, h: 2.5 };
export const BALC = { x0: 2.55, x1: 3.8, z0: 2.55, z1: 7.15, h: 2.65, rail: 3.72 };
export const WINDOW = { z0: -1.5, z1: 0.5, y0: 0.85, y1: 2.25, x: 2.4, depth: 0.16 };
export const OPENING = { z0: 3.15, z1: 6.55, h: 2.3 }; // vão da varanda
export const DOOR_BED = { x0: -2.2, x1: -1.4, h: 2.08 }, DOOR_BATH = { x0: -3.4, x1: -2.65, h: 2.08 }, DOOR_IN = { x0: -2.0, x1: -1.15, h: 2.1 };
export const SUN_DIR = V.norm([1, 0.62, 0.3]); // aponta PARA o sol

// ---------- zonas: cada cômodo tem sua faixa no atlas, sua sonda de reflexo e suas luzes
export const Z = { BED: 0, SOC: 1, BATH: 2, BALC: 3 };
export const NUM_SLOTS = 10; // camadas do lightmap; a última é sempre a TV do cômodo
export const ZONES = [
  { id: 'quarto', name: 'Quarto', lo: [ROOM.x0, 0, ROOM.z0], hi: [ROOM.x1, ROOM.h, ROOM.z1], probe: [0.35, 1.35, 0.55], sun: 0, slots: [G.SKY, G.SUN, G.CEIL, G.BED, G.DESK, G.LIV, G.DIN, G.LAMP, G.KIT, G.TV] },
  { id: 'sala', name: 'Sala', lo: [SOC.x0, 0, SOC.z0], hi: [SOC.x1, SOC.h, SOC.z1], probe: [-0.75, 1.4, 4.75], sun: 1, slots: [G.SKY, G.SUN, G.LIV, G.LAMP, G.DIN, G.KIT, G.CEIL, G.BED, G.BATH, G.TV2] },
  { id: 'banheiro', name: 'Banheiro', lo: [BATH.x0, 0, BATH.z0], hi: [BATH.x1, BATH.h, BATH.z1], probe: [-3.45, 1.4, 1.25], sun: -1, slots: [G.SKY, G.SUN, G.BATH, G.LIV, G.DIN, G.KIT, G.LAMP, G.CEIL, G.BED, G.TV2] },
  { id: 'varanda', name: 'Varanda', lo: [BALC.x0, 0, BALC.z0], hi: [BALC.x1, BALC.h, BALC.z1], probe: [3.1, 1.4, 4.85], sun: 1, slots: [G.SKY, G.SUN, G.LIV, G.LAMP, G.DIN, G.KIT, G.CEIL, G.BED, G.BATH, G.TV2] },
];
export const zoneAt = (p) => (p[2] < 2.475 ? (p[0] > 2.5 ? Z.BALC : p[0] > -2.475 ? Z.BED : Z.BATH) : p[0] < 2.475 ? Z.SOC : Z.BALC);
// passagens entre cômodos: servem para desenhar só o que dá para ver
const door = (d) => [[d.x0, 0, 2.4], [d.x1, d.h, 2.55]];
export const PORTALS = [
  { a: Z.BED, b: Z.SOC, box: door(DOOR_BED) }, { a: Z.BATH, b: Z.SOC, box: door(DOOR_BATH) },
  { a: Z.SOC, b: Z.BALC, box: [[2.4, 0, OPENING.z0], [2.55, OPENING.h, OPENING.z1]] },
  { a: Z.BED, b: Z.BALC, box: [[2.4, WINDOW.y0, WINDOW.z0], [2.56, WINDOW.y1, WINDOW.z1]] },
];
// volumes de ar: fora deles um ponto está dentro de parede (usado no pré-cálculo da luz)
export const AIR = [
  ...[ROOM, SOC, BATH].map((r) => [[r.x0, 0, r.z0], [r.x1, r.h, r.z1]]), ...PORTALS.slice(0, 3).map((p) => p.box),
  [[2.4, WINDOW.y0 - 0.03, WINDOW.z0 - 0.05], [2.56, WINDOW.y1, WINDOW.z1 + 0.05]], [[2.55, 0, 2.55], [3.8, 2.65, 7.15]], [[2.555, -9, -9], [99, 99, 2.4]], [[3.8, -9, -9], [99, 99, 99]],
];
// aberturas por onde entra a luz do céu, e os cômodos que ela alcança
export const SKYLIGHTS = [
  { x: 2.4, y0: WINDOW.y0, y1: WINDOW.y1, z0: WINDOW.z0, z1: WINDOW.z1, zones: [Z.BED, Z.SOC] },
  { x: 2.4, y0: 0, y1: OPENING.h, z0: OPENING.z0, z1: OPENING.z1, zones: [Z.SOC, Z.BED, Z.BATH] },
];

// ---------- espelhos (todos no plano X, virados para +X)
export const MIRROR = { x: -1.806, y0: 0.1, y1: 2.3, z0: -0.52, z1: 0.22, zone: Z.BED };
export const BATH_MIRROR = { x: -4.87, y0: 1.12, y1: 2.02, z0: 1.24, z1: 2.24, zone: Z.BATH };
export const MIRRORS = [MIRROR, BATH_MIRROR];

// ---------- vidros: n = eixo da normal, c = posição, [a0,a1] no outro eixo horizontal
const O = OPENING, lw = (O.z1 - O.z0) / 4;
export const SHOWER = { z: 0.62, x1: -3.62, h: 2.0 };
export const GLASS = [
  { n: 0, c: 2.512, a: [WINDOW.z0, WINDOW.z1], y: [WINDOW.y0, WINDOW.y1], lo: Z.BED, hi: Z.BALC, k: 0.015 },
  { n: 0, c: 2.455, a: [O.z0 + 0.03, O.z0 + lw + 0.03], y: [0.03, O.h - 0.03], lo: Z.SOC, hi: Z.BALC, k: 0.02 }, { n: 0, c: 2.495, a: [O.z0 + 0.03, O.z0 + lw + 0.03], y: [0.03, O.h - 0.03], lo: Z.SOC, hi: Z.BALC, k: 0.02 },
  { n: 0, c: 2.455, a: [O.z1 - lw - 0.03, O.z1 - 0.03], y: [0.03, O.h - 0.03], lo: Z.SOC, hi: Z.BALC, k: 0.02 }, { n: 0, c: 2.495, a: [O.z1 - lw - 0.03, O.z1 - 0.03], y: [0.03, O.h - 0.03], lo: Z.SOC, hi: Z.BALC, k: 0.02 },
  { n: 0, c: BALC.rail, a: [BALC.z0, BALC.z1], y: [0.12, 1.06], lo: Z.BALC, hi: Z.BALC, k: 0.03 },
  { n: 2, c: SHOWER.z, a: [BATH.x0, SHOWER.x1], y: [0.03, SHOWER.h], lo: Z.BATH, hi: Z.BATH, k: 0.03 },
];

// ---------- luzes
export const LAMP_Y = 0.5, SHADE = { y0: 0.255, y1: 0.445, r0: 0.145, r1: 0.105 }, lampPos = [[-1.25, -2.17], [1.05, -2.17]];
export const DESK_LAMP = { p: [1.98, 1.2, 1.98], d: V.norm([-0.12, -1, -0.28]) };
export const TV = { x: -0.1, y: 1.27, z: 2.4 - 0.1, w: 1.232, h: 0.697 };
export const TV2 = { x: 0.78, y: 1.22, z: 2.55 + 0.075, w: 1.45, h: 0.82 }; // sala, virada para +Z
export const FLOOR_LAMP = { x: -0.68, z: 6.82, y0: 1.36, y1: 1.62, r0: 0.21, r1: 0.17 };
export const PENDANTS = [[-2.52, 1.62, 4.72], [-2.52, 1.62, 5.68]];
export const SPOTS = { liv: [[-0.1, 3.7], [1.5, 3.7], [-0.1, 5.7], [1.5, 5.7], [-1.75, 3.35]], kit: [[-3.75, 3.6], [-3.75, 5.0], [-3.75, 6.4]] };
export const LED = { x0: -4.86, x1: -4.62, y: 1.49, z0: 3.42, z1: 7.1 };
const spot = (g, y) => ([x, z]) => ({ g, type: 'disk', p: [x, y, z], d: [0, -1, 0], r: 0.05, n: 14 });
const inside = [Z.SOC, Z.BALC, Z.BED, Z.BATH], S1 = 0.028;
export const LIGHTS = [
  { g: G.CEIL, type: 'disk', p: [-0.1, 2.545, 0], d: [0, -1, 0], r: 0.21, n: 32, zones: [Z.BED, Z.SOC] },
  ...lampPos.map(([x, z]) => ({ g: G.BED, type: 'bulb', p: [x, LAMP_Y + 0.35, z], r: 0.026, n: 20, shade: { ...SHADE, y0: LAMP_Y + SHADE.y0, y1: LAMP_Y + SHADE.y1, k: 5.5 }, zones: [Z.BED, Z.SOC] })),
  { g: G.DESK, type: 'disk', p: DESK_LAMP.p, d: DESK_LAMP.d, r: 0.035, n: 24, zones: [Z.BED] },
  { g: G.TV, type: 'rect', p: [TV.x, TV.y, TV.z - 0.012], d: [0, 0, -1], w: TV.w - 0.02, h: TV.h - 0.02, n: 28, zones: [Z.BED] },
  ...SPOTS.liv.map((p) => ({ ...spot(G.LIV, SOC.h - 0.014)(p), zones: inside })),
  { g: G.LAMP, type: 'bulb', p: [FLOOR_LAMP.x, (FLOOR_LAMP.y0 + FLOOR_LAMP.y1) / 2, FLOOR_LAMP.z], r: S1, n: 20, shade: { ...FLOOR_LAMP, k: 3 }, zones: inside },
  ...PENDANTS.map((p) => ({ g: G.DIN, type: 'bulb', p: [p[0], p[1] + 0.07, p[2]], r: 0.035, n: 20, zones: inside })),
  ...SPOTS.kit.map((p) => ({ ...spot(G.KIT, SOC.h - 0.014)(p), zones: inside })),
  { g: G.KIT, type: 'strip', p: [-4.66, LED.y, (LED.z0 + LED.z1) / 2], d: [0, -1, 0], w: 0.012, h: LED.z1 - LED.z0, n: 24, k: 0.55, zones: [Z.SOC, Z.BATH] },
  { g: G.BATH, type: 'disk', p: [-3.5, BATH.h - 0.022, 1.4], d: [0, -1, 0], r: 0.15, n: 24, zones: [Z.BATH, Z.SOC] },
  { g: G.BATH, type: 'disk', p: [-4.3, BATH.h - 0.022, 0.3], d: [0, -1, 0], r: 0.09, n: 14, zones: [Z.BATH, Z.SOC] },
  { g: G.TV2, type: 'rect', p: [TV2.x, TV2.y, TV2.z + 0.012], d: [0, 0, 1], w: TV2.w - 0.02, h: TV2.h - 0.02, n: 28, zones: [Z.SOC, Z.BALC] },
];
