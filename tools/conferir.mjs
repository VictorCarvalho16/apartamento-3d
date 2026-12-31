// Confere uma planta sem abrir o navegador: erros do arquivo, móveis fora do lugar, passagens tapadas e estado da luz.
// Uso: node tools/conferir.mjs [planta] [--mapa] [--json]   (sai com código 1 se houver erro)
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { conferir } from '../src/conferir.js';
import { montarCasa, assinatura, correr } from '../src/planta.js';
import { caixas, countPatches } from '../src/scene.js';
import './modelos.mjs';

const RAIZ = new URL('../', import.meta.url), CORPO = 0.2; // CORPO: raio de quem anda, o mesmo de main.js
export const listar = () => readdirSync(new URL('plantas/', RAIZ)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const ler = (caminho) => JSON.parse(readFileSync(new URL(caminho, RAIZ), 'utf8'));
export function abrir(id) {
  if (!listar().includes(id)) throw new Error(`Não existe plantas/${id}.json. Plantas: ${listar().join(', ')}`);
  try { return ler(`plantas/${id}.json`); } catch (e) { throw new Error(`plantas/${id}.json não é um JSON válido: ${e.message}`); }
}

// obstáculos podem estar girados: [x0, z0, x1, z1] ou, no sistema da peça, mais [x, z, cosseno, seno]
export function livre(casa, x, z, raio = CORPO) {
  return !casa.colliders.some((c) => {
    let a = x, b = z; if (c.length > 4) { const dx = x - c[4], dz = z - c[5]; a = c[6] * dx - c[7] * dz; b = c[7] * dx + c[6] * dz; }
    return Math.hypot(a - Math.min(c[2], Math.max(c[0], a)), b - Math.min(c[3], Math.max(c[1], b))) < raio;
  });
}

// grade do chão: 1 = dá para chegar a partir do início, 0 = livre mas isolado, -1 = obstáculo ou fora da casa
export function piso(casa, passo = 0.05) {
  const x0 = Math.min(...casa.zones.map((q) => q.lo[0])), z0 = Math.min(...casa.zones.map((q) => q.lo[2]));
  const w = Math.ceil((Math.max(...casa.zones.map((q) => q.hi[0])) - x0) / passo) + 1, h = Math.ceil((Math.max(...casa.zones.map((q) => q.hi[2])) - z0) / passo) + 1;
  const dentro = (x, z) => [...casa.zones.map((q) => [q.lo, q.hi]), ...casa.portals.filter((p) => p.porta).map((p) => p.box)].some(([a, b]) => x >= a[0] && x <= b[0] && z >= a[2] && z <= b[2]);
  const g = new Int8Array(w * h).fill(-1); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * passo, z = z0 + j * passo; if (dentro(x, z) && livre(casa, x, z)) g[j * w + i] = 0; }
  const [x, z] = casa.inicio.em, fila = [[Math.round((x - x0) / passo), Math.round((z - z0) / passo)]];
  while (fila.length) { const [i, j] = fila.pop(); if (i < 0 || j < 0 || i >= w || j >= h || g[j * w + i] !== 0) continue; g[j * w + i] = 1; fila.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return { g, w, h, x0, z0, passo };
}

function avisos(casa, chao) {
  const out = [], caixa = caixas(casa), m = (v) => `${v.toFixed(2)} m`;
  const comeco = livre(casa, ...casa.inicio.em); if (!comeco) out.push('inicio: a visita começa em cima de um móvel ou de uma parede');
  for (const q of casa.zones) {
    let livres = 0, chega = 0; for (let j = 0; j < chao.h; j++) for (let i = 0; i < chao.w; i++) { const x = chao.x0 + i * chao.passo, z = chao.z0 + j * chao.passo, v = chao.g[j * chao.w + i]; if (v >= 0 && x >= q.lo[0] && x <= q.hi[0] && z >= q.lo[2] && z <= q.hi[2]) { livres++; chega += v; } }
    if (comeco && !chega) out.push(`cômodo ${q.id}: não dá para entrar a partir do início (falta uma porta ou há algo na frente dela)`); else if (comeco && chega < livres * 0.6) out.push(`cômodo ${q.id}: só dá para chegar a ${Math.round(100 * chega / livres)}% do chão livre`);
    if (!q.itens.some((c) => c.def.luz) && !q.externo) out.push(`cômodo ${q.id}: não tem nenhuma luz e fica escuro à noite`);
    const sobra = casa.circuitos.filter((k) => !k.tv && k.comodos.includes(q.z) && !q.lights.includes(k.grupo)); if (sobra.length) out.push(`cômodo ${q.id}: tem mais luzes separadas do que cabe; estas não iluminam: ${sobra.map((k) => k.id).join(', ')}. Junte algumas no mesmo circuito`);
    for (const c of q.itens) {
      const b = caixa.get(c.item.id); if (!b) continue; const nome = `peça ${c.item.id}`;
      const fora = [['oeste', q.lo[0] - b[0][0]], ['leste', b[1][0] - q.hi[0]], ['norte', q.lo[2] - b[0][2]], ['sul', b[1][2] - q.hi[2]], ['teto', b[1][1] - q.hi[1]], ['chão', -b[0][1]]].filter(([lado, d]) => d > (c.def.grupo === 'Plantas' ? 0.1 : 0.03) && !(q.externo && q.room.externo === lado));
      if (fora.length) out.push(`${nome}: atravessa ${fora.map(([lado, d]) => `${['teto', 'chão'].includes(lado) ? `o ${lado}` : `a parede ${lado}`} em ${m(d)}`).join(' e ')}`);
      if (['cortina', 'guarda-corpo'].includes(c.item.tipo)) continue;
      for (const o of casa.aberturas) { // peça na frente de porta ou colada no vidro da janela
        const lado = o.a === q.z ? 1 : o.b === q.z ? -1 : 0; if (!lado) continue; const e = o.side.eixo, t = 2 - e, fundo = o.tipo === 'janela' ? 0.06 : 0.35, [de, ate] = o.tipo === 'porta-vidro' ? [o.de + correr(o), o.ate - correr(o)] : [o.de, o.ate], plano = lado > 0 ? o.c : o.c + o.side.s * o.depth, dir = -o.side.s * lado;
        const [p, r] = [plano, plano + dir * fundo].sort((u, v) => u - v), junto = Math.min(b[1][t], ate) - Math.max(b[0][t], de), alto = Math.min(b[1][1], o.y1) - Math.max(b[0][1], o.y0);
        if (Math.min(b[1][e], r) - Math.max(b[0][e], p) > 0.01 && junto > 0.12 && alto > 0.12 && c.def.apoio !== 'teto') out.push(`${nome}: fica na frente da abertura ${o.id}`);
      }
    }
    // móveis de chão que se atravessam (cadeira sob a mesa e objeto sobre móvel são normais)
    const no_chao = q.itens.filter((c) => c.def.ocupa && c.def.apoio === 'chao' && !c.item.base && c.rot % 90 === 0 && !/^cadeira/.test(c.item.tipo)), junto = (a, b) => { const p = caixa.get(a.item.id), q = caixa.get(b.item.id); return Math.min(p[1][1], q[1][1]) - Math.max(p[0][1], q[0][1]) > 0.04; }, rets = (c) => c.def.ocupa(c.p).map((r) => { const a = c.ponto([r[0], 0, r[1]]), b = c.ponto([r[2], 0, r[3]]); return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])]; });
    for (let i = 0; i < no_chao.length; i++) for (let j = i + 1; j < no_chao.length; j++) if (junto(no_chao[i], no_chao[j])) for (const a of rets(no_chao[i])) for (const b of rets(no_chao[j])) if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.04 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.04) { const t = `peça ${no_chao[j].item.id}: ocupa o mesmo lugar que ${no_chao[i].item.id}`; if (!out.includes(t)) out.push(t); }
  }
  return out;
}

