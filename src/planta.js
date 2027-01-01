// Lê a planta (plantas/*.json) e deduz dela tudo o que o resto do programa usa: cômodos, passagens, luzes, vidros, espelhos,
// obstáculos e pontos de interação. Unidade: metro. Y para cima. Norte = -Z, sul = +Z, oeste = -X, leste = +X.
import { V } from './geometry.js';
import { FIRST, G } from './materials.js';
import { colocar, obstaculos } from './pecas.js';
import { conferir } from './conferir.js';
import { CATALOGO, modelosDe } from './catalogo.js';
import { camadasDe } from './modelos.js';
import { momentosDe, soisDe } from './sol.js';
import { corDe } from './fotometria.js';

export const LADOS = { norte: { eixo: 2, s: -1 }, sul: { eixo: 2, s: 1 }, oeste: { eixo: 0, s: -1 }, leste: { eixo: 0, s: 1 } };
const MAX_LAYERS = 10, clone = (a) => a.map((v) => v.slice());
// caixa a partir de um lado: d0..d1 = distância para fora do plano da parede; a0..a1 = extensão ao longo dela
export function sideBox({ eixo, s }, c, d0, d1, a0, a1, y0, y1) { const lo = [a0, y0, a0], hi = [a1, y1, a1], p = c + s * d0, q = c + s * d1; lo[eixo] = Math.min(p, q); hi[eixo] = Math.max(p, q); return [lo, hi]; }
const sunFacing = (side, sun) => side.s * sun[side.eixo] > 0.05;

// resumo de tudo o que muda a luz de uma planta: se for outro, a luz calculada é de antes da mudança
export function assinatura({ parede, sol, solReal, aberturas, circuitos, comodos }) {
  const t = JSON.stringify([parede, sol, aberturas, (circuitos ?? []).map((c) => c.id), comodos.map(({ nome, sonda, ...r }) => r), ...(solReal ? [solReal] : [])]); let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0;
}

// cópia da planta com outros valores. trocas: { 'comodos.sala.piso.cor': [r, g, b] }; em uma lista, o nome é o id ou o lado do elemento, ou a posição dele
export function trocar(planta, trocas) {
  const nova = structuredClone(planta); for (const [caminho, valor] of Object.entries(trocas)) {
    const passos = caminho.split('.'), fim = passos.pop(); let o = nova; for (const p of passos) { o = Array.isArray(o) ? o.find((e) => e.id === p || e.lado === p) ?? o[p] : Object.hasOwn(o, p) ? o[p] : undefined; if (o === null || typeof o !== 'object') throw new Error(`Não encontrei "${p}" em "${caminho}".`); }
    o[fim] = valor;
  } return nova;
}

