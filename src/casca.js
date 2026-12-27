// A casca do imóvel, a partir da planta: piso, teto, paredes, portas, janelas, rodapés, molduras e interruptores.
// Cada abertura é desenhada em uma parede de referência e girada para o lado certo.
import { T, V } from './geometry.js';
import { M } from './materials.js';
import { C, wallX, wallZ, casing, jamb, doorLeaf, frameX, baseboard, crown, plate } from './parts.js';
import { rgb } from './moveis/campos.js';
import { turn } from './pecas.js';
import { LADOS, FOLHA, correr } from './planta.js';

const spin = (deg) => { const [c, s] = turn(deg), f = (p) => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]; f.n = f; return f; };
const PAREDE = { mat: 'wall', cor: 'wall' }, look = (a, base) => { const f = { ...base, ...a }; return [M[f.mat], rgb(f.cor), f.pontos ? { dens: f.pontos } : {}]; };
const onZ = (o) => o.side.eixo === 2;

// leva um desenho feito para a parede de referência até a parede da abertura; [a, b] é a extensão no sistema do desenho
function at(b, o, ref, c, body) {
  const deg = { leste: { leste: 0, norte: 90, oeste: 180, sul: 270 }, sul: { sul: 0, leste: 90, norte: 180, oeste: 270 }, norte: { norte: 0, oeste: 90, sul: 180, leste: 270 } }[ref][o.lado];
  // ao girar 180 graus, ou 90 a partir de uma parede Z, o começo e o fim trocam de lugar
  const [cs, sn] = turn(deg), k = ref === 'leste' ? (onZ(o) ? sn : cs) : (onZ(o) ? cs : -sn), ends = k > 0 ? [o.de, o.ate] : [-o.ate, -o.de], steps = [onZ(o) ? T.move(0, 0, c) : T.move(c, 0, 0)]; if (deg) steps.push(spin(deg)); b.with(steps, () => body(...ends, k < 0));
}

function piso(b, q) {
  const { x, z, altura: h, piso: f, teto: t } = q.room, wx = x[1] - x[0], wz = z[1] - z[0], [fm, fc, fo] = look(f, { mat: 'floor', cor: 'oak' }), [cm, cc, co] = look(t, { mat: 'ceil', cor: 'ceil' });
  b.quad([x[0], 0, z[0]], [0, 0, wz], [wx, 0, 0], fm, fc, fo);
  // o teto da varanda cobre também a espessura da parede da casa
  const e = q.externo ? q.casa.wall : 0, s = q.externo ? q.frente : null, x0 = x[0] - (s?.eixo === 0 && s.s > 0 ? e : 0), x1 = x[1] + (s?.eixo === 0 && s.s < 0 ? e : 0), z0 = z[0] - (s?.eixo === 2 && s.s > 0 ? e : 0), z1 = z[1] + (s?.eixo === 2 && s.s < 0 ? e : 0);
  b.quad([x0, h, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], cm, cc, co);
}
function paredes(b, q, casa) {
  const { x, z, altura: h } = q.room, list = q.room.paredes ?? Object.keys(LADOS).filter((l) => LADOS[l] !== q.frente).map((lado) => ({ lado }));
  for (const w of list) {
    const side = LADOS[w.lado], ax = side.eixo, c = side.s > 0 ? q.hi[ax] : q.lo[ax], [a0, a1] = ax ? x : z, put = ax ? wallZ : wallX;
    const holes = casa.aberturas.filter((o) => (o.a === q.z && o.lado === w.lado) || (o.b === q.z && o.side.eixo === ax && o.side.s === -side.s)).map((o) => [o.de, o.ate, o.y0, o.y1]).sort((p, r) => p[0] - r[0]);
    let a = a0; for (const t of w.trechos ?? [{}]) { const e = t.ate ?? a1, [mat, tint, o] = look({ ...w, ...t }, PAREDE); put(b, c, -side.s, a, e, h, holes.filter((k) => k[0] >= a - 1e-6 && k[1] <= e + 1e-6), mat, tint, o); a = e; }
  }
  // face de fora das paredes laterais da varanda, vista pelas janelas vizinhas
  for (const w of list) if (w.externa) {
    const s = LADOS[w.lado].s, [mat, tint, o] = look(w, PAREDE), t = casa.wall, [x0, x1] = x, zi = s > 0 ? q.hi[2] : q.lo[2], zo = zi + s * t, L = x1 - x0 - 0.01;
    if (s < 0) { b.quad([x1, -0.3, zo], [-L, 0, 0], [0, h + 0.6, 0], mat, tint, o); b.quad([x1, -0.3, zi], [0, 0, -t], [0, h + 0.6, 0], mat, tint, o); }
    else { b.quad([x1 - L, -0.3, zo], [L, 0, 0], [0, h + 0.6, 0], mat, tint, o); b.quad([x1, -0.3, zo], [0, 0, -t], [0, h + 0.6, 0], mat, tint, o); }
  }
}

