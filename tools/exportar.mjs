// Uso: npm run exportar -- apartamento estudio
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './modelos.mjs';
import { montarCasa } from '../src/planta.js';
import { buildScene } from '../src/scene.js';
import { MATS, SP } from '../src/materials.js';
import { GLB } from './glb.mjs';
import { chave, texturas } from './texturas-glb.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const diferenca = (a, b) => a.map((x, i) => x - b[i]);
const zero = [0, 0, 0];
const limitar = v => Math.min(1, Math.max(0, v));

// O glTF e a engine usam metros, sistema destro e Y para cima. As posições
// já incorporam giros e espelhamentos. Só retiramos a translação do pivô.
function geometria(glb, faces, cena, origem, material, mapa, escala) {
  const n = faces.reduce((s, q) => s + q.n, 0);
  const comprimento = q => q.tri?.length ?? q.nu * q.nv * 6;
  const indices = new Uint32Array(faces.reduce((s, q) => s + comprimento(q), 0));
  const pos = new Float32Array(3 * n), normais = new Float32Array(3 * n);
  const uv = new Float32Array(2 * n), cores = new Float32Array(3 * n);
  let v = 0, k = 0;
  for (const q of faces) {
    const piso = MATS[q.mat].special === SP.FLOOR;
    const tom = q.tint.map((x, i) => limitar(x) / mapa.teto[i]);
    for (let i = 0; i < q.n; i++) {
      const a = 3 * i, b = 3 * (v + i);
      const tam = Math.hypot(q.N[a], q.N[a + 1], q.N[a + 2]);
      for (let e = 0; e < 3; e++) {
        pos[b + e] = q.P[a + e] - origem[e];
        normais[b + e] = tam ? q.N[a + e] / tam : Number(e === 1);
        cores[b + e] = tom[e];
      }
      for (let e = 0; e < 2; e++) {
        const t = piso ? q.P[a + 2 * e] + 7 : q.UV[2 * i + e];
        uv[2 * (v + i) + e] = t / (mapa.tamanho?.[e] ?? escala);
      }
    }
    // Conserva a orientação que o construtor calculou, inclusive nos móveis espelhados.
    for (let i = 0; i < comprimento(q); i++) indices[k++] = cena.indices[q.i0 + i] - q.v0 + v;
    v += q.n;
  }
  return glb.primitiva(pos, normais, indices, material, uv, cores);
}

function moveis(glb, casa, cena, imagens, comodos, nos) {
  const { doc } = glb, materiais = new Map(), objetos = new Map();
  for (const [nome, mapa] of imagens.mapas) mapa.indice = glb.imagem(nome, mapa.png);
  for (const q of cena.patches) {
    const m = MATS[q.mat], modelo = m.special === SP.MODELO, nome = chave(q);
    const id = modelo ? nome : m.name;
    if (!materiais.has(id)) {
      const espelho = m.special === SP.MIRROR;
      const pbr = {
        metallicFactor: espelho ? 1 : modelo ? casa.camadas[q.group].metal : m.metal,
        roughnessFactor: espelho ? .05 : m.rough,
        baseColorTexture: { index: imagens.mapas.get(nome).indice },
      };
      const mat = { name: id, doubleSided: !!m.two, pbrMetallicRoughness: pbr };
      if (m.special === SP.EMIT) {
        mat.emissiveFactor = [.8, .8, .8];
        mat.emissiveTexture = pbr.baseColorTexture;
      }
      materiais.set(id, doc.materials.push(mat) - 1);
    }
    const no = q.part < 0 ? comodos[q.zone] : nos.get(casa.partes[q.part]);
    if (!objetos.has(no)) objetos.set(no, new Map());
    const grupos = objetos.get(no), indice = materiais.get(id);
    if (!grupos.has(indice)) grupos.set(indice, []);
    grupos.get(indice).push(q);
  }
  for (const [no, grupos] of objetos) {
    const node = doc.nodes[no], primitives = [];
    for (const [mat, faces] of grupos) {
      const q = faces[0], origem = casa.partes[q.part]?.pos ?? zero;
      primitives.push(geometria(glb, faces, cena, origem, mat, imagens.mapas.get(chave(q)), imagens.escalas[q.mat]));
    }
    node.mesh = doc.meshes.push({ name: node.name, primitives }) - 1;
  }
}