// Na exportação, associa luzes e vidros ao móvel de origem sem mudar a planta.
export function montarCasa(planta, origens) {
  const erros = conferir(planta); if (erros.length) throw new Error(`Planta com problemas:\n- ${erros.join('\n- ')}`);
  const wall = planta.parede ?? 0.15, sois = planta.solReal ? soisDe(planta.solReal) : [{ dir: V.norm(planta.sol ?? [1, 0.62, 0.3]) }];
  // ---------- cômodos ("zonas"): cada um tem sua faixa no atlas de luz, sua sonda de reflexo e suas luzes
  const zones = planta.comodos.map((r, z) => {
    const lo = [r.x[0], 0, r.z[0]], hi = [r.x[1], r.altura, r.z[1]];
    return { z, id: r.id, name: r.nome, lo, hi, probe: r.sonda ?? [(lo[0] + hi[0]) / 2, Math.min(1.4, r.altura * 0.55), (lo[2] + hi[2]) / 2], externo: !!r.externo, frente: r.externo ? LADOS[r.externo] : null, room: r, itens: [] };
  });
  const byId = new Map(zones.map((q) => [q.id, q])), inside = zones.filter((q) => !q.externo);

  // ---------- aberturas: ligam um cômodo ao vizinho do outro lado da parede, ou à rua
  const aberturas = (planta.aberturas ?? []).map((o) => {
    const a = byId.get(o.comodo), side = LADOS[o.lado], ax = side.eixo, other = 2 - ax, c = side.s > 0 ? a.hi[ax] : a.lo[ax], y0 = o.tipo === 'janela' ? o.peitoril : 0, y1 = y0 + o.altura;
    const b = zones.find((q) => { const gap = ((side.s > 0 ? q.lo[ax] : q.hi[ax]) - c) * side.s; return q !== a && gap > -1e-6 && gap < Math.max(0.35, wall + 0.05) && q.lo[other] < o.ate - 1e-6 && q.hi[other] > o.de + 1e-6; });
    // janela que dá para a rua: se há varanda na mesma fachada, ela pode aparecer pela janela
    const seen = b ?? (o.tipo === 'janela' ? zones.find((q) => q.externo && q.frente === side) : null), depth = b ? Math.abs((side.s > 0 ? b.lo[ax] : b.hi[ax]) - c) : wall + 0.01, exterior = o.tipo !== 'entrada' && (!b || b.externo) && !a.externo;
    return { ...o, a: a.z, b: b?.z ?? -1, ve: seen?.z ?? -1, side, c, depth, y0, y1, exterior, box: sideBox(side, c, 0, depth, o.de, o.ate, y0, y1) };
  });
  const portals = aberturas.filter((o) => o.tipo !== 'entrada').map((o) => ({ a: o.a, b: o.ve, box: o.box, side: o.side, exterior: o.exterior, porta: o.tipo !== 'janela' }));
  const near = zones.map((_, z) => [...new Set(portals.flatMap((p) => (p.a === z ? [p.b] : p.b === z ? [p.a] : [])).filter((n) => n >= 0))]);

  // ---------- peças: primeiro as que servem de apoio, depois as que estão sobre elas
  const placed = new Map(), all = new Map(planta.comodos.flatMap((r) => (r.itens ?? []).map((i) => [i.id, [i, r]])));
  const place = (id) => { let c = placed.get(id); if (c) return c; const [item, r] = all.get(id); c = colocar(item, CATALOGO[item.tipo], r, item.base ? place(item.base) : null); placed.set(id, c); return c; };
  for (const q of zones) q.itens = (q.room.itens ?? []).map((i) => place(i.id));

  // ---------- circuitos: conjuntos de luzes que acendem juntos. A ordem da planta é a ordem dos botões
  const shines = (c) => c.def.luz || c.def.tv, circuitos = (planta.circuitos ?? []).map((c) => ({ ...c }));
  for (const q of zones) for (const c of q.itens) if (shines(c) && !c.item.circuito) { // peça sem circuito ganha um, junto com as iguais do mesmo cômodo
    const id = `${q.id}-${c.item.tipo}`; if (!circuitos.some((k) => k.id === id)) circuitos.push({ id }); c.item = { ...c.item, circuito: id };
  }
  const lights = [], reach = (z) => [z, ...near[z]], index = new Map(circuitos.map((c, i) => [c.id, i]));
  for (const [i, k] of circuitos.entries()) {
    const uses = zones.flatMap((q) => q.itens.filter((c) => shines(c) && c.item.circuito === k.id).map((c) => [q, c])), first = uses[0]?.[1].def, L = first?.luz;
    Object.assign(k, { grupo: FIRST + i, tv: !!first?.tv, nome: k.nome ?? L?.nome ?? 'TV', alvo: k.alvo ?? L?.alvo ?? 'TV', cor: k.cor ?? (k.kelvin ? corDe(k.kelvin) : L?.cor), forca: uses[0]?.[1].item.forca ?? L?.forca, brilho: { ...L?.brilho, ...(k.kelvin && { cor: corDe(k.kelvin) }), ...k.brilho }, comodos: [...new Set(uses.map(([q]) => q.z))] });
    for (const [q, c] of uses) {
      c.grupo = k.grupo; if (c.item.luz === false) continue;
      for (const l of c.def.luzes?.(c.p, { frente: c.front }) ?? []) { // a força de cada luminária é relativa à do circuito
        const flat = Math.abs((l.d ?? [0, -1, 0])[1]) > 0.9 && c.rot % 180 === 90, e = c.escala, own = l.forca ?? c.item.forca ?? c.def.luz?.forca, r = { ...l, g: k.grupo, p: c.ponto(l.p), zones: reach(q.z), k: (l.k ?? 1) * (k.tv ? 1 : own / k.forca) }; delete r.forca;
        if (l.d) r.d = c.dir(l.d); if (l.eixo) r.eixo = c.dir(l.eixo); if (l.r) r.r = l.r * e; if (l.w) [r.w, r.h] = flat ? [l.h * e, l.w * e] : [l.w * e, l.h * e];
        if (l.shade) r.shade = { ...l.shade, r0: l.shade.r0 * e, r1: l.shade.r1 * e, y0: c.pos[1] + l.shade.y0 * e, y1: c.pos[1] + l.shade.y1 * e }; lights.push(r);
        origens?.set(r, c);
      }
    }
  }
  // camadas de luz guardadas em cada cômodo: céu, sol, os circuitos que mais importam ali e, por último, a TV
  for (const q of zones) {
    const dist = new Map([[q.z, 0]]); for (let d = 0, edge = [q.z]; edge.length && d < 9; d++) { edge = edge.flatMap((z) => near[z]).filter((n) => !dist.has(n)); for (const n of edge) dist.set(n, d + 1); }
    const rank = (k) => Math.min(...k.comodos.map((z) => dist.get(z) ?? 99)), usable = circuitos.filter((k) => rank(k) < 99), byRank = usable.slice().sort((a, b) => rank(a) - rank(b) || a.grupo - b.grupo);
    const pick = q.room.luzes?.map((id) => circuitos[index.get(id)]) ?? byRank, plain = pick.filter((k) => !k.tv).slice(0, MAX_LAYERS - 3), tv = pick.find((k) => k.tv && (q.room.luzes || rank(k) <= 1));
    q.lights = plain.map((k) => k.grupo); q.tv = tv?.grupo ?? -1;
    // botões na tela: as luzes do cômodo; na varanda, também as do cômodo que se abre para ela
    const rooms = q.externo ? [q.z, ...portals.filter((p) => p.porta && (p.a === q.z || p.b === q.z)).map((p) => (p.a === q.z ? p.b : p.a))] : [q.z];
    q.botoes = circuitos.filter((k) => k.comodos.some((z) => rooms.includes(z))).map((k) => k.id);
  }
  for (const [i, s] of sois.entries()) s.grupo = i ? FIRST + circuitos.length + i - 1 : G.SUN; // com mais de uma hora calculada, cada sol é um grupo e uma camada
  const extras = sois.slice(1).map((s) => s.grupo), layers = 3 + extras.length + Math.max(...zones.map((q) => q.lights.length)); // a última camada é sempre a da TV
  for (const q of zones) q.slots = [G.SKY, G.SUN, ...q.lights, ...Array(layers - 3 - extras.length - q.lights.length).fill(-1), ...extras, q.tv];

  // ---------- sol: um feixe por cômodo que o recebe direto; quem se abre para uma varanda usa o feixe dela. raio[z]: o feixe do cômodo, ou -1
  const union = (a, b) => [a[0].map((v, i) => Math.min(v, b[0][i])), a[1].map((v, i) => Math.max(v, b[1][i]))], grow = (b, m, my = m) => [[b[0][0] - m, b[0][1] - my, b[0][2] - m], [b[1][0] + m, b[1][1] + my, b[1][2] + m]];
  for (const sol of sois) { const beams = sol.beams = [], raio = sol.raio = zones.map(() => -1); for (const q of inside) {
    let box = null, zs = new Set([q.z]); const open = aberturas.filter((o) => o.exterior && o.a === q.z && sunFacing(o.side, sol.dir));
    for (const o of open) { if (o.ve >= 0) zs.add(o.ve); if (o.b < 0) box = union(box ?? clone(sideBox(o.side, o.c, 0, o.depth, o.de - 0.12, o.ate + 0.12, o.y0 - 0.12, o.y1 + 0.12)), sideBox(o.side, o.c, 0, o.depth, o.de - 0.12, o.ate + 0.12, o.y0 - 0.12, o.y1 + 0.12)); }
    const out = open.filter((o) => o.b >= 0).map((o) => zones[o.b]); for (const e of out) { const g = grow([e.lo, e.hi], 0.05); g[e.frente.s > 0 ? 0 : 1][e.frente.eixo] = (e.frente.s > 0 ? e.lo : e.hi)[e.frente.eixo]; box = box ? union(box, g) : g; }
    if (box) { raio[q.z] = beams.length; for (const e of out) if (raio[e.z] < 0) raio[e.z] = beams.length; beams.push({ box, zones: [...zs] }); }
  }
  for (const q of zones) if (q.externo && raio[q.z] < 0) { raio[q.z] = beams.length; beams.push({ box: grow([q.lo, q.hi], 0.05), zones: [q.z] }); } }

  // ---------- para o cálculo da luz: por onde entra o céu, o que está ao ar livre e o que é miolo de parede
  const skylights = aberturas.filter((o) => o.exterior).map((o) => ({ eixo: o.side.eixo, s: o.side.s, c: o.c, a: [o.de, o.ate], y: [o.y0, o.y1], zones: [o.a, ...near[o.a].filter((z) => !zones[z].externo)] }));
  const abertos = [...aberturas.filter((o) => o.exterior).map((o) => ({ box: o.box, eixo: o.side.eixo, s: o.side.s })), ...zones.filter((q) => q.externo).map((q) => ({ box: [q.lo, q.hi], eixo: q.frente.eixo, s: q.frente.s }))];
  const ar = [...zones.map((q) => [q.lo, q.hi]), ...aberturas.filter((o) => o.tipo !== 'entrada').map((o) => (o.tipo === 'janela' ? [[o.box[0][0] - (o.side.eixo ? 0.05 : 0), o.y0 - 0.03, o.box[0][2] - (o.side.eixo ? 0 : 0.05)], [o.box[1][0] + (o.side.eixo ? 0.05 : 0), o.y1, o.box[1][2] + (o.side.eixo ? 0 : 0.05)]] : o.box))];
  const solido = inside.map((q) => grow([q.lo, q.hi], wall + 0.005, 0.3));

  // ---------- espelhos e vidros
  const mirrors = [], glass = [];
  for (const q of zones) for (const c of q.itens) {
    for (const m of c.def.espelhos?.(c.p) ?? []) {
      const ax = m.n === 'x' ? 0 : 2, at = (a, y) => { const v = [a, y, a]; v[ax] = m.c; return c.ponto(v); }, d = [0, 0, 0]; d[ax] = m.s; const n = c.dir(d), p = at(m.a[0], m.y[0]), r = at(m.a[1], m.y[1]);
      mirrors.push({ n, p, box: [p.map((v, i) => Math.min(v, r[i])), p.map((v, i) => Math.max(v, r[i]))], zone: q.z });
    }
    for (const g of c.def.vidros?.(c.p) ?? []) {
      const ax = g.eixo === 'x' ? 0 : 2, at = (a, y) => { const v = [a, y, a]; v[ax] = g.c; return c.ponto(v); }, p = at(g.a[0], g.y[0]), r = at(g.a[1], g.y[1]), n = c.rot % 180 === 90 ? 2 - ax : ax;
      glass.push({ n, c: p[n], a: [p[2 - n], r[2 - n]].sort((x, y) => x - y), y: [p[1], r[1]], lo: q.z, hi: q.z, k: g.k });
      origens?.set(glass.at(-1), c);
    }
  }
  for (const [i, o] of aberturas.entries()) for (const g of vidrosDe(o)) {
    const n = o.side.eixo, near_ = o.a, far = o.ve >= 0 ? o.ve : o.a;
    glass.push({ n, c: o.c + o.side.s * g.d, a: g.a, y: g.y, lo: o.side.s > 0 ? near_ : far, hi: o.side.s > 0 ? far : near_, k: g.k, porta: o.tipo === 'porta-vidro' ? i : null });
  }

  // ---------- por onde não dá para passar
  const colliders = [];
  for (const q of zones) for (const [lado, side] of Object.entries(LADOS)) {
    if (q.externo && side === q.frente) { const r = sideBox(side, side.s > 0 ? q.hi[side.eixo] : q.lo[side.eixo], 0, 0.2, q.lo[2 - side.eixo] - 0.2, q.hi[2 - side.eixo] + 0.2, 0, 1); colliders.push([r[0][0], r[0][2], r[1][0], r[1][2]]); continue; }
    const o2 = 2 - side.eixo, c = side.s > 0 ? q.hi[side.eixo] : q.lo[side.eixo], gaps = aberturas.filter((o) => o.tipo !== 'janela' && o.tipo !== 'entrada' && ((o.a === q.z && o.lado === lado) || (o.b === q.z && o.side.eixo === side.eixo && o.side.s === -side.s))).map(passagem).sort((a, b) => a[0] - b[0]);
    let a = q.lo[o2] - wall; for (const [p, r] of [...gaps, [q.hi[o2] + wall, 0]]) { if (p > a + 1e-6) { const w = sideBox(side, c, 0, wall, a, p, 0, 1); colliders.push([w[0][0], w[0][2], w[1][0], w[1][2]]); } a = r; }
  }
  for (const o of aberturas) { const f = folhaAberta(o); if (f) colliders.push([f[0][0], f[0][2], f[1][0], f[1][2]]); }
  for (const q of zones) for (const c of q.itens) colliders.push(...obstaculos(c));

  // ---------- o que dá para ligar, desligar ou mudar; só vale para quem está no cômodo
  const hotspots = [], nameOf = (id) => circuitos[index.get(id)]?.alvo ?? circuitos.find((k) => k.id === id)?.alvo;
  for (const q of zones) {
    for (const c of q.itens) if (shines(c)) for (const h of c.def.alvos?.(c.p, { frente: c.front }) ?? []) hotspots.push({ id: c.item.circuito, p: c.ponto(h.p), r: h.r * c.escala, name: nameOf(c.item.circuito), zones: [q.z] });
    for (const s of q.room.interruptores ?? []) if (s.circuito) { const side = LADOS[s.lado], c = side.s > 0 ? q.hi[side.eixo] : q.lo[side.eixo], b = sideBox(side, c, -0.01, -0.01, s.em, s.em, s.y ?? 1.1, s.y ?? 1.1); hotspots.push({ id: s.circuito, p: b[0], r: 0.1, name: nameOf(s.circuito), zones: [q.z] }); }
  }
  for (const o of aberturas) if (o.tipo === 'janela') hotspots.push({ id: 'time', p: o.box[0].map((v, i) => (v + o.box[1][i]) / 2), r: Math.min(0.65, Math.min(o.ate - o.de, o.altura) * 0.46), name: 'hora do dia', zones: [o.a] });

  const fachada = zones.find((q) => q.externo)?.frente ?? aberturas.find((o) => o.exterior)?.side; // para onde olha a varanda ou, sem ela, a primeira janela
  const grupos = FIRST + circuitos.length + extras.length, inicio = planta.inicio ?? { em: [(zones[0].lo[0] + zones[0].hi[0]) / 2, (zones[0].lo[2] + zones[0].hi[2]) / 2], giro: 180, inclina: -6 };
  const away = (p, q) => Math.hypot(Math.max(q.lo[0] - p[0], 0, p[0] - q.hi[0]), Math.max(q.lo[2] - p[2], 0, p[2] - q.hi[2]));
  return {
    planta, id: planta.id, nome: planta.nome, tipo: planta.tipo ?? 'imóvel', piso: planta.alturaDaRua ?? null, wall, sois, momentos: momentosDe(planta), frente: fachada ? [fachada.eixo ? 0 : fachada.s, fachada.eixo ? fachada.s : 0] : [0, -1], solReal: planta.solReal ?? null, zones, aberturas, portals, near, circuitos, grupos, camadas: camadasDe(modelosDe(planta)), layers, lights, skylights, abertos, ar, solido, mirrors, glass, colliders, hotspots, inicio,
    noite: planta.noite ?? circuitos.filter((k) => !k.tv && k.brilho?.cor?.[2] < 0.5).map((k) => k.id), acesas: planta.acesas ?? [], cenas: planta.cenas ?? [],
    // cômodo de um ponto; no meio de uma parede vale o mais próximo
    zoneAt(p) { let best = 0, d = Infinity; for (const q of zones) { const e = away(p, q); if (e < d) { d = e; best = q.z; } } return best; },
  };
}

