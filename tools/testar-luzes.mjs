// Confere a fotometria: arquivos IES iguais aos perfis, facho e campo nos ângulos certos, fluxo preservado, direção da luminária e cenas.
// Uso: node tools/testar-luzes.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PERFIS, corDe, intensidade, lerIES, naTabela, tabela } from '../src/fotometria.js';
import { abrirPlanta } from './luz.mjs';

const pasta = new URL('./ies/', import.meta.url), RAD = Math.PI / 180; assert.deepEqual(readdirSync(pasta).sort(), Object.keys(PERFIS).map((k) => `${k}.ies`).sort());
for (const [id, p] of Object.entries(PERFIS)) {
  const ies = lerIES(readFileSync(new URL(`${id}.ies`, pasta), 'utf8')), t = tabela(ies), em = (g) => naTabela(t, Math.cos(g * RAD)) / naTabela(t, 1); let fluxo = 0; for (let k = 0; k < 2e4; k++) fluxo += naTabela(t, (k + 0.5) / 2e4) * 2 * Math.PI / 2e4;
  for (const [i, g] of ies.graus.entries()) assert(Math.abs(ies.candelas[i] / ies.candelas[0] - intensidade(p, g)) < 1e-4, `${id}: ${g} graus`);
  assert(Math.abs(em(p.facho / 2) - 0.5) < 0.01, `${id}: facho ${em(p.facho / 2)}`); assert(Math.abs(em(p.campo / 2) - 0.1) < 0.01, `${id}: campo ${em(p.campo / 2)}`); assert(Math.abs(fluxo / Math.PI - 1) < 0.005, `${id}: fluxo ${fluxo / Math.PI}`); assert.equal(naTabela(t, -0.1), 0);
  console.log(`${id}: facho e campo no lugar, fluxo ${(fluxo / Math.PI * 100).toFixed(2)}%, centro ${naTabela(t, 1).toFixed(1)}× o de uma luz difusa`);
}
for (const ruim of ['', 'IESNA:LM-63-2002\nTILT=INCLUDE\n1', 'IESNA:LM-63-2002\nTILT=NONE\n1 -1 1 3 1 1 2 0 0 0 1 1 7 0 45 90 0 1 2']) assert.throws(() => lerIES(ruim));
for (let k = 2200; k < 6500; k += 100) { const a = corDe(k), b = corDe(k + 100); assert(a.every((v) => v >= 0 && v <= 1) && a[2] / a[0] < b[2] / b[0], `${k} K`); }

const casa = abrirPlanta('apartamento'), por = (id) => casa.circuitos.find((k) => k.id === id);
for (const L of casa.lights) if (L.perfil) { assert(PERFIS[L.perfil]); assert(Math.abs(Math.hypot(...L.eixo) - 1) < 1e-9 && L.eixo[1] < -0.7, 'o facho aponta para baixo'); }
const daSala = casa.lights.filter((l) => l.g === por('sala').grupo); assert.equal(daSala.length, 5); for (const L of daSala) assert(L.p[2] < 4.5 ? L.eixo[2] < -0.3 : L.eixo[2] > 0.3, 'o spot da sala aponta para a parede mais próxima');
for (const k of casa.circuitos.filter((k) => !k.tv)) { assert(casa.lights.some((l) => l.g === k.grupo), `${k.id} não ilumina`); for (const z of k.comodos) assert(casa.zones[z].lights.includes(k.grupo), `${k.id} fora das camadas de ${casa.zones[z].id}`); }
assert(casa.cenas.length >= 3); assert.equal(new Set(casa.cenas.map((c) => c.acesas.slice().sort().join())).size, casa.cenas.length, 'cenas repetidas');
console.log(`${casa.circuitos.length} circuitos e ${casa.cenas.length} cenas conferidos`);