// As vidraças são desenhadas em uma passagem separada da malha opaca.
function vidros(glb, casa, origemDe) {
  if (!casa.glass.length) return;
  const material = glb.doc.materials.push({
    name: 'Vidro', alphaMode: 'BLEND', doubleSided: true,
    pbrMetallicRoughness: { baseColorFactor: [.68, .9, .85, .12], metallicFactor: 0, roughnessFactor: .08 },
  }) - 1;
  for (const [i, g] of casa.glass.entries()) {
    const { pai, origem } = origemDe(g, g.lo), pos = [], normais = [];
    for (const y of g.y) for (const a of g.a) {
      pos.push(...diferenca(g.n === 0 ? [g.c, y, a] : [a, y, g.c], origem));
      normais.push(...(g.n === 0 ? [-1, 0, 0] : [0, 0, 1]));
    }
    const name = 'Vidro ' + (i + 1);
    const prim = glb.primitiva(new Float32Array(pos), new Float32Array(normais), new Uint32Array([0, 1, 3, 0, 3, 2]), material);
    glb.no(name, pai, { mesh: glb.doc.meshes.push({ name, primitives: [prim] }) - 1 });
  }
}

// A luz glTF aponta para -Z. Quatérnio que alinha esse eixo ao feixe.
function orientar([x, y, z]) {
  const q = [y, -x, 0, Math.hypot(x, y, z) - z], n = Math.hypot(...q);
  return n < 1e-8 ? [0, 1, 0, 0] : q.map(v => v / n);
}

function iluminar(glb, casa, origemDe, raizCena) {
  const ext = 'KHR_lights_punctual', lights = [];
  for (const [i, l] of casa.lights.entries()) {
    const circuito = casa.circuitos.find(c => c.grupo === l.g);
    if (circuito.tv) continue;
    const { pai, origem } = origemDe(l, l.zones[0]);
    const name = circuito.id + ' ' + (i + 1), eixo = l.eixo ?? l.d;
    const fonte = { name, type: eixo ? 'spot' : 'point', color: circuito.cor.map(limitar),
      intensity: circuito.forca * l.k, extras: { tipo: l.type, circuito: circuito.id } };
    if (eixo) fonte.spot = { innerConeAngle: .48, outerConeAngle: 1.48 };
    const light = lights.push(fonte) - 1;
    glb.no(name, pai, { translation: diferenca(l.p, origem), rotation: eixo && orientar(eixo), extensions: { [ext]: { light } } });
  }
  if (casa.sois.length) {
    const light = lights.push({ name: 'Sol', type: 'directional', intensity: 1000, color: [1, .94, .83] }) - 1;
    glb.no('Sol', raizCena, { rotation: orientar(casa.sois[0].dir.map(x => -x)), extensions: { [ext]: { light } } });
  }
  if (lights.length) {
    glb.doc.extensionsUsed = [ext];
    glb.doc.extensions = { [ext]: { lights } };
  }
}

async function exportar(id, pasta) {
  if (!/^[\w-]+$/.test(id)) throw Error('Nome de planta inválido');
  const origens = new Map();
  const casa = montarCasa(JSON.parse(readFileSync(join(raiz, 'plantas', id + '.json'))), origens);
  const cena = buildScene(casa, { incluirDetalhes: true });
  const glb = new GLB(), nos = new Map(), raizCena = glb.no(id);
  const comodos = casa.zones.map(q => glb.no(q.id, raizCena));
  const porId = new Map(casa.partes.map(c => [c.item.id, c]));
  for (const q of casa.zones) for (const c of q.itens) {
    nos.set(c, glb.no(c.item.id, comodos[q.z], { translation: c.pos, extras: { tipo: c.item.tipo } }));
  }
  // Objetos apoiados acompanham o móvel ao editar a cena no destino.
  for (const q of casa.zones) for (const c of q.itens) if (c.item.base) {
    const base = porId.get(c.item.base), no = nos.get(c), sala = glb.doc.nodes[comodos[q.z]];
    sala.children = sala.children.filter(i => i !== no);
    if (!sala.children.length) delete sala.children;
    (glb.doc.nodes[nos.get(base)].children ??= []).push(no);
    glb.doc.nodes[no].translation = diferenca(c.pos, base.pos);
  }
  const origemDe = (obj, zona) => {
    const c = origens.get(obj);
    return c ? { pai: nos.get(c), origem: c.pos } : { pai: comodos[zona], origem: zero };
  };
  const imagens = await texturas(raiz, casa, cena.patches);
  moveis(glb, casa, cena, imagens, comodos, nos);
  vidros(glb, casa, origemDe);
  iluminar(glb, casa, origemDe, raizCena);
  const destino = join(pasta, id + '.glb');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(destino, glb.arquivo());
  console.log(destino, '—', nos.size, 'peças,', glb.doc.images.length, 'texturas');
}

const args = process.argv.slice(2);
let pasta = join(raiz, 'exportados');
if (args[0] === '--saida') {
  if (!args[1]) throw Error('Informe a pasta após --saida');
  pasta = resolve(args[1]);
  args.splice(0, 2);
}
for (const id of args.length ? args : ['apartamento']) await exportar(id, pasta);