// ---------- portas
function portas(b, q, casa) {
  const mine = casa.aberturas.filter((o) => ['porta', 'vao', 'entrada'].includes(o.tipo) && (o.a === q.z || o.b === q.z));
  for (const o of mine) if (o.b === q.z) { // vão entre os dois cômodos, com a soleira
    const [mat, tint] = look(o.soleira, { mat: 'floor', cor: 'oak', ...q.room.piso });
    at(b, o, o.lado === 'norte' || o.lado === 'oeste' ? 'norte' : 'sul', 0, (x0, x1) => { const [za, zb] = o.side.s > 0 ? [o.c, o.c + o.depth] : [o.c - o.depth, o.c]; b.with([], () => jamb(b, { x0, x1, h: o.altura }, za, zb, mat, tint)); });
  }
  for (const o of mine) {
    const here = o.a === q.z; if (o.guarnicao !== false) { // moldura do lado deste cômodo
      const s = here ? -o.side.s : o.side.s, c = here ? o.c : o.c + o.side.s * o.depth, tint = o.guarnicao ? rgb(o.guarnicao) : o.tipo === 'entrada' ? C.walnut : C.white;
      at(b, o, o.side.s > 0 ? 'sul' : 'norte', c, (x0, x1) => casing(b, { x0, x1, h: o.altura }, 0, s, tint));
    }
    if (!here || o.tipo === 'vao') continue;
    if (o.tipo === 'entrada') { at(b, o, 'sul', o.c, (x0, x1, flip) => entrada(b, o, x0, x1, flip)); continue; }
    if (o.folha === false) continue;
    const f = o.folha ?? {}, w = o.ate - o.de - (f.folga ?? 0.01), tint = rgb(f.cor ?? 'white'), mat = M[f.mat ?? 'paint'];
    at(b, o, o.side.s > 0 ? 'sul' : 'norte', o.c, (x0, x1, flip) => {
      const end = (f.dobradica === 'fim') !== flip, up = o.side.s > 0; // folha aberta a 90 graus, encostada fora do vão
      b.with([T.move(up ? (end ? x1 : x0 - FOLHA) : (end ? x1 + FOLHA : x0), 0, up ? -0.04 : 0.04), T.rotY(up ? Math.PI / 2 : -Math.PI / 2)], () => doorLeaf(b, w, o.altura, tint, mat));
    });
  }
}
function entrada(b, o, x0, x1) { // porta fechada, com fechadura e olho mágico
  const f = o.folha ?? {}, z = -0.02; b.with(T.move(x0, 0, z), () => doorLeaf(b, x1 - x0, o.altura, f.cor ? rgb(f.cor) : V.mul(C.walnut, 1.5), M[f.mat ?? 'wood'], [-1]));
  b.with([T.move(x1 - 0.07, 1.16, z), T.rotX(-Math.PI / 2)], () => b.lathe([[0.024, 0], [0.024, 0.008], [0.0005, 0.01]], 20, M.metal, C.steel));
  b.with([T.move((x0 + x1) / 2, 1.55, z - 0.012), T.rotX(-Math.PI / 2)], () => b.lathe([[0.012, 0], [0.011, 0.004], [0.0005, 0.005]], 14, M.metal, C.brass));
}

// ---------- janelas e portas de vidro: desenhadas para a parede leste, com o plano de dentro em x = 0
const ALU = [0.75, 0.75, 0.74];
function janela(b, o, z0, z1) {
  const { y0, y1 } = o, d = o.depth, wl = z1 - z0, hh = y1 - y0, mid = (z0 + z1) / 2, c = o.esquadria ? rgb(o.esquadria) : ALU;
  b.quad([0, y1, z0], [d, 0, 0], [0, 0, wl], M.paint, C.white); b.quad([0, y0, z0], [d, 0, 0], [0, hh, 0], M.paint, C.white); b.quad([d, y0, z1], [-d, 0, 0], [0, hh, 0], M.paint, C.white);
  b.box([-0.035, y0 - 0.03, z0 - 0.05], [d, y0, z1 + 0.05], M.gloss, [0.6, 0.58, 0.55], { r: 0.006 });
  frameX(b, 0.105, z0, z1, y0, y1, 0.03, c); frameX(b, 0.09, z0 + 0.025, mid + 0.025, y0, y1, 0.05, c); frameX(b, 0.12, mid - 0.025, z1 - 0.025, y0, y1, 0.05, c); // duas folhas de correr
  b.box([0.078, y0 + 0.6, mid + 0.012], [0.09, y0 + 0.75, mid + 0.03], M.metal, C.steel, { r: 0.003, k: 1 });
}
function portaVidro(b, o, z0, z1) {
  const h = o.altura, lw = correr(o), t = o.depth, q = { dens: 50 }, c = o.esquadria ? rgb(o.esquadria) : [0.05, 0.05, 0.052];
  b.quad([0, h, z0], [t, 0, 0], [0, 0, z1 - z0], M.paint, C.white, q); b.quad([0, 0, z0], [t, 0, 0], [0, h, 0], M.paint, C.white, q); b.quad([t, 0, z1], [-t, 0, 0], [0, h, 0], M.paint, C.white, q);
  b.quad([0, 0.001, z0], [0, 0, z1 - z0], [t, 0, 0], M.stone, [0.55, 0.54, 0.52], q);
  for (const x of [0.04, 0.08]) b.box([x, 0.001, z0 + 0.03], [x + 0.03, 0.01, z1 - 0.03], M.metal, ALU, { skip: '-y' });
  b.box([0.03, 0, z0], [0.12, h, z0 + 0.03], M.paint, c, { r: 0.003, k: 1 }); b.box([0.03, 0, z1 - 0.03], [0.12, h, z1], M.paint, c, { r: 0.003, k: 1 }); b.box([0.03, h - 0.03, z0 + 0.03], [0.12, h, z1 - 0.03], M.paint, c, { r: 0.003, k: 1 });
  for (const a of [z0 + 0.03, z1 - lw - 0.03]) for (const x of [0.04, 0.08]) frameX(b, x, a, a + lw, 0.01, h - 0.03, 0.045, c);
  for (const z of [z0 + lw + 0.005, z1 - lw - 0.017]) b.box([0.025, 0.95, z], [0.04, 1.2, z + 0.012], M.metal, C.steel, { r: 0.003, k: 1 });
}

