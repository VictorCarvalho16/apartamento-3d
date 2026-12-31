// Verifica a montagem sem GPU, inclusive o espaço para a brisa no guarda-corpo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abrirPlanta } from './luz.mjs';
import { buildScene } from '../src/scene.js';
import { Builder } from '../src/geometry.js';
import { M } from '../src/materials.js';
import { leaf, plant } from '../src/parts.js';

for (const imovel of ['apartamento', 'lazer']) {
  const casa = abrirPlanta(imovel), cena = buildScene(casa);
  const indice = JSON.parse(readFileSync(new URL(`../assets/luz/${imovel}/indice.json`, import.meta.url)));
  assert.equal(cena.hash, indice.cena);
  const reaberta = buildScene(abrirPlanta(imovel));
  assert.ok(Buffer.from(cena.vertices).equals(Buffer.from(reaberta.vertices)), 'A mesma planta deve gerar os mesmos vértices');
  assert.ok(Buffer.from(cena.indices.buffer).equals(Buffer.from(reaberta.indices.buffer)));

  const folhas = cena.patches.filter(p => p.mat === M.leaf);
  assert.ok(folhas.length);
  for (const { P, N, UV, nu, zone, part } of folhas) {
    const id = casa.partes[part].item.id, q = casa.zones[zone];
    assert.ok(P.every(Number.isFinite) && N.every(Number.isFinite), id);
    for (let i = 0; i <= nu; i++) {
      assert.deepEqual(P.slice(3 * i, 3 * i + 3), P.slice(0, 3), id + ' deve ter uma só inserção');
      assert.equal(UV[i * 2 + 1], 0, 'A brisa não pode mover a base');
    }
    for (let i = 0; i < P.length; i += 3) {
      for (const e of [0, 2]) assert.ok(P[i + e] >= q.lo[e] && P[i + e] <= q.hi[e], id + ' saiu do cômodo');
      for (const g of casa.glass) {
        if (g.lo !== zone && g.hi !== zone) continue;
        const u = P[i + 2 - g.n], y = P[i + 1];
        if (u >= g.a[0] && u <= g.a[1] && y >= g.y[0] && y <= g.y[1])
          assert.ok(Math.abs(P[i + g.n] - g.c) >= .0249, id + ' encostou no vidro');
      }
    }
  }
  // Inspeciona a faixa de 6 mm em volta da boca, entre a terra e a borda.
  // Ramos pendentes podem passar abaixo da boca se estiverem fora do vaso.
  for (const [part, { item }] of casa.partes.entries()) {
    if (!['vaso-planta', 'planta-alta'].includes(item.tipo)) continue;
    const pecas = cena.patches.filter(p => p.part === part);
    const solo = pecas.findIndex(p => p.mat === M.soil);
    assert.ok(solo > 0);
    const terra = pecas[solo].P, x = terra.at(-3), z = terra.at(-1);
    const raio = Math.hypot(terra[0] - x, terra[2] - z);
    const topo = Math.max(...pecas.slice(0, solo).flatMap(p => [...p.P].filter((_, i) => i % 3 === 1)));
    for (const { P } of pecas.filter(p => p.mat === M.leaf)) {
      for (let i = 0; i < P.length; i += 3) {
        if (P[i + 1] > topo || P[i + 1] < terra[1] - .003) continue;
        assert.ok(Math.abs(Math.hypot(P[i] - x, P[i + 2] - z) - raio) > .006, item.id + ' encostou na borda');
      }
    }
  }
  console.log(imovel, folhas.length, 'folhas verificadas. Malha reproduzível e atlas compatível.');
}

const ramo = new Builder();
leaf(ramo, [.1, .5, 0], 1, .3, .25, .09, [.1, .25, .08]);
assert.equal(ramo.seed, 4, 'A folha deve manter a sequência aleatória da peça');
const silhueta = seed => {
  const b = new Builder();
  b.seed = seed;
  plant(b);
  return b.patches.filter(p => p.mat === M.leaf).map(p => p.P.at(-1));
};
assert.notDeepEqual(silhueta(2166), silhueta(2811));
