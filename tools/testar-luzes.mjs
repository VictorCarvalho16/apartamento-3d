// Confere a fotometria: arquivos IES iguais aos perfis, facho e campo nos ângulos certos, fluxo preservado, direção da luminária e cenas.
// Uso: node tools/testar-luzes.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PERFIS, corDe, intensidade, lerIES, naTabela, tabela } from '../src/fotometria.js';
import { abrirPlanta } from './luz.mjs';
import { buildScene } from '../src/scene.js';
import { area, decodeLayer, unpackCodes, zoneRects } from '../src/luz.js';

const pasta = new URL('./ies/', import.meta.url), RAD = Math.PI / 180; assert.deepEqual(readdirSync(pasta).sort(), Object.keys(PERFIS).map((k) => `${k}.ies`).sort());
for (const [id, p] of Object.entries(PERFIS)) {
  const ies = lerIES(readFileSync(new URL(`${id}.ies`, pasta), 'utf8')), t = tabela(ies), em = (g) => naTabela(t, Math.cos(g * RAD)) / naTabela(t, 1); let fluxo = 0; for (let k = 0; k < 2e4; k++) fluxo += naTabela(t, (k + 0.5) / 2e4) * 2 * Math.PI / 2e4;
  // A normalização esconderia uma mudança no multiplicador ou nas candelas do arquivo original.
  let lumens = 0;
  for (let i = 1; i < ies.graus.length; i++) {
    const faixa = Math.cos(ies.graus[i - 1] * RAD) - Math.cos(ies.graus[i] * RAD);
    lumens += Math.PI * faixa * (ies.candelas[i - 1] + ies.candelas[i]);
  }
  assert(Math.abs(lumens / 600 - 1) < .005, `${id}: fluxo original ${lumens} lm`);
  for (const [i, g] of ies.graus.entries()) assert(Math.abs(ies.candelas[i] / ies.candelas[0] - intensidade(p, g)) < 1e-4, `${id}: ${g} graus`);
  assert(Math.abs(em(p.facho / 2) - 0.5) < 0.01, `${id}: facho ${em(p.facho / 2)}`); assert(Math.abs(em(p.campo / 2) - 0.1) < 0.01, `${id}: campo ${em(p.campo / 2)}`); assert(Math.abs(fluxo / Math.PI - 1) < 0.005, `${id}: fluxo ${fluxo / Math.PI}`); assert.equal(naTabela(t, -0.1), 0);
  console.log(`${id}: facho e campo no lugar, ${lumens.toFixed(1)} lm, fluxo normalizado ${(fluxo / Math.PI * 100).toFixed(2)}%, centro ${naTabela(t, 1).toFixed(1)}× o de uma luz difusa`);
}
for (const ruim of ['', 'IESNA:LM-63-2002\nTILT=INCLUDE\n1', 'IESNA:LM-63-2002\nTILT=NONE\n1 -1 1 3 1 1 2 0 0 0 1 1 7 0 45 90 0 1 2']) assert.throws(() => lerIES(ruim));
for (let k = 2200; k < 6500; k += 100) { const a = corDe(k), b = corDe(k + 100); assert(a.every((v) => v >= 0 && v <= 1) && a[2] / a[0] < b[2] / b[0], `${k} K`); }

const casa = abrirPlanta('apartamento'), por = (id) => casa.circuitos.find((k) => k.id === id);
for (const L of casa.lights) if (L.perfil) { assert(PERFIS[L.perfil]); assert(Math.abs(Math.hypot(...L.eixo) - 1) < 1e-9 && L.eixo[1] < -0.7, 'o facho aponta para baixo'); }
const daSala = casa.lights.filter((l) => l.g === por('sala').grupo); assert.equal(daSala.length, 5); for (const L of daSala) assert(L.p[2] < 4.5 ? L.eixo[2] < -0.3 : L.eixo[2] > 0.3, 'o spot da sala aponta para a parede mais próxima');
for (const k of casa.circuitos.filter((k) => !k.tv)) { assert(casa.lights.some((l) => l.g === k.grupo), `${k.id} não ilumina`); for (const z of k.comodos) assert(casa.zones[z].lights.includes(k.grupo), `${k.id} fora das camadas de ${casa.zones[z].id}`); }
assert(casa.cenas.length >= 3); assert.equal(new Set(casa.cenas.map((c) => c.acesas.slice().sort().join())).size, casa.cenas.length, 'cenas repetidas');
console.log(`${casa.circuitos.length} circuitos e ${casa.cenas.length} cenas conferidos`);

