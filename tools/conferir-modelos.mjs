// Confere os modelos importados: leitura do glTF, recusa de arquivo inválido, texturas, repetição idêntica, giros e colisão.
// Só a prova das texturas abre um navegador, sem janela.
// Uso: node tools/conferir-modelos.mjs   (sai com código 1 se algo falhar)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import INDICE from '../src/moveis/modelos-indice.js';
import { CATALOGO } from '../src/catalogo.js';
import { montarCasa } from '../src/planta.js';
import { buildScene, caixas } from '../src/scene.js';
import { M } from '../src/materials.js';
import { lerModelo, assentar, cartas, gravarMalha, arquivosDoModelo, arquivosVelhos, converterTexturas } from './importar-modelo.mjs';
import { abrirNavegador } from './navegador.mjs';
import { abrirMalha } from '../src/modelos.js';
import './modelos.mjs';

const provas = [], prova = (nome, f) => provas.push([nome, f]);

// ---------- um cubo mínimo em GLB, montado aqui, serve de amostra. muda: altera o JSON antes de fechar o arquivo
function cubo(muda = () => {}, lado = 1) {
  const P = [], N = [], UV = [], I = []; for (const eixo of [0, 1, 2]) for (const s of [-1, 1]) { const b = P.length; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[eixo] = s * lado / 2; p[(eixo + 1) % 3] = (u - 0.5) * lado; p[(eixo + 2) % 3] = (v - 0.5) * lado; n[eixo] = s; P.push(p); N.push(n); UV.push([u, v]); } I.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => b + k)); }
  const partes = [new Float32Array(P.flat()), new Float32Array(N.flat()), new Float32Array(UV.flat()), new Uint16Array(I)].map((a) => Buffer.from(a.buffer)), bin = Buffer.concat(partes); let o = 0;
  const g = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'Cubo' }], materials: [{ name: 'Tinta' }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    buffers: [{ byteLength: bin.length }], bufferViews: partes.map((p) => { const v = { buffer: 0, byteOffset: o, byteLength: p.length }; o += p.length; return v; }), accessors: [['VEC3', 24, 5126], ['VEC3', 24, 5126], ['VEC2', 24, 5126], ['SCALAR', 36, 5123]].map(([type, count, componentType], bufferView) => ({ bufferView, type, count, componentType })) };
  muda(g); let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]); const u = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b; };
  return Buffer.concat([u(0x46546c67, 2, 28 + j.length + bin.length, j.length, 0x4e4f534a), j, u(bin.length, 0x004e4942), bin]);
}
const abrir = (b) => lerModelo(b, '/tmp').conjuntos, perto = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) <= e, `${a} deveria ser ${b}`);

prova('lê um GLB e corta as seis faces do cubo', () => { const c = abrir(cubo()), t = assentar(c), r = cartas(c[0]); t.forEach((v) => perto(v, 1)); assert.equal(r.cartas.length, 6); assert.equal(r.tris, 12); assert.equal(r.abertas, 0); assert.equal(Math.min(...c[0].P.map((p) => p[1])), 0); });
prova('aplica posição, giro e escala dos objetos, inclusive espelhados', () => {
  for (const scale of [[2, 1, 1], [-2, 1, 1]]) { const c = abrir(cubo((g) => { g.nodes = [{ children: [1], translation: [5, 3, 0] }, { mesh: 0, scale, rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2] }]; })), t = assentar(c); perto(t[0], 1); perto(t[2], 2);
    for (let i = 0; i < c[0].I.length; i += 3) { const [a, b, d] = [0, 1, 2].map((k) => c[0].P[c[0].I[i + k]]), n = c[0].N[c[0].I[i]], u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]); assert.ok((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] > 0, 'face virada para dentro'); } }
});
for (const [nome, muda, texto] of [
  ['sem normais', (g) => { delete g.meshes[0].primitives[0].attributes.NORMAL; }, /faltam as normais/], ['sem UV', (g) => { delete g.meshes[0].primitives[0].attributes.TEXCOORD_0; }, /falta a UV/], ['sem material', (g) => { delete g.meshes[0].primitives[0].material; }, /falta o material/],
  ['transparente', (g) => { g.materials[0].alphaMode = 'BLEND'; }, /transparente/], ['com compressão', (g) => { g.extensionsRequired = ['KHR_draco_mesh_compression']; }, /extensões/], ['com esqueleto', (g) => { g.skins = [{}]; }, /esqueleto/], ['com linhas', (g) => { g.meshes[0].primitives[0].mode = 1; }, /só triângulos/],
  ['incompleto', (g) => { g.accessors[0].count = 9999; }, /incompleto/], ['com textura fora da pasta', (g) => { g.images = [{ uri: '../../segredo.png' }]; g.textures = [{ source: 0 }]; g.materials[0].normalTexture = { index: 0 }; }, /fora da própria pasta/], ['com endereço externo', (g) => { g.images = [{ uri: 'https://exemplo.com/a.png' }]; g.textures = [{ source: 0 }]; g.materials[0].normalTexture = { index: 0 }; }, /endereço externo/], ['vazio', (g) => { g.nodes = [{}]; }, /nenhuma malha/],
]) prova(`recusa modelo ${nome}`, () => assert.throws(() => abrir(cubo(muda)), texto));
prova('recusa arquivo que não é modelo', () => assert.throws(() => abrir(Buffer.from('isto não é um modelo')), /não é um \.glb/));
prova('recusa modelo em milímetros', () => assert.throws(() => assentar(abrir(cubo(undefined, 900))), /em metros/));
prova('gravar e abrir a malha devolve as mesmas medidas, e repetir dá o mesmo arquivo', () => {
  const faz = () => { const c = abrir(cubo()), t = assentar(c); return gravarMalha([cartas(c[0]).cartas], t); }, a = faz(); assert.ok(a.equals(faz())); const m = abrirMalha(a); assert.equal(m.length, 6); for (const c of m) for (let i = 0; i < c.P.length; i++) assert.ok([0, 0.5, 1].some((v) => Math.abs(Math.abs(c.P[i]) - v) < 1e-4));
});

