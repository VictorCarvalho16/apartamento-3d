// Mostra a biblioteca: peças, ajustes, limites, cores e materiais. É gerado do código, então nunca fica desatualizado.
// Uso: node tools/catalogo.mjs            lista tudo em uma linha por peça
//      node tools/catalogo.mjs sofa tv    detalhes das peças
//      node tools/catalogo.mjs cores      paleta e materiais
//      node tools/catalogo.mjs --gravar   atualiza docs/catalogo.json e docs/catalogo.md
import { writeFileSync } from 'node:fs';
import { CATALOGO } from '../src/catalogo.js';
import { C } from '../src/parts.js';
import { MATS } from '../src/materials.js';
import { montarCasa } from '../src/planta.js';
import { caixas } from '../src/scene.js';
import './modelos.mjs';

const APOIO = { chao: 'chão', mesa: 'em cima de um móvel', parede: 'parede', teto: 'teto' };
const jeito = (d) => `apoio: ${APOIO[d.apoio]}; posição: ${d.posicao}; tamanho padrão: ${d.tamanho.map((v) => v.toFixed(2)).join(' × ')} m`;
// Monta cada peça sozinha, no tamanho padrão e olhando para o sul, para medir a caixa e descobrir de onde a posição é contada
function medir() {
  const itens = Object.keys(CATALOGO).map((tipo, i) => ({ id: tipo, tipo, em: [10 * i + 10, 2, 5], giro: 0 }));
  const b = caixas(montarCasa({ versao: 1, id: 'medida', nome: '', comodos: [{ id: 'sala', nome: '', x: [0, 10 * itens.length + 20], z: [0, 10], altura: 6, itens }] }));
  return Object.fromEntries(itens.map(({ id, em }) => { const [lo, hi] = b.get(id), d = CATALOGO[id]; return [id, { posicao: id === 'guarda-corpo' ? 'meio da borda da varanda' : id === 'box-banheiro' ? 'meio da linha do vidro' : id === 'luminaria-mesa' ? 'centro da base' : lo[2] - em[2] > -0.3 * (hi[2] - lo[2]) && d.apoio !== 'teto' ? 'meio da borda de trás' : 'centro', tamanho: [0, 2, 1].map((k) => +(hi[k] - lo[k]).toFixed(2)) }]; }));
}
const campo = (c) => {
  const o = { nome: c.nome, tipo: c.tipo, padrao: c.padrao };
  if ('min' in c) Object.assign(o, { min: c.min, max: c.max }); if (c.inteiro) o.inteiro = true; if (c.opcoes) o.opcoes = c.opcoes; if (c.item) o.item = c.item; return o;
};
export const dados = (m = medir()) => ({
  sobre: 'Peças da biblioteca de móveis. Medidas em metros. tamanho: largura, profundidade e altura no tamanho padrão. Gerado por "node tools/catalogo.mjs --gravar".',
  pecas: Object.fromEntries(Object.entries(CATALOGO).map(([k, d]) => [k, { nome: d.nome, grupo: d.grupo, apoio: d.apoio, ...m[k], ...(d.luz && { luz: true }), ...(d.tv && { tv: true }), ...(d.topo && { apoiaObjetos: true }), ...((d.espelhos || d.vidros) && { giro: 'de 90 em 90 graus' }), ajustes: Object.fromEntries(Object.entries(d.campos).filter(([, c]) => c.tipo !== 'interno').map(([n, c]) => [n, campo(c)])) }])),
  cores: C, materiais: MATS.map((m) => m.name),
});
const valor = (v) => (v === null ? 'nenhum' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const aceita = (c) => (c.tipo === 'medida' ? `${c.min} a ${c.max} m` : c.tipo === 'numero' ? `${c.min} a ${c.max}${c.inteiro ? ', inteiro' : ''}` : c.tipo === 'cor' ? 'cor' : c.tipo === 'liga' ? 'true ou false' : c.tipo === 'opcao' ? Object.entries(c.opcoes).map(([k, t]) => `${k} (${t})`).join(', ') : c.tipo === 'material' ? c.opcoes.join(', ') : c.item ?? 'lista');

function markdown(d) {
  const grupos = {}; for (const [k, p] of Object.entries(d.pecas)) (grupos[p.grupo] ??= []).push([k, p]);
  let o = '# Catálogo de peças\n\nGerado do código por `npm run catalogo -- --gravar`; não edite à mão. O tamanho padrão é largura × profundidade × altura. Para usar as peças, veja [a biblioteca de móveis](moveis.md). A mesma lista, para programas, está em [catalogo.json](catalogo.json).\n';
  for (const [g, l] of Object.entries(grupos)) { o += `\n## ${g}\n`; for (const [k, p] of l) { const extra = [jeito(p), p.luz && 'acende', p.tv && 'liga e desliga', p.apoiaObjetos && 'apoia objetos', p.giro && `gira só ${p.giro}`].filter(Boolean).join('; '); o += `\n### ${p.nome} (\`${k}\`)\n\n${extra[0].toUpperCase()}${extra.slice(1)}.\n\n| Ajuste | O que é | Padrão | Aceita |\n| --- | --- | --- | --- |\n${Object.entries(p.ajustes).map(([n, c]) => `| \`${n}\` | ${c.nome} | ${valor(c.padrao).replaceAll('|', '\\|')} | ${aceita(c).replaceAll('|', '\\|')} |`).join('\n')}\n`; } }
  return `${o}\n## Cores\n\nNomes aceitos em qualquer ajuste de cor. Também vale \`[r, g, b]\` de 0 a 1, em espaço linear.\n\n${Object.keys(d.cores).map((k) => `\`${k}\``).join(', ')}\n\n## Materiais\n\n${d.materiais.map((k) => `\`${k}\``).join(', ')}\n`;
}

const args = process.argv.slice(2), d = dados();
if (args.includes('--gravar')) {
  writeFileSync(new URL('../docs/catalogo.json', import.meta.url), `${JSON.stringify(d, null, 1)}\n`); writeFileSync(new URL('../docs/catalogo.md', import.meta.url), markdown(d)); console.log(`docs/catalogo.json e docs/catalogo.md: ${Object.keys(d.pecas).length} peças`);
} else if (args.includes('--json')) console.log(JSON.stringify(d, null, 1));
else if (args.includes('cores')) console.log(`cores: ${Object.entries(d.cores).map(([k, v]) => `${k} [${v}]`).join(', ')}\n\nmateriais: ${d.materiais.join(', ')}`);
else if (args.length) for (const k of args) {
  const p = d.pecas[k]; if (!p) { const perto = Object.entries(d.pecas).filter(([t, q]) => t.includes(k) || q.nome.toLowerCase().includes(k.toLowerCase()) || q.grupo.toLowerCase().includes(k.toLowerCase())).map(([t]) => t); console.log(`Não existe a peça "${k}".${perto.length ? ` Parecidas: ${perto.join(', ')}` : ''}`); process.exitCode = 1; continue; }
  console.log(`\n${k}: ${p.nome} (${p.grupo}), ${jeito(p)}${p.apoiaObjetos ? ', apoia objetos' : ''}${p.giro ? `, gira só ${p.giro}` : ''}`); for (const [n, c] of Object.entries(p.ajustes)) console.log(`  ${n}: ${c.nome}; padrão ${valor(c.padrao)}; aceita ${aceita(c)}`);
} else { let g = ''; for (const [k, p] of Object.entries(d.pecas)) { if (p.grupo !== g) console.log(`\n${(g = p.grupo)}`); console.log(`  ${k}: ${p.nome}. Ajustes: ${Object.keys(p.ajustes).join(', ')}`); } }
