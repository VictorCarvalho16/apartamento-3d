// Compara o GLB com a planta, incluindo pivôs, apoios e limites em metros.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { abrirPlanta } from './luz.mjs';
import { buildScene, caixas } from '../src/scene.js';

const perto = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < .00001, `${a} ≠ ${b}`));
const arquivos = process.argv.slice(2);
for (const caminho of arquivos.length ? arquivos : ['exportados/apartamento.glb', 'exportados/estudio.glb']) {
  const id = basename(caminho, '.glb'), b = readFileSync(caminho);
  assert.equal(b.toString('ascii', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(4), 2);
  assert.equal(b.readUInt32LE(8), b.length);
  const fim = 20 + b.readUInt32LE(12);
  assert.equal(b.toString('ascii', 16, 20), 'JSON');
  const d = JSON.parse(b.toString('utf8', 20, fim));
  assert.equal(b.readUInt32LE(fim), b.length - fim - 8);
  assert.equal(b.toString('ascii', fim + 4, fim + 8), 'BIN\0');
  for (const img of d.images) {
    const ini = fim + 8 + d.bufferViews[img.bufferView].byteOffset;
    assert.equal(b.toString('hex', ini, ini + 8), '89504e470d0a1a0a');
    const lado = ['floor', 'tileFloor', 'tileDeck', 'tileWall', 'subway'].includes(img.name) ? 2048 : 1024;
    assert.equal(b.readUInt32BE(ini + 16), lado);
    assert.equal(b.readUInt32BE(ini + 20), lado);
  }
  const casa = abrirPlanta(id), cena = buildScene(casa), limites = caixas(casa);
  const indice = new URL('../assets/luz/' + id + '/indice.json', import.meta.url);
  assert.equal(cena.hash, JSON.parse(readFileSync(indice)).cena);
  // Os móveis devem manter as tintas e os mapas mesmo quando a geometria
  // de um cômodo é dividida em várias primitivas.
  for (const mesh of d.meshes) for (const f of mesh.primitives) {
    const material = d.materials[f.material];
    if (material.alphaMode === 'BLEND') continue;
    const { POSITION, NORMAL, COLOR_0, TEXCOORD_0 } = f.attributes;
    for (const a of [NORMAL, COLOR_0, TEXCOORD_0]) assert.equal(d.accessors[a].count, d.accessors[POSITION].count);
    const textura = d.textures[material.pbrMetallicRoughness.baseColorTexture.index];
    assert.ok(d.images[textura.source]);
  }
  const pais = new Map();
  for (const [i, n] of d.nodes.entries()) for (const filho of n.children ?? []) {
    assert.ok(!pais.has(filho));
    pais.set(filho, i);
  }
  const pos = i => {
    if (!pais.has(i)) return [0, 0, 0];
    const anterior = pos(pais.get(i));
    return anterior.map((x, e) => x + (d.nodes[i].translation?.[e] ?? 0));
  };
  for (const q of casa.zones) for (const c of q.itens) {
    const i = d.nodes.findIndex(n => n.name === c.item.id && n.extras?.tipo === c.item.tipo);
    assert.ok(i >= 0, c.item.id);
    assert.equal(d.nodes[pais.get(i)].name, c.item.base ?? q.id);
    const p = pos(i);
    perto(p, c.pos);
    const caixa = limites.get(c.item.id);
    if (!caixa) continue;
    const faces = d.meshes[d.nodes[i].mesh].primitives;
    const acessos = faces.map(f => d.accessors[f.attributes.POSITION]);
    for (const [j, lado] of ['min', 'max'].entries())
      perto(p.map((x, e) => x + Math[lado](...acessos.map(a => a[lado][e]))), caixa[j]);
  }
  const tris = d.meshes.flatMap(m => m.primitives).reduce((n, f) => n + d.accessors[f.indices].count / 3, 0);
  assert.equal(tris, cena.numTris + 2 * casa.glass.length);
  const luzes = d.extensions.KHR_lights_punctual.lights;
  const fontes = casa.lights.filter(l => !casa.circuitos.find(k => k.grupo === l.g).tv);
  assert.equal(luzes.length, fontes.length + 1);
  fontes.forEach((l, i) => {
    const no = d.nodes.findIndex(n => n.extensions?.KHR_lights_punctual?.light === i);
    assert.ok(no >= 0 && luzes[i].intensity > 0);
    perto(pos(no), l.p);
    const eixo = l.eixo ?? l.d;
    if (eixo) {
      // Aplica a rotação exportada ao eixo local -Z usado pelo glTF.
      const [x, y, z, w] = d.nodes[no].rotation;
      perto([-2 * (x * z + y * w), 2 * (x * w - y * z), 2 * (x * x + y * y) - 1],
        eixo.map(v => v / Math.hypot(...eixo)));
    }
  });
  assert.ok(d.images.some(m => m.name === 'floor'));
  assert.ok(d.images.some(m => m.name === 'tileWall' || m.name === 'subway'));
  console.log(id, casa.partes.length, 'peças,', tris, 'triângulos,', luzes.length, 'luzes,', d.images.length, 'imagens.');
}