for (const f of ['tools/modelos.mjs', 'src/modelos.js', 'src/catalogo.js', 'src/moveis/importados.js', 'src/planta.js']) prova(`${f} abre sozinho, sem depender da ordem dos imports`, () => { execFileSync(process.execPath, [fileURLToPath(new URL(`../${f}`, import.meta.url))], { stdio: 'pipe' }); });

prova('dois materiais com a mesma palavra final ganham nomes diferentes', () => {
  const nomes = abrir(cubo((g) => { g.materials = [{ name: 'dark wood' }, { name: 'light wood' }]; g.meshes[0].primitives.push({ ...g.meshes[0].primitives[0], material: 1 }); })).map((c) => c.nome); assert.equal(nomes.length, 2); assert.notEqual(nomes[0], nomes[1]);
});
prova('importar de novo não apaga arquivos de outro modelo de nome parecido', () => {
  const m = (arquivo, ...nomes) => ({ arquivo, conjuntos: nomes.map((nome) => ({ nome })) }), indice = { sofa: m('sofa.0000000001.bin', 'couro', 'pano'), 'sofa-couro': m('sofa-couro.0000000002.bin', 'madeira') }, outro = arquivosDoModelo('sofa-couro', indice['sofa-couro']);
  assert.ok(outro.includes('sofa-couro-madeira-cor.webp')); const novo = m('sofa.0000000003.bin', 'couro'), velhos = arquivosVelhos('sofa', indice, arquivosDoModelo('sofa', novo));
  assert.deepEqual(velhos.filter((f) => outro.includes(f)), []); assert.deepEqual(velhos.sort(), ['sofa.0000000001.bin', ...arquivosDoModelo('sofa', m('x', 'pano')).slice(1)].sort());
  assert.throws(() => arquivosVelhos('sofa', indice, ['sofa-couro-madeira-cor.webp']), /já é do modelo "sofa-couro"/);
});
prova('partes espelhadas na mesma área da UV contam na cor média', async () => {
  const nav = await abrirNavegador(fileURLToPath(new URL('..', import.meta.url)), 'modelo'); try {
    // metade esquerda vermelha, metade direita azul; o modelo só usa a esquerda
    const cor = await nav.js(`(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#f00';x.fillRect(0,0,32,64);x.fillStyle='#00f';x.fillRect(32,0,32,64);return c.toDataURL()})()`), ilha = [[0.1, 0.1], [0.4, 0.1], [0.4, 0.9], [0.1, 0.9]];
    const tinta = async (UV, I) => (await converterTexturas(nav, { I, UV, imagens: { cor }, cor: [1, 1, 1], metal: 0, aspera: 1, relevo: 1 })).tinta, uma = await tinta(ilha, [0, 1, 2, 0, 2, 3]), duas = await tinta([...ilha, ...ilha], [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
    assert.deepEqual(duas, uma); assert.ok(uma[0] > 0.9 && uma[2] < 0.01, `cor média errada: ${uma}`);
  } finally { await nav.fechar(); }
});

// ---------- as peças do catálogo
const casa = (tipo, giro, mais = {}) => montarCasa({ versao: 1, id: 'prova', nome: '', comodos: [{ id: 'sala', nome: '', x: [0, 10], z: [0, 10], altura: 3, itens: [{ id: 'p', tipo, em: [5, 5], giro, ...mais }] }] });
for (const [tipo, def] of Object.entries(CATALOGO).filter(([, d]) => d.modelo)) {
  const m = INDICE[def.modelo];
  prova(`${tipo}: arquivos no lugar`, () => { for (const f of [m.arquivo, ...m.conjuntos.flatMap((c) => ['cor', 'rel'].flatMap((p) => ['', '-512', '-256'].map((l) => `${def.modelo}-${c.nome}-${p}${l}.webp`)))]) assert.ok(existsSync(new URL(`../assets/modelos/${f}`, import.meta.url)), `falta ${f}`); });
  for (const giro of [0, 90, 180, 270]) prova(`${tipo}: giro ${giro} mantém apoio, área ocupada e frente`, () => {
    const c = casa(tipo, giro), [lo, hi] = caixas(c).get('p'), de = giro % 180 ? [m.fundo, m.largura] : [m.largura, m.fundo]; perto(hi[0] - lo[0], de[0], 2e-3); perto(hi[2] - lo[2], de[1], 2e-3); perto(lo[1], 0); perto(hi[1], m.altura, 2e-3);
    const chao = c.colliders.at(-1); [lo[0], lo[2], hi[0], hi[2]].forEach((v, i) => perto(chao[i], v, 0.03));
    const alto = c.malha.patches.filter((p) => p.part >= 0).flatMap((p) => Array.from({ length: p.P.length / 3 }, (_, i) => [p.P[i * 3] - 5, p.P[i * 3 + 1], p.P[i * 3 + 2] - 5])).filter((p) => p[1] > m.altura * 0.9), media = [0, 2].map((k) => alto.reduce((s, p) => s + p[k], 0) / alto.length), frente = [[0, 1], [1, 0], [0, -1], [-1, 0]][giro / 90];
    if (def.encosto !== false) assert.ok(media[0] * frente[0] + media[1] * frente[1] < -0.1, 'o encosto não está atrás');
  });
  prova(`${tipo}: duas construções são idênticas`, () => { const [a, b] = [buildScene(casa(tipo, 90)), buildScene(casa(tipo, 90))]; assert.equal(a.hash, b.hash); assert.ok(Buffer.from(a.vertices).equals(Buffer.from(b.vertices))); assert.ok(Buffer.from(a.indices.buffer).equals(Buffer.from(b.indices.buffer))); });
  prova(`${tipo}: espelhar e aumentar mantém as faces para fora`, () => { for (const mais of [{ espelhado: true }, { escala: 1.2 }]) { const s = buildScene(casa(tipo, 0, mais)), f = new Float32Array(s.vertices), n = new Int16Array(s.vertices), p = (i) => f.subarray(i * 10, i * 10 + 3); let bom = 0, ruim = 0;
    for (const q of s.patches) if (q.mat === M.modelo) for (let t = q.i0; t < q.i0 + q.tri.length; t += 3) { const [a, b, c] = s.indices.subarray(t, t + 3), A = p(a), u = p(b).map((v, k) => v - A[k]), w = p(c).map((v, k) => v - A[k]), N = n.subarray(a * 20 + 14, a * 20 + 17); (u[1] * w[2] - u[2] * w[1]) * N[0] + (u[2] * w[0] - u[0] * w[2]) * N[1] + (u[0] * w[1] - u[1] * w[0]) * N[2] >= 0 ? bom++ : ruim++; } assert.ok(ruim < 0.01 * bom, `${ruim} faces viradas de ${bom + ruim}`); } });
}
prova('planta sem modelos não reserva texturas', () => assert.equal(casa('poltrona', 0).camadas.length, 0));

let ruins = 0; for (const [nome, f] of provas) { try { await f(); console.log(`ok     ${nome}`); } catch (e) { ruins++; console.log(`FALHOU ${nome}: ${e.message}`); } }
console.log(`\n${provas.length - ruins} de ${provas.length} passaram`); process.exit(ruins ? 1 : 0);