// ---------- acabamentos
function rodape(b, q, casa) {
  const t = 0.014, H = 0.09, r = q.room.rodape; if (r === false || q.externo) return;
  // sem lista na planta: volta toda, menos nas portas
  const auto = () => Object.entries(LADOS).flatMap(([lado, side]) => {
    const ax = side.eixo, o2 = 2 - ax, c = side.s > 0 ? q.hi[ax] : q.lo[ax], ins = ax ? 0 : t, end = q.hi[o2] - ins;
    const cut = [...casa.aberturas.filter((o) => o.tipo !== 'janela' && ((o.a === q.z && o.lado === lado) || (o.b === q.z && o.side.eixo === ax && o.side.s === -side.s))).map((o) => { const m = o.tipo === 'porta-vidro' ? 0 : 0.07; return [o.de - m, o.ate + m]; })].sort((p, s) => p[0] - s[0]);
    const out = []; let a = q.lo[o2] + ins; for (const [p, s] of [...cut, [end, end]]) { if (Math.min(p, end) - a > 0.02) out.push([lado, a, Math.min(p, end)]); a = Math.max(a, s); } return out;
  });
  for (const [lado, a, e] of r ?? auto()) { const s = LADOS[lado], c = s.s > 0 ? q.hi[s.eixo] : q.lo[s.eixo], [p, k] = s.s > 0 ? [c - t, c] : [c, c + t]; const atras = (s.s > 0 ? '+' : '-') + (s.eixo ? 'z' : 'x'); if (s.eixo) baseboard(b, [a, 0, p], [e, H, k], atras); else baseboard(b, [p, 0, a], [k, H, e], atras); }
}
function moldura(b, q) {
  if (q.room.moldura === false || q.externo) return; const [x0, , z0] = q.lo, [x1, h, z1] = q.hi, k = 0.05;
  crown(b, [x0, h - k, z0], [x1, h, z0 + k], '-z-x+x'); crown(b, [x0, h - k, z1 - k], [x1, h, z1], '+z-x+x'); crown(b, [x0, h - k, z0 + k - 0.02], [x0 + k, h, z1 - k + 0.02], '-x-z+z'); crown(b, [x1 - k, h - k, z0 + k - 0.02], [x1, h, z1 - k + 0.02], '+x-z+z'); // entram 2 cm nas vizinhas, para fechar a quina arredondada
}
function interruptores(b, q) { // e tomadas: "y" muda a altura
  for (const s of q.room.interruptores ?? []) {
    const { eixo, s: d } = LADOS[s.lado], c = d > 0 ? q.hi[eixo] : q.lo[eixo], y = s.y ?? 1.1;
    if (eixo) plate(b, s.em, y, c, -d, s.verso); else b.with([T.move(c, 0, s.em), spin(90)], () => plate(b, 0, y, 0, -d, s.verso));
  }
}

const vidraca = (b, o) => at(b, o, 'leste', o.c, (z0, z1) => (o.tipo === 'janela' ? janela : portaVidro)(b, o, z0, z1));
const ETAPAS = {
  janelas: (b, q, casa) => { for (const o of casa.aberturas) if (o.a === q.z && (o.tipo === 'janela' || o.tipo === 'porta-vidro')) vidraca(b, o); },
  portas, interruptores, rodape, moldura,
};
// monta um cômodo na ordem da planta. A ordem muda só o desenho do atlas de luz, nunca o resultado visível.
export function montarComodo(b, q, casa, montarItens) {
  q.casa = casa; piso(b, q); paredes(b, q, casa); let done = 0; const all = q.itens.length;
  for (const e of q.room.ordem ?? ['janelas', 'portas', 'interruptores', 'rodape', 'moldura', 'itens']) {
    if (typeof e === 'object') { const n = q.itens.findIndex((i) => i.item.id === e.itensAte) + 1; montarItens(q.itens.slice(done, n)); done = n; } else if (e === 'itens') { montarItens(q.itens.slice(done)); done = all; } else ETAPAS[e](b, q, casa);
  }
}
