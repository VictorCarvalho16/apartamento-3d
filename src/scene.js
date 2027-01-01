// Monta a geometria de uma casa (ver planta.js): a casca e as peças de cada cômodo.
import { Builder } from './geometry.js';
import { MATS } from './materials.js';
import { montarComodo } from './casca.js';
import { montar } from './pecas.js';

function build(casa, comMoveis = true) {
  const b = new Builder(80); casa.partes = []; b.camadas = casa.camadas;
  for (const q of casa.zones) {
    b.frente = casa.frente;
    b.comodo = q;
    b.vidros = casa.glass.filter(g => g.lo === q.z || g.hi === q.z);
    b.zone = q.z; b.density = q.room.pontos ?? 65;
    montarComodo(b, q, casa, (itens) => { if (comMoveis) for (const c of itens) { b.part = casa.partes.push(c) - 1; b.group = c.grupo ?? 0; montar(b, c); b.group = 0; b.part = -1; } });
  }
  return b;
}
const built = (casa) => (casa.malha ??= build(casa));
// opt.codes e opt.width: versão com menos pontos de luz (ver luz.js); sem eles, o atlas completo do bake
// A exportação também precisa dos intervalos de índices dos detalhes sem luz própria.
export const buildScene = (casa, opt = {}) => built(casa).finish(opt.width ?? 2048, MATS, casa.zones.length, opt.codes, opt.incluirDetalhes);

export const countPatches = (casa) => built(casa).patches.length;

// passa para a casa as cores de outra versão dela. A luz calculada continua valendo porque só a cor pode mudar. Devolve as superfícies que mudaram
export function repintar(casa, outra) {
  // com os mesmos móveis, basta montar piso, paredes e portas da outra: é dezenas de vezes mais rápido
  const moveis = (c) => JSON.stringify(c.zones.map((q) => q.room.itens)), iguais = moveis(casa) === moveis(outra), so = iguais && !casa.moveisPintados, todas = built(casa).patches, a = so ? todas.filter((p) => p.part < 0) : todas, b = (so ? build(outra, false) : built(outra)).patches;
  if (a.length !== b.length || a.some((p, i) => p.mat !== b[i].mat || p.w !== b[i].w || p.h !== b[i].h)) throw new Error('Só dá para trocar cores: material, tamanho e quantidade de peças mudam a luz calculada.');
  casa.moveisPintados = !iguais; const mudou = []; for (const [i, p] of a.entries()) if (p.tint.some((v, c) => v !== b[i].tint[c])) { p.tint = b[i].tint; mudou.push(p); }
  const onde = new Set(mudou); return todas.flatMap((p, i) => (onde.has(p) ? [i] : []));
}

// caixa que envolve cada peça, por id: serve para escolher e mover peças com o ponteiro
export function caixas(casa) {
  const out = new Map(); for (const p of built(casa).patches.flatMap(p => p.detalhes ? [p, ...p.detalhes] : [p])) { if (p.part < 0) continue; const id = casa.partes[p.part].item.id, q = out.get(id) ?? [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < p.P.length; i++) { const k = i % 3; if (p.P[i] < q[0][k]) q[0][k] = p.P[i]; if (p.P[i] > q[1][k]) q[1][k] = p.P[i]; } out.set(id, q); }
  return out;
}
