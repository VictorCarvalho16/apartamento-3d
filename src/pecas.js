// Coloca as peças da biblioteca no lugar: posição, giro, espelhamento, tamanho e peça de apoio.
import { T, hash } from './geometry.js';
import { GRAUS, resolver } from './moveis/campos.js';

const mod = (a) => ((a % 360) + 360) % 360;
// seno e cosseno exatos nos múltiplos de 90 graus, para as paredes e os objetos continuarem alinhados
export function turn(deg) { const d = mod(deg), k = d / 90; return Number.isInteger(k) ? [[1, 0], [0, 1], [-1, 0], [0, -1]][k] : [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)]; }
const spin = (deg) => { const [c, s] = turn(deg), f = (p) => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]; f.n = f; return f; };
const textSeed = (t) => { let h = 7; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.floor(hash(h) * 1e6) + 1; };

// item: { id, tipo, em: [x, z] ou [x, y, z], giro, base, espelhado, escala, circuito, semente, ajustes }
// giro em graus: 0 = de frente para o sul (+Z), 90 = leste (+X). Com base, em e giro contam a partir da peça de apoio.
export function colocar(item, def, room, parent) {
  const p = resolver(def.campos, item.ajustes), em = item.em ?? [0, 0], giro = mod(item.giro ?? 0), k = item.escala ?? 1;
  let [x, y, z] = em.length === 3 ? em : [em[0], undefined, em[1]];
  y ??= parent ? (def.apoio === 'mesa' ? parent.def.topo?.(parent.p) ?? 0 : 0) : def.apoio === 'teto' ? room.altura : def.apoio === 'mesa' ? 0.75 : def.apoio === 'parede' ? 1.6 : 0;
  let ang = giro; if (parent) { const [c, s] = turn(parent.giro); [x, y, z] = [parent.pos[0] + c * x + s * z, parent.pos[1] + y, parent.pos[2] - s * x + c * z]; ang = mod(giro + parent.giro); }
  // cada peça é desenhada olhando para "frente"; quando o giro pedido é esse mesmo, nada precisa girar
  const fronts = [def.frente].flat(), front = fronts.find((f) => GRAUS[f] === ang) ?? fronts[0], rot = mod(ang - GRAUS[front]), [c, s] = turn(rot), axis = front === 'sul' || front === 'norte' ? 0 : 2, f = item.espelhado ? -1 : 1;
  const steps = [T.move(x, y, z)]; if (rot) steps.push(spin(rot)); if (f < 0) steps.push(T.flip(axis)); if (k !== 1) steps.push(T.scale(k));
  const dir = (d) => { const q = d.slice(); q[axis] *= f; return [c * q[0] + s * q[2], q[1], -s * q[0] + c * q[2]]; };
  return { item, def, p, pos: [x, y, z], giro: ang, rot, front, escala: k, steps, seed: item.semente ?? textSeed(item.id), dir, ponto: (q) => { const d = dir(q.map((v) => v * k)); return [d[0] + x, d[1] + y, d[2] + z]; } };
}
export function montar(b, c) { b.seed = c.seed; b.with(c.steps, () => c.def.monta(b, c.p, { frente: c.front, altura: c.pos[1] })); }

// retângulos do chão ocupados pela peça: [x0, z0, x1, z1] e, se ela estiver torta, mais [x, z, cosseno, seno] para testar no sistema dela
export function obstaculos(c) {
  const list = c.def.ocupa?.(c.p) ?? []; if (c.def.apoio === 'teto' || c.pos[1] > 1.5) return []; // acima da cabeça
  const [cs, sn] = turn(c.rot), side = c.front === 'sul' || c.front === 'norte' ? 0 : 1, k = c.escala;
  return list.map((r) => {
    if (c.rot % 90 === 0) { const a = c.ponto([r[0], 0, r[1]]), b = c.ponto([r[2], 0, r[3]]); return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])]; }
    const q = r.map((v) => v * k); if (c.item.espelhado) [q[side], q[side + 2]] = [-q[side + 2], -q[side]]; return [...q, c.pos[0], c.pos[2], cs, sn];
  });
}