// ---------- medidas das aberturas, usadas também por casca.js
export const FOLHA = 0.035; // espessura da folha da porta
export const correr = (o) => (o.ate - o.de) / 4; // porta de vidro: quatro folhas, as duas do meio ficam abertas
const passagem = (o) => (o.tipo === 'porta-vidro' ? [o.de + correr(o) + 0.05, o.ate - correr(o) - 0.05] : [o.de, o.ate]);
function vidrosDe(o) {
  if (o.tipo === 'janela') return [{ d: 0.112, a: [o.de, o.ate], y: [o.y0, o.y1], k: 0.015 }]; if (o.tipo !== 'porta-vidro') return [];
  const w = correr(o); return [[o.de + 0.03, o.de + w + 0.03], [o.ate - w - 0.03, o.ate - 0.03]].flatMap((a) => [0.055, 0.095].map((d) => ({ d, a, y: [0.03, o.altura - 0.03], k: 0.02 })));
}
function folhaAberta(o) { // a folha fica aberta a 90 graus, para dentro do cômodo da abertura
  if (o.tipo !== 'porta' || o.folha === false) return null; const w = o.ate - o.de - (o.folha?.folga ?? 0.01), end = o.folha?.dobradica === 'fim';
  return sideBox(o.side, o.c, -0.05 - w, 0, end ? o.ate : o.de - FOLHA, end ? o.ate + FOLHA : o.de, 0, 1);
}