const iesDeTeste = (n, valores) => lerIES(`IESNA:LM-63-2002\nTILT=NONE\n1 -1 1 ${n} 1 1 2 0 0 0 1 1 7 ${valores}`);
assert.throws(() => iesDeTeste(1, '0 0 1'), /incompleta/);
assert.throws(() => iesDeTeste(2, '0 90 0 1 -1'), /Intensidade/);
assert.throws(() => iesDeTeste(2, '0 0 0 1 1'), /Ângulos/);
assert.throws(() => tabela(iesDeTeste(2, '0 90 0 0 0')), /sem fluxo/);

// Verifica a direção completa de cada embutido. Só o sinal de z não detecta um giro invertido na diagonal.
const itens = casa.planta.comodos.flatMap(q => q.itens);
for (const item of itens.filter(i => i.tipo === 'embutido')) {
  const fonte = casa.lights.find(l => l.g === por(item.circuito).grupo && l.p[0] === item.em[0] && l.p[2] === item.em[1]);
  const mira = (item.ajustes.mira ?? 0) * RAD, giro = (item.giro ?? 0) * RAD;
  const eixo = [Math.sin(giro) * Math.sin(mira), -Math.cos(mira), Math.cos(giro) * Math.sin(mira)];
  assert.equal(fonte?.perfil, item.ajustes.perfil, item.id);
  assert(fonte.eixo.every((c, i) => Math.abs(c - eixo[i]) < 1e-9), item.id);
}
for (const k of casa.circuitos) {
  assert.equal(casa.lights.filter(l => l.g === k.grupo).length, itens.filter(i => i.circuito === k.id).length, k.id);
  if (k.tv) continue;
  const tarefa = ['cozinha', 'bancada', 'banheiro', 'mesa'].includes(k.id);
  assert(tarefa ? k.kelvin >= 3500 && k.kelvin <= 4000 : k.kelvin >= 2700 && k.kelvin <= 3000, k.id);
  assert.deepEqual(k.brilho.cor, corDe(k.kelvin));
  assert.deepEqual(k.cor, k.brilho.cor);
}
console.log(`${casa.lights.length} fontes, circuitos e temperaturas das luminárias conferidos`);

// Decodifica a mesma camada da qualidade Média que chega ao navegador, incluindo os rebatimentos.
const arquivos = new URL('../assets/luz/apartamento/', import.meta.url);
const nivel = JSON.parse(readFileSync(new URL('indice.json', arquivos))).niveis.media;
const cena = buildScene(casa, { width: nivel.largura, codes: unpackCodes(nivel.medidas) });
assert.equal(cena.hash, nivel.hash);
const z = casa.zones.findIndex(q => q.id === 'sala');
const retangulos = zoneRects(cena, z), tamanho = area(retangulos) * 4;
const bytes = gunzipSync(readFileSync(new URL(nivel.comodos[z].arquivo, arquivos)));
const inicio = cena.bands[z - 1] ?? 0;
function camada(id) {
  const i = casa.zones[z].slots.indexOf(por(id).grupo);
  assert(i >= 0);
  return decodeLayer(bytes.subarray(i * tamanho, (i + 1) * tamanho), retangulos, nivel.largura, cena.bands[z] - inicio);
}
const fita = camada('bancada');
function verdeNoCentro(p) {
  const k = (p.y - inicio + (p.h >> 1)) * nivel.largura + p.x + (p.w >> 1);
  const v = fita[k];
  return ((v >>> 9) & 511) * 2 ** ((v >>> 27) - 24);
}
// Tampo a 90 cm, fundo do gabinete a 10 cm e teto da cozinha. A luz rebatida não precisa ser zero.
const cozinha = cena.patches.filter(p => p.zone === z && p.P[0] < -4.8 && p.w * p.h > 120);
function amostras(y, normal) {
  const valores = cozinha.filter(p => Math.abs(p.P[1] - y) < .005 && p.N[1] === normal).map(verdeNoCentro);
  assert(valores.length, `sem amostra de luz em y=${y}`);
  return valores;
}
const tampo = Math.min(...amostras(.90, 1));
const sombra = Math.max(...amostras(.10, -1), ...amostras(casa.zones[z].hi[1], -1));
assert(tampo > 0 && sombra < tampo / 10, 'a luz da fita deve se concentrar no tampo');
console.log(`Fita no tampo: ${tampo.toFixed(5)}, sob o armário ou no teto: até ${sombra.toFixed(5)}`);
