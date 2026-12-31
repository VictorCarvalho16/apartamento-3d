// Uso: node tools/testar-ferragens.mjs [diretório da revisão anterior]
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { Builder } from '../src/geometry.js';
import { M, MATS } from '../src/materials.js';
import { arejador, baseTorneira, fitaBorda } from '../src/ferragens.js';
import { resolver } from '../src/moveis/campos.js';
import sala from '../src/moveis/sala.js';
import banheiro from '../src/moveis/banheiro.js';
import cozinha from '../src/moveis/cozinha.js';
import { abrirPlanta } from './luz.mjs';

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
function faixa(malha, eixo) {
  const valores = malha.flatMap(p => [...p.P].filter((_, i) => i % 3 === eixo));
  return [Math.min(...valores), Math.max(...valores)];
}
function detalhes(def, ajustes) {
  const b = new Builder(65), p = resolver(def.campos, ajustes);
  def.monta(b, p);
  const itens = b.patches.flatMap(q => q.detalhes ?? []);
  assert.ok(itens.length, def.nome);
  for (const q of itens) {
    assert.ok(MATS[q.mat] && q.tint.every(Number.isFinite), def.nome);
    for (const dados of [q.P, q.N, q.UV]) assert.ok(dados.every(Number.isFinite), def.nome);
  }
  return { p, itens, faces: b.patches };
}

const base = new Builder(65), bica = new Builder(65);
baseTorneira(base, M.metal, [1, 1, 1]);
perto(faixa(base.patches, 1)[0], 0);
perto(faixa(base.patches, 0)[1], .029);
arejador(bica, [0, 0, 0], M.metal, [1, 1, 1]);
perto(faixa(bica.patches, 1)[0], -.003);
const tela = bica.patches.filter(q => q.mat === M.escovado);
assert.ok(faixa(tela, 1)[0] > -.003 && faixa(tela, 1)[1] < 0);

// A fita nos dois lados não pode fechar o vão nominal de 3 mm.
const fita = z => {
  const b = new Builder(65);
  fitaBorda(b, .02, 0, .55, z, z + .397, M.paint, [1, 1, 1]);
  return faixa(b.patches, 2);
};
perto(fita(.4)[0] - fita(0)[1], .0023);
for (const portas of ['lisas', 'ripadas']) {
  const { p, itens } = detalhes(sala['rack-suspenso'], { portas, largura: 1.2, vao: 1 });
  const pega = itens.filter(q => q.mat === M.escovado);
  perto(faixa(pega, 2)[1], p.profundidade + .016);
  perto(faixa(pega, 1)[1], p.piso + p.altura - .024);
  for (const q of itens) assert.ok([...q.P].every((n, i) => i % 3 || Math.abs(n) > .32));
}
for (const largura of [1, 2.35, 4]) {
  const def = banheiro['box-banheiro'], { p, itens } = detalhes(def, { largura });
  const fim = def.vidros(p)[0].a[1];
  for (const { P } of itens) for (let i = 0; i < P.length; i += 3) {
    assert.ok(Math.abs(P[i + 2]) <= .02 && P[i + 1] >= 0);
    if (P[i + 1] < p.altura - .004) assert.ok(P[i] <= fim + 1e-6, 'Passagem do box');
  }
}
// Uma junta de 58 mm por torneira, apoiada na pedra e fora do recorte da cuba.
function conferirJuntas({ p, itens }, quantidade, centro, limite) {
  const juntas = itens.filter(q => {
    if (q.mat !== M.borracha) return false;
    const [a, b] = faixa([q], 0);
    return Math.abs(b - a - .058) < 1e-6 && Math.abs(faixa([q], 1)[0] - p.altura) < 1e-6;
  });
  assert.equal(juntas.length, quantidade);
  for (const q of juntas) {
    const [a, b] = faixa([q], 0);
    perto((a + b) / 2, centro);
    perto(faixa([q], 1)[0], p.altura);
    assert.ok(a > .015 && b < limite);
  }
}
for (const [largura, cubas] of [[.5, 1], [1.2, 2]]) {
  const gabinete = detalhes(banheiro['gabinete-banheiro'], { largura, cubas, profundidade: .4 });
  conferirJuntas(gabinete, cubas, .055, .11);
}
conferirJuntas(detalhes(cozinha['bancada-cozinha'], { modulos: [{ tipo: 'pia', largura: .8 }] }), 1, .08, .13);
const { p, faces } = detalhes(cozinha['bancada-cozinha']);
const frente = faces.find(q => q.mat === p.pedra && q.nv === 5 && q.nu === 1);
perto(faixa([frente], 0)[0], p.profundidade);
perto(faixa([frente], 0)[1], p.profundidade + .002);
perto(faixa([frente], 1)[1], p.altura);
console.log('Ferragens, folgas, bancada e vão do box conferidos.');

if (process.argv[2]) {
  const anterior = await import(pathToFileURL(resolve(process.argv[2], 'tools/luz.mjs')));
  for (const id of ['apartamento', 'estudio', 'modelo']) {
    const a = anterior.abrirPlanta(id), b = abrirPlanta(id);
    for (const k of ['aberturas', 'portals', 'colliders', 'hotspots', 'glass'])
      assert.equal(JSON.stringify(a[k]), JSON.stringify(b[k]), id + ' — ' + k);
  }
  console.log('Aberturas, passagens, colisões, interruptores e vidros iguais à base.');
}