export function luz(id, planta) {
  let i; try { i = ler(`assets/luz/${id}/indice.json`); } catch { return 'sem luz calculada (abre com a provisória)'; }
  if (i.assinatura === assinatura(planta)) return 'em dia'; return `desatualizada (a planta mudou depois do cálculo); refaça com: node tools/bake.mjs ${id}`;
}

export function revisar(id) {
  const planta = abrir(id), erros = conferir(planta); if (erros.length) return { id, erros, avisos: [] };
  const casa = montarCasa(planta), chao = piso(casa);
  return { id, erros, avisos: avisos(casa, chao), luz: luz(id, planta), comodos: casa.zones.map((q) => ({ id: q.id, area: +((q.hi[0] - q.lo[0]) * (q.hi[2] - q.lo[2])).toFixed(1), pecas: q.itens.length, botoes: q.botoes })), retangulos: countPatches(casa), casa };
}

// planta vista de cima em texto: # obstáculo, . chão livre, ? livre mas isolado, @ início
export function mapa(casa) {
  const { g, w, h, x0, z0 } = piso(casa, 0.1), [x, z] = casa.inicio.em, rot = (v) => v.toFixed(1).padStart(5), linhas = [];
  for (let j = 0; j < h; j++) linhas.push(`${j % 5 ? '     ' : rot(z0 + j * 0.1)} ${Array.from({ length: w }, (_, i) => (i === Math.round((x - x0) / 0.1) && j === Math.round((z - z0) / 0.1) ? '@' : g[j * w + i] === 1 ? '.' : g[j * w + i] === 0 ? '?' : '#')).join('')}`);
  return [`norte em cima; cada letra vale 10 cm; x começa em ${x0.toFixed(2)} e os números à esquerda são z`, ...linhas].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), ids = args.filter((a) => !a.startsWith('--')); let ruim = false; const tudo = [];
  for (const id of ids.length ? ids : listar()) {
    let r; try { r = revisar(id); } catch (e) { r = { id, erros: [e.message], avisos: [] }; } ruim ||= r.erros.length > 0; const { casa, ...dados } = r; tudo.push(dados); if (args.includes('--json')) continue;
    console.log(`\n${id}: ${r.erros.length ? `${r.erros.length} erro(s)` : 'sem erros'}, ${r.avisos.length} aviso(s)`);
    for (const e of r.erros) console.log(`  ERRO   ${e}`); for (const a of r.avisos) console.log(`  aviso  ${a}`);
    if (casa) { for (const c of r.comodos) console.log(`  ${c.id}: ${c.area} m², ${c.pecas} peças, botões: ${c.botoes.join(', ') || 'nenhum'}`); console.log(`  luz: ${r.luz}`); if (args.includes('--mapa')) console.log(mapa(casa)); }
  }
  if (args.includes('--json')) console.log(JSON.stringify(tudo, null, 1)); process.exitCode = ruim ? 1 : 0;
}
