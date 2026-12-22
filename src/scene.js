// Monta a geometria de uma casa (ver planta.js): a casca e as peças de cada cômodo.
import { Builder } from './geometry.js';
import { MATS } from './materials.js';
import { montarComodo } from './casca.js';
import { montar } from './pecas.js';

function build(casa) {
  const b = new Builder(80); casa.partes = [];
  for (const q of casa.zones) {
    b.zone = q.z; b.density = q.room.pontos ?? 65;
    montarComodo(b, q, casa, (itens) => { for (const c of itens) { b.part = casa.partes.push(c) - 1; b.group = c.grupo ?? 0; montar(b, c); b.group = 0; b.part = -1; } });
  }
  return b;
}
const built = (casa) => (casa.malha ??= build(casa));
// opt.codes e opt.width: versão com menos pontos de luz (ver luz.js); sem eles, o atlas completo do bake
export const buildScene = (casa, opt = {}) => built(casa).finish(opt.width ?? 2048, MATS, casa.zones.length, opt.codes);

export const countPatches = (casa) => built(casa).patches.length;

// caixa que envolve cada peça, por id: serve para escolher e mover peças com o ponteiro
export function caixas(casa) {
  const out = new Map(); for (const p of built(casa).patches) { if (p.part < 0) continue; const id = casa.partes[p.part].item.id, q = out.get(id) ?? [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < p.P.length; i++) { const k = i % 3; if (p.P[i] < q[0][k]) q[0][k] = p.P[i]; if (p.P[i] > q[1][k]) q[1][k] = p.P[i]; } out.set(id, q); }
  return out;
}
