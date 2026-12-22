// Monta o apartamento: junta os cômodos, os obstáculos e os pontos de interação.
import { Builder } from './geometry.js';
import { MATS } from './materials.js';
import { Z, ZONES, ROOM, SOC, BATH, BALC, DOOR_BED, DOOR_BATH, OPENING, lampPos, TV, TV2, FLOOR_LAMP, PENDANTS, BATH_MIRROR } from './layout.js';
import { bedroom } from './bedroom.js';
import { living, balcony } from './social.js';
import { kitchen } from './kitchen.js';
import { bathroom } from './bathroom.js';

// opt.codes e opt.width: versão com menos pontos de luz (ver luz.js); sem eles, o atlas completo do bake
let built = null;
export function buildScene(opt = {}) { return (built ??= build()).finish(opt.width ?? 2048, MATS, ZONES.length, opt.codes); }
function build() {
  const b = new Builder(80), room = (z, dens, ...fns) => { b.zone = z; b.density = dens; for (const f of fns) f(b); };
  room(Z.BED, 80, bedroom); room(Z.SOC, 62, living, kitchen); room(Z.BATH, 66, bathroom); room(Z.BALC, 50, balcony);
  return b;
}

// Colisores em planta: [x0, z0, x1, z1]
const W = 0.15, wallsZ = (z, x0, x1, d) => [[x0, z, d.x0, z + W], [d.x1, z, x1, z + W]];
export const COLLIDERS = [
  // paredes
  ...wallsZ(2.4, ROOM.x0 - W, 4, DOOR_BED), ...wallsZ(2.4, SOC.x0 - W, ROOM.x0 - W, DOOR_BATH), [SOC.x1, SOC.z0, 2.55, OPENING.z0 + 0.9], [SOC.x1, OPENING.z1 - 0.9, 2.55, SOC.z1],
  [-2.55, -2.6, -2.4, 2.4], [2.4, -2.6, 2.6, 2.4], [-2.6, -2.6, 2.6, -2.4], [-5.1, 7.15, 4, 7.35], [-5.1, -0.4, -4.9, 7.35], [-5.1, -0.4, -2.5, -0.2], [BALC.rail - 0.05, 2.4, 4, 7.3],
  // quarto: cama, criados, guarda-roupa, rack, mesa, cadeira, planta, cesto, porta aberta
  [-1.0, -2.4, 0.8, -0.24], [-1.5, -2.4, -1.0, -1.96], [0.8, -2.4, 1.3, -1.96], [-2.4, -1.37, -1.8, 1.07], [-1.02, 1.97, 0.82, 2.4],
  [1.75, 0.92, 2.4, 2.4], [1.12, 1.1, 1.75, 1.72], [1.8, -2.4, 2.4, -1.82], [1.49, 2.07, 1.75, 2.4], [-2.4, 1.56, -2.19, 2.4],
  // sala: sofá, chaise, mesas de centro, poltrona, luminária, rack, estante, planta
  [-0.35, 6.2, 1.95, 7.15], [0.82, 5.48, 1.76, 6.2], [-0.16, 4.96, 0.52, 5.64], [0.52, 4.56, 0.96, 5.0], [-0.86, 4.16, -0.18, 4.84], [-0.82, 6.68, -0.54, 7.15], [-0.25, 2.55, 1.8, 2.97], [-1.22, 2.55, -0.43, 2.88], [1.86, 2.55, 2.4, 3.1],
  // jantar, entrada e cozinha
  [-2.96, 4.34, -2.08, 6.06], [-3.36, 4.56, -2.96, 5.84], [-2.08, 4.56, -1.66, 5.86], [-3.22, 6.78, -2.28, 7.15], [-4.9, 2.55, -4.24, 7.15],
  // banheiro: bancada, vaso, vidro do box, toalheiro, porta aberta
  [-4.9, 1.2, -4.38, 2.4], [-4.9, 0.74, -4.21, 1.12], [-4.9, 0.6, -3.61, 0.64], [-2.64, 0.78, -2.55, 1.44], [-2.66, 1.6, -2.55, 2.4],
  // varanda: cadeira, mesinha e vasos
  [2.76, 6.3, 3.42, 6.95], [3.2, 5.8, 3.58, 6.17], [3.3, 6.88, 3.55, 7.1], [3.2, 2.55, 3.6, 3.16], [2.72, 2.55, 3.04, 3.02], [2.86, 3.19, 3.1, 3.42],
];

// Pontos com que dá para interagir; só valem para quem está no cômodo (zones)
export const HOTSPOTS = [
  ...lampPos.map(([x, z]) => ({ id: 'bed', p: [x, 0.82, z], r: 0.2, name: 'abajures', zones: [Z.BED] })),
  { id: 'desk', p: [2.05, 1.2, 2.05], r: 0.18, name: 'luminária da mesa', zones: [Z.BED] }, { id: 'tv', p: [TV.x, TV.y, TV.z], r: 0.5, name: 'TV', zones: [Z.BED] },
  { id: 'ceil', p: [-0.1, 2.58, 0], r: 0.28, name: 'luz do teto', zones: [Z.BED] }, { id: 'ceil', p: [-1.2, 1.1, 2.39], r: 0.1, name: 'luz do teto', zones: [Z.BED] },
  { id: 'time', p: [2.45, 1.55, -0.5], r: 0.65, name: 'hora do dia', zones: [Z.BED] },
  { id: 'tv2', p: [TV2.x, TV2.y, TV2.z], r: 0.55, name: 'TV', zones: [Z.SOC] }, { id: 'lamp', p: [FLOOR_LAMP.x, 1.49, FLOOR_LAMP.z], r: 0.24, name: 'luminária', zones: [Z.SOC] },
  ...PENDANTS.map(([x, y, z]) => ({ id: 'din', p: [x, y + 0.08, z], r: 0.2, name: 'pendentes do jantar', zones: [Z.SOC] })),
  { id: 'liv', p: [-1.0, 1.1, 7.14], r: 0.11, name: 'luz da sala', zones: [Z.SOC] }, { id: 'liv', p: [-1.27, 1.1, 2.56], r: 0.1, name: 'luz da sala', zones: [Z.SOC] },
  { id: 'bath', p: [-2.45, 1.1, 2.56], r: 0.1, name: 'luz do banheiro', zones: [Z.SOC] }, { id: 'bath', p: [-3.6, 1.1, 2.39], r: 0.11, name: 'luz do banheiro', zones: [Z.BATH] }, { id: 'bath', p: [-3.5, 2.5, 1.4], r: 0.22, name: 'luz do banheiro', zones: [Z.BATH] },
  { id: 'kit', p: [-4.6, 1.5, 4.28], r: 0.28, name: 'luz da cozinha', zones: [Z.SOC] }, { id: 'kit', p: [-4.6, 1.5, 5.6], r: 0.3, name: 'luz da cozinha', zones: [Z.SOC] },
];
