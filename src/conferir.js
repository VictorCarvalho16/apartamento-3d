// Confere uma planta antes de montar. Devolve a lista de problemas em texto; vazia quando está tudo certo.
// É a mesma conferência para quem escreve o arquivo à mão e, no futuro, para o editor.
import { CATALOGO } from './catalogo.js';
import { problema, rgb } from './moveis/campos.js';
import { M } from './materials.js';
import { soisDe } from './sol.js';

const LADO = ['norte', 'sul', 'oeste', 'leste'], ABERTURAS = ['porta', 'vao', 'entrada', 'janela', 'porta-vidro'];
const ETAPAS = ['janelas', 'portas', 'interruptores', 'rodape', 'moldura', 'itens'];
const num = Number.isFinite, pair = (v) => Array.isArray(v) && v.length === 2 && v.every(num) && v[0] < v[1], point = (v, ...n) => Array.isArray(v) && n.includes(v.length) && v.every(num);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function conferir(planta) {
  const out = [], say = (onde, texto) => out.push(`${onde}: ${texto}`), ids = new Map();
  const uniq = (id, onde, set = ids) => { if (typeof id !== 'string' || !ID.test(id)) say(onde, `o id "${id}" deve ter só letras minúsculas sem acento, números e hífens`); else if (set.has(id)) say(onde, `o id "${id}" já é usado em ${set.get(id)}`); else set.set(id, onde); };
  if (planta?.versao !== 1) return ['a planta precisa de "versao": 1']; if (!ID.test(planta.id ?? '')) say('planta', 'falta um "id" válido'); if (!Array.isArray(planta.comodos) || !planta.comodos.length) return [...out, 'a planta não tem cômodos'];
  for (const [onde, l] of [['comodos', planta.comodos], ['aberturas', planta.aberturas], ['circuitos', planta.circuitos], ...planta.comodos.map((r) => [`itens de ${r?.id}`, r?.itens])]) if (l !== undefined && !(Array.isArray(l) && l.every((v) => v && typeof v === 'object'))) return [...out, `${onde}: precisa ser uma lista de objetos`];
  if (planta.sol && !point(planta.sol, 3)) say('sol', 'precisa de [x, y, z] apontando para o sol'); else if (planta.sol && planta.sol[1] <= 0) say('sol', 'precisa estar acima do horizonte (y maior que zero)');
  if (planta.solReal !== undefined) {
    const s = planta.solReal ?? {}, em = (v, a, b) => num(v) && v >= a && v <= b, dia = /^\d{4}-\d{2}-\d{2}$/.test(s.data) && new Date(`${s.data}T00:00:00Z`), antes = out.length;
    if (!em(s.latitude, -90, 90) || !em(s.longitude, -180, 180)) say('solReal', 'precisa de latitude (-90 a 90) e longitude (-180 a 180), em graus'); if (!em(s.fuso, -12, 14)) say('solReal', 'precisa de "fuso", a diferença para o horário UTC: -3 em Brasília'); if (s.norte !== undefined && !em(s.norte, -360, 360)) say('solReal', '"norte" é um ângulo em graus');
    if (!dia || !num(dia.getTime()) || dia.toISOString().slice(0, 10) !== s.data) say('solReal', 'precisa de "data" no formato 2026-06-21');
    if (!Array.isArray(s.horas) || s.horas.length < 1 || s.horas.length > 4 || !s.horas.every((h, i) => em(h, 0, 23.99) && (!i || h > s.horas[i - 1]))) say('solReal', '"horas" é uma lista crescente de 1 a 4 horas, como [9, 13, 17]; meia hora é 0.5');
    if (out.length === antes) for (const h of soisDe(s)) if (h.altura < 3) say('solReal', `às ${h.nome} de ${s.data} o sol está ${h.altura < 0 ? 'abaixo do' : 'rente ao'} horizonte (${h.altura.toFixed(1)} graus): use horas em que ele passe de 3 graus`);
  }
  if (planta.alturaDaRua !== undefined && !(num(planta.alturaDaRua) && planta.alturaDaRua >= 0 && planta.alturaDaRua <= 60)) say('alturaDaRua', 'vai de 0 a 60 metros');
  if (planta.parede !== undefined && !(planta.parede >= 0.08 && planta.parede <= 0.3)) say('parede', 'a espessura vai de 0.08 a 0.3');

  // circuitos (podem ter o mesmo id de um cômodo ou de uma peça)
  const circuits = new Map(); for (const c of planta.circuitos ?? []) uniq(c.id, `circuito ${c.id}`, circuits);
  for (const k of ['noite', 'acesas']) for (const c of planta[k] ?? []) if (!circuits.has(c)) say(k, `não existe o circuito "${c}"`);
  for (const c of planta.circuitos ?? []) if (c.kelvin !== undefined && !(num(c.kelvin) && c.kelvin >= 2000 && c.kelvin <= 6500)) say(`circuito ${c.id}`, 'kelvin vai de 2000 a 6500');
  const cenas = new Map(); if (planta.cenas !== undefined && !(Array.isArray(planta.cenas) && planta.cenas.every((c) => c && typeof c === 'object'))) say('cenas', 'precisa ser uma lista de objetos'); else for (const c of planta.cenas ?? []) { uniq(c.id, `cena ${c.id}`, cenas); if (!c.nome) say(`cena ${c.id}`, 'falta o nome'); if (!Array.isArray(c.acesas)) say(`cena ${c.id}`, 'falta a lista "acesas"'); else for (const k of c.acesas) if (!circuits.has(k)) say(`cena ${c.id}`, `não existe o circuito "${k}"`); }

  // acabamentos: { mat, cor, pontos }
  const finish = (a, onde) => { if (!a) return; if (a.mat !== undefined && !Object.hasOwn(M, a.mat)) say(onde, `não existe o material "${a.mat}"`); if (a.cor !== undefined && !rgb(a.cor)) say(onde, `não existe a cor "${a.cor}"`); };

  // cômodos
  const rooms = new Map();
  for (const r of planta.comodos) {
    const onde = `cômodo ${r.id}`; uniq(r.id, onde); rooms.set(r.id, r);
    if (!pair(r.x) || !pair(r.z)) { say(onde, 'precisa de x e z como [menor, maior]'); return out; } if (!(r.altura >= 2 && r.altura <= 6)) say(onde, 'a altura vai de 2 a 6 metros'); if (r.x[1] - r.x[0] < 0.8 || r.z[1] - r.z[0] < 0.8) say(onde, 'cada lado precisa de pelo menos 0.8 m');
    if (r.externo && !LADO.includes(r.externo)) say(onde, `"externo" diz para onde a área aberta olha: ${LADO.join(', ')}`);
    finish(r.piso, `${onde}, piso`); finish(r.teto, `${onde}, teto`); for (const p of r.paredes ?? []) { if (!LADO.includes(p.lado)) say(`${onde}, paredes`, `lado "${p.lado}" não existe`); finish(p, `${onde}, parede ${p.lado}`); for (const t of p.trechos ?? []) finish(t, `${onde}, parede ${p.lado}`); }
    for (const c of r.luzes ?? []) if (!circuits.has(c)) say(`${onde}, luzes`, `não existe o circuito "${c}"`); for (const s of r.interruptores ?? []) { if (!LADO.includes(s.lado) || !num(s.em)) say(`${onde}, interruptores`, 'cada um precisa de "lado" e "em"'); if (s.circuito && !circuits.has(s.circuito)) say(`${onde}, interruptores`, `não existe o circuito "${s.circuito}"`); }
    if (r.rodape && !(Array.isArray(r.rodape) && r.rodape.every((t) => LADO.includes(t?.[0]) && t[1] < t[2]))) say(`${onde}, rodapé`, 'cada trecho é [lado, começo, fim]; use false para não ter');
    for (const e of r.ordem ?? []) if (!(ETAPAS.includes(e) || (typeof e === 'object' && e.itensAte))) say(`${onde}, ordem`, `etapa "${e}" não existe`);
  }
  const list = planta.comodos; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (Math.min(a.x[1], b.x[1]) - Math.max(a.x[0], b.x[0]) > 1e-6 && Math.min(a.z[1], b.z[1]) - Math.max(a.z[0], b.z[0]) > 1e-6) say(`cômodo ${b.id}`, `está por cima do cômodo ${a.id}`); }
  if (planta.inicio && (!point(planta.inicio.em, 2) || !list.some((r) => !r.externo && planta.inicio.em[0] > r.x[0] && planta.inicio.em[0] < r.x[1] && planta.inicio.em[1] > r.z[0] && planta.inicio.em[1] < r.z[1]))) say('inicio', 'o ponto "em" precisa estar dentro de um cômodo');

  // aberturas
  const taken = new Map();
  for (const o of planta.aberturas ?? []) {
    const onde = `abertura ${o.id}`, r = rooms.get(o.comodo); uniq(o.id, onde); if (!ABERTURAS.includes(o.tipo)) say(onde, `tipo "${o.tipo}" não existe (use ${ABERTURAS.join(', ')})`); if (!r) { say(onde, `não existe o cômodo "${o.comodo}"`); continue; } if (!LADO.includes(o.lado)) { say(onde, `lado "${o.lado}" não existe`); continue; }
    const [a, b] = o.lado === 'norte' || o.lado === 'sul' ? r.x : r.z; if (!num(o.de) || !num(o.ate) || o.ate - o.de < 0.4) say(onde, 'precisa de "de" e "ate" com pelo menos 0.4 m entre eles'); else if (o.de < a || o.ate > b) say(onde, `sai da parede, que vai de ${a} a ${b}`);
    if (!num(o.altura) || o.altura <= 0) say(onde, 'falta a altura'); else if ((o.tipo === 'janela' ? o.peitoril : 0) + o.altura > r.altura - 0.02) say(onde, 'passa da altura do cômodo'); if (o.tipo === 'janela' && !(o.peitoril > 0)) say(onde, 'janela precisa de "peitoril" (altura do chão até ela)');
    if (r.externo) say(onde, 'declare a abertura no cômodo interno, não na área externa'); const key = `${o.comodo} ${o.lado}`, near = taken.get(key) ?? []; for (const q of near) if (Math.min(q.ate, o.ate) > Math.max(q.de, o.de)) say(onde, `encosta na abertura ${q.id}`); near.push(o); taken.set(key, near);
  }

  // peças
  const items = new Map(list.flatMap((r) => (r.itens ?? []).map((i) => [i.id, [i, r]])));
  for (const r of list) for (const i of r.itens ?? []) {
    const onde = `peça ${i.id}`, def = CATALOGO[i.tipo]; uniq(i.id, onde); if (!def) { say(onde, `não existe a peça "${i.tipo}" na biblioteca`); continue; } if (!point(i.em, 2, 3)) say(onde, 'precisa de "em": [x, z] ou [x, y, z]'); if (i.giro !== undefined && !num(i.giro)) say(onde, 'giro precisa ser um número em graus');
    if (i.escala !== undefined && !(i.escala >= 0.3 && i.escala <= 3)) say(onde, 'escala vai de 0.3 a 3'); if (i.circuito && !circuits.has(i.circuito)) say(onde, `não existe o circuito "${i.circuito}"`);
    for (const [k, v] of Object.entries(i.ajustes ?? {})) { const c = def.campos[k]; if (!c) { say(onde, `não tem o ajuste "${k}" (tem ${Object.keys(def.campos).join(', ')})`); continue; } if (v === null && c.padrao === null) continue; const p = problema(c, v); if (p) say(onde, `${k} ${p}`); }
    if (def.confere && !out.some((t) => t.startsWith(`${onde}:`))) for (const t of def.confere(i.ajustes ?? {})) say(onde, t);
    if (i.base) { const seen = new Set([i.id]); let b = i.base; while (b) { if (seen.has(b)) { say(onde, 'as peças de apoio formam um círculo'); break; } seen.add(b); const up = items.get(b); if (!up) { say(onde, `não existe a peça de apoio "${b}"`); break; } if (up[1] !== r) { say(onde, `a peça de apoio "${b}" está em outro cômodo`); break; } b = up[0].base; } }
    if (def.espelhos && !i.base && (i.giro ?? 0) % 90) say(onde, 'peça com espelho só gira de 90 em 90 graus'); if (def.vidros && (i.giro ?? 0) % 90) say(onde, 'peça com vidro só gira de 90 em 90 graus');
  }
  return out;
}
