// Transforma um modelo .glb ou .gltf em uma peça que o motor entende. O formato aceito está em docs/moveis.md.
// Uso: node tools/importar-modelo.mjs <arquivo.glb|gltf> <nome> [--giro 0|90|180|270] [--escala n] [--partes nome,nome]
//   grava assets/modelos/<nome>.<código>.bin (a malha), <nome>-<conjunto>-cor.webp e -rel.webp (1024, 512 e 256) e atualiza src/moveis/modelos-indice.js
//   --giro: vira o modelo até a frente dele olhar para o sul (+z), que é a frente do glTF · --partes: nome de cada material, na ordem em que aparecem; é por ele que a peça troca a cor
// Depois, registre a peça em src/moveis/importados.js e anote a origem e a licença em docs/texturas.md.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { V } from '../src/geometry.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), PASTA = `${RAIZ}assets/modelos/`, INDICE = `${RAIZ}src/moveis/modelos-indice.js`;
const ABERTURA = Math.cos(50 * Math.PI / 180), MAX_TRIS = 40000, LADOS = [1024, 512, 256]; // ABERTURA: quanto uma face pode fugir da direção da carta
const nega = (t) => { throw new Error(t); };

// ---------- leitura, com erros que dizem o que consertar no Blender
export function lerModelo(bruto, pasta) {
  const glb = bruto.toString('latin1', 0, 4) === 'glTF', nJson = glb ? bruto.readUInt32LE(12) : 0;
  if (glb && bruto.readUInt32LE(4) !== 2) nega('Só aceito glTF 2.0');
  let g; try { g = JSON.parse(glb ? bruto.subarray(20, 20 + nJson) : bruto); } catch { nega('O arquivo não é um .glb nem um .gltf válido'); }
  if (!/^2\./.test(g.asset?.version ?? '')) nega('Só aceito glTF 2.0');
  if (g.extensionsRequired?.length) nega(`O modelo exige extensões que o motor não lê: ${g.extensionsRequired.join(', ')}. Exporte sem compressão`);
  if (g.skins?.length || g.animations?.length) nega('O modelo tem esqueleto ou animação. Aplique a pose e exporte só a malha');
  const fora = (uri) => { // o .gltf aponta para arquivos ao lado dele, nunca para fora da pasta nem para a rede
    if (uri.startsWith('data:')) return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'); if (/^[a-z][a-z0-9+.-]*:/i.test(uri)) nega(`O modelo aponta para um endereço externo: ${uri}`);
    const c = resolve(pasta, decodeURIComponent(uri)); if (!c.startsWith(resolve(pasta) + sep)) nega(`O modelo aponta para fora da própria pasta: ${uri}`); try { return readFileSync(c); } catch { return nega(`Falta o arquivo ${uri}`); } };
  const buffers = (g.buffers ?? []).map((b) => (b.uri ? fora(b.uri) : bruto.subarray(28 + nJson)));
  const trecho = (i) => { const v = g.bufferViews[i], o = v.byteOffset ?? 0; return buffers[v.buffer].subarray(o, o + v.byteLength); };
  const ler = (i, dim, que) => {
    const a = g.accessors[i]; if (a.sparse || a.bufferView === undefined) nega(`${que}: acessor esparso não é aceito`); if ({ SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type] !== dim) nega(`${que}: tipo ${a.type} inesperado`);
    const [tam, le, max] = { 5126: [4, 'readFloatLE', 1], 5121: [1, 'readUInt8', 255], 5123: [2, 'readUInt16LE', 65535], 5125: [4, 'readUInt32LE', 1] }[a.componentType] ?? nega(`${que}: formato numérico ${a.componentType} não é aceito`);
    const b = trecho(a.bufferView), passo = g.bufferViews[a.bufferView].byteStride ?? dim * tam, k = a.normalized ? 1 / max : 1, r = [];
    if ((a.byteOffset ?? 0) + (a.count - 1) * passo + dim * tam > b.length) nega(`${que}: o arquivo está incompleto`);
    for (let n = 0; n < a.count; n++) { const v = []; for (let c = 0; c < dim; c++) { const x = b[le]((a.byteOffset ?? 0) + n * passo + c * tam) * k; if (!Number.isFinite(x)) nega(`${que}: tem um número inválido`); v.push(x); } r.push(dim === 1 ? v[0] : v); } return r;
  };
  const imagem = (t, que) => { if (!t) return null; if (t.texCoord) nega(`${que}: só a primeira camada de UV é aceita`); if (t.extensions?.KHR_texture_transform) nega(`${que}: aplique a transformação da textura na UV`); const f = g.images[g.textures[t.index].source], mime = f.mimeType ?? (/\.png$/i.test(f.uri) ? 'image/png' : 'image/jpeg'); if (!/^image\/(png|jpeg)$/.test(mime)) nega(`${que}: use PNG ou JPEG`); return `data:${mime};base64,${(f.uri ? fora(f.uri) : trecho(f.bufferView)).toString('base64')}`; };

  // percorre a árvore: cada malha sai com as posições já no lugar final
  const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
  const doNo = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; };
  const conjuntos = new Map(), avisos = [];
  const visita = (i, pai) => {
    const n = g.nodes[i], m = mul(pai, doNo(n)), col = [0, 1, 2].map((c) => m.slice(c * 4, c * 4 + 3)), cof = [V.cross(col[1], col[2]), V.cross(col[2], col[0]), V.cross(col[0], col[1])], vira = V.dot(col[0], cof[0]) < 0; if (Math.abs(V.dot(col[0], cof[0])) < 1e-12) nega(`O objeto ${n.name ?? i} tem escala zero`);
    if (n.mesh !== undefined) for (const p of g.meshes[n.mesh].primitives) {
      const nome = n.name ?? g.meshes[n.mesh].name ?? `malha ${n.mesh}`; if ((p.mode ?? 4) !== 4) nega(`${nome}: só triângulos são aceitos`); if (p.targets?.length) nega(`${nome}: aplique as formas (shape keys) antes de exportar`);
      const A = p.attributes; if (A.POSITION === undefined || A.NORMAL === undefined) nega(`${nome}: faltam as normais`); if (A.TEXCOORD_0 === undefined) nega(`${nome}: falta a UV`); if (p.material === undefined) nega(`${nome}: falta o material`);
      const mat = g.materials[p.material]; if ((mat.alphaMode ?? 'OPAQUE') !== 'OPAQUE') nega(`${nome}: o material ${mat.name ?? p.material} é transparente, e só opacos são aceitos`);
      if (!conjuntos.has(p.material)) conjuntos.set(p.material, { mat, P: [], N: [], UV: [], I: [] }); const c = conjuntos.get(p.material), base = c.P.length;
      const P = ler(A.POSITION, 3, `${nome}, posições`), N = ler(A.NORMAL, 3, `${nome}, normais`), UV = ler(A.TEXCOORD_0, 2, `${nome}, UV`), I = p.indices === undefined ? P.map((_, k) => k) : ler(p.indices, 1, `${nome}, triângulos`);
      if (N.length !== P.length || UV.length !== P.length || I.length % 3 || I.some((k) => k >= P.length)) nega(`${nome}: a malha está inconsistente`);
      for (const v of P) c.P.push([0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]));
      for (const v of N) c.N.push(V.mul(V.norm([0, 1, 2].map((k) => cof[0][k] * v[0] + cof[1][k] * v[1] + cof[2][k] * v[2])), vira ? -1 : 1)); c.UV.push(...UV); // cofatora: serve também para escala desigual
      for (let t = 0; t < I.length; t += 3) c.I.push(base + I[t], base + I[t + (vira ? 2 : 1)], base + I[t + (vira ? 1 : 2)]);
    }
    for (const f of n.children ?? []) visita(f, m);
  };
  const cena = g.scenes?.[g.scene ?? 0]; if (!cena?.nodes?.length) nega('O modelo está vazio'); for (const i of cena.nodes) visita(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  if (!conjuntos.size) nega('O modelo não tem nenhuma malha');
  const limpo = (t, i) => { const s = (t ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return s.split('-').at(-1) && Number.isNaN(Number(s.split('-').at(-1))) ? s.split('-').at(-1) : `parte${i + 1}`; };
  const lista = [...conjuntos.values()].map(({ mat, ...c }, i) => {
    const q = mat.pbrMetallicRoughness ?? {}, que = mat.name ?? `material ${i + 1}`; if (mat.emissiveTexture || mat.emissiveFactor?.some((v) => v > 0)) avisos.push(`${que}: o brilho próprio é ignorado`); if (Object.keys(mat.extensions ?? {}).length) avisos.push(`${que}: ignorei ${Object.keys(mat.extensions).join(', ')}`);
    return { ...c, nome: limpo(mat.name, i), cor: (q.baseColorFactor ?? [1, 1, 1]).slice(0, 3), metal: q.metallicFactor ?? 1, aspera: q.roughnessFactor ?? 1, relevo: mat.normalTexture?.scale ?? 1, imagens: { cor: imagem(q.baseColorTexture, que), aspereza: imagem(q.metallicRoughnessTexture, que), normal: imagem(mat.normalTexture, que) } };
  });
  if (new Set(lista.map((c) => c.nome)).size < lista.length) for (const [i, c] of lista.entries()) c.nome = `${c.nome}${i + 1}`;
  return { conjuntos: lista, avisos };
}

// ---------- assenta: centro em x e z, base em y = 0, frente para +z
export function assentar(conjuntos, giro = 0, escala = 1) {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][giro / 90] ?? nega('--giro aceita 0, 90, 180 ou 270'); if (!(escala > 0)) nega('--escala precisa ser um número maior que zero');
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], roda = (v) => [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
  for (const q of conjuntos) { q.P = q.P.map((v) => V.mul(roda(v), escala)); q.N = q.N.map(roda); const usados = new Set(q.I); for (const i of usados) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q.P[i][k]); hi[k] = Math.max(hi[k], q.P[i][k]); } }
  const tam = [0, 1, 2].map((k) => hi[k] - lo[k]), maior = Math.max(...tam); if (maior < 0.03 || maior > 8) nega(`O modelo tem ${maior.toPrecision(3)} m no maior lado. O glTF é em metros: aplique a escala no Blender ou use --escala`);
  const d = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; for (const q of conjuntos) q.P = q.P.map((v) => V.sub(v, d));
  return tam;
}

// ---------- corta em cartas: faces vizinhas viradas para lados parecidos, achatadas no plano médio delas. Cada carta vira um retângulo no atlas de luz
export function cartas({ P, N, UV, I }) {
  const ids = new Map(), solda = P.map((v) => { const k = v.map((c) => c.toFixed(5)).join(); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); });
  const tris = []; for (let t = 0; t < I.length; t += 3) { const v = I.slice(t, t + 3), c = V.cross(V.sub(P[v[1]], P[v[0]]), V.sub(P[v[2]], P[v[0]])), area = V.len(c) / 2; if (area > 1e-10) tris.push({ v, area, n: V.norm(c), viz: [], i: tris.length }); }
  const arestas = new Map(); for (const t of tris) for (let k = 0; k < 3; k++) { const a = solda[t.v[k]], b = solda[t.v[(k + 1) % 3]], id = a < b ? `${a},${b}` : `${b},${a}`, q = arestas.get(id); if (q) { for (const o of q) { o.viz.push(t); t.viz.push(o); } q.push(t); } else arestas.set(id, [t]); }
  const feito = new Set(), saida = [];
  for (const semente of [...tris].sort((a, b) => b.area - a.area || a.i - b.i)) {
    if (feito.has(semente)) continue; const grupo = [semente]; let soma = V.mul(semente.n, semente.area); feito.add(semente);
    for (let i = 0; i < grupo.length; i++) for (const o of grupo[i].viz) if (!feito.has(o) && V.dot(o.n, semente.n) > ABERTURA) { feito.add(o); grupo.push(o); soma = V.add(soma, V.mul(o.n, o.area)); }
    const n = V.norm(soma), a = V.norm(V.cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = V.cross(n, a), usados = [...new Set(grupo.flatMap((t) => t.v))], plano = usados.map((i) => [V.dot(P[i], a), V.dot(P[i], b)]);
    let melhor; for (let g = 0; g < 90; g += 3) { // o ângulo que dá o menor retângulo
      const c = Math.cos(g * Math.PI / 180), s = Math.sin(g * Math.PI / 180), q = plano.map(([u, v]) => [c * u + s * v, c * v - s * u]), u = q.map((p) => p[0]), v = q.map((p) => p[1]), lo = [Math.min(...u), Math.min(...v)], l = [Math.max(...u) - lo[0], Math.max(...v) - lo[1]];
      if (!melhor || l[0] * l[1] < melhor.l[0] * melhor.l[1] - 1e-9) melhor = { q, lo, l };
    }
    const local = new Map(usados.map((i, k) => [i, k])), [lu, lv] = melhor.l.map((l) => Math.max(1e-4, l)); if (usados.length > 65535) nega('Uma parte do modelo tem pontos demais');
    saida.push({ P: usados.flatMap((i) => P[i]), N: usados.flatMap((i) => N[i]), UV: usados.flatMap((i) => UV[i]), ST: melhor.q.flatMap((p) => [(p[0] - melhor.lo[0]) / lu, (p[1] - melhor.lo[1]) / lv]), I: grupo.flatMap((t) => t.v.map((i) => local.get(i))), lu, lv });
  }
  return { cartas: saida, tris: tris.length, abertas: [...arestas.values()].filter((q) => q.length === 1).length };
}

export function gravarMalha(porConjunto, tam) {
  const caixa = [[-tam[0] / 2, 0, -tam[2] / 2], [tam[0] / 2, tam[1], tam[2] / 2]].map((v) => v.map((x) => +x.toFixed(6))), lista = [], corpo = [], uv = [];
  const u16 = (a, lo, hi) => Uint16Array.from(a, (v, i) => { const c = i % lo.length; return Math.round(65535 * Math.min(1, Math.max(0, (v - lo[c]) / Math.max(1e-9, hi[c] - lo[c])))); });
  for (const [k, cs] of porConjunto.entries()) {
    const f = [0, 1].map((c) => [Math.min, Math.max].map((m) => cs.reduce((r, q) => q.UV.reduce((s, v, i) => (i % 2 === c ? m(s, v) : s), r), m === Math.min ? Infinity : -Infinity))), lim = [[f[0][0], f[1][0]], [f[0][1], f[1][1]]]; uv.push(lim);
    for (const c of cs) { lista.push([k, c.P.length / 3, c.I.length, +c.lu.toFixed(4), +c.lv.toFixed(4)]); corpo.push(u16(c.P, ...caixa), Int16Array.from(c.N, (v) => Math.round(32767 * v)), u16(c.UV, ...lim), u16(c.ST, [0, 0], [1, 1]), Uint16Array.from(c.I)); }
  }
  let j = JSON.stringify({ caixa, uv, cartas: lista }); if (Buffer.byteLength(j) % 2) j += ' '; const n = Buffer.alloc(4); n.writeUInt32LE(Buffer.byteLength(j));
  return Buffer.concat([n, Buffer.from(j), ...corpo.map((a) => Buffer.from(a.buffer))]);
}

// Arquivos de um modelo do índice, um por um. Comparar pelo começo do nome apagaria os de outro: "sofa-couro-" também começa os de "sofa-couro"
export const arquivosDoModelo = (nome, { arquivo, conjuntos }) => [arquivo, ...conjuntos.flatMap((c) => ['cor', 'rel'].flatMap((p) => LADOS.map((l, i) => `${nome}-${c.nome}-${p}${i ? `-${l}` : ''}.webp`)))];
// O que apagar ao gravar de novo: o que era do modelo e deixou de ser. Recusa um nome de arquivo que já é de outro modelo
export function arquivosVelhos(nome, indice, novos) {
  for (const [outro, m] of Object.entries(indice)) if (outro !== nome) { const f = arquivosDoModelo(outro, m).find((x) => novos.includes(x)); if (f) nega(`O arquivo ${f} já é do modelo "${outro}". Escolha outro nome ou mude --partes`); }
  return indice[nome] ? arquivosDoModelo(nome, indice[nome]).filter((f) => !novos.includes(f)) : [];
}

// ---------- texturas, em um navegador sem janela. cor: relativa à tinta (0,5 linear = 1x). rel: relevo em x e y (v para baixo, como no motor) e aspereza em z
const naPagina = async ({ I, UV, imagens, cor, metal, aspera, relevo, LADOS }) => {
  const S = LADOS[0], lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  const ler = async (u) => { if (!u) return null; const b = await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; };
  const [d, a, n] = [await ler(imagens.cor), await ler(imagens.aspereza), await ler(imagens.normal)], m = new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true }), N = S * S;
  // todos os triângulos giram para o mesmo lado: uma parte espelhada em cima da outra, na UV, somaria zero e sumiria do preenchimento
  const horario = ([a, b, c]) => ((UV[b][0] - UV[a][0]) * (UV[c][1] - UV[a][1]) - (UV[b][1] - UV[a][1]) * (UV[c][0] - UV[a][0]) < 0 ? [a, c, b] : [a, b, c]);
  m.beginPath(); for (let i = 0; i < I.length; i += 3) for (const dx of [0, -1, 1]) for (const dy of [0, -1, 1]) horario(I.slice(i, i + 3)).forEach((k, j) => { const p = [(UV[k][0] - Math.floor(UV[I[i]][0]) + dx) * S, (UV[k][1] - Math.floor(UV[I[i]][1]) + dy) * S]; j ? m.lineTo(...p) : m.moveTo(...p); }); m.fill('nonzero');
  const uso = m.getImageData(0, 0, S, S).data, tinta = [0, 0, 0]; const claro = tinta.map(() => new Uint32Array(4096)); let t = 0, sm = 0, sm2 = 0; // a média conta só o pedaço da textura que o modelo usa
  for (let k = 0; k < N; k++) if (uso[k * 4 + 3] > 127) { t++; for (let c = 0; c < 3; c++) { const v = d ? lin(d[k * 4 + c]) : 1; tinta[c] += v; claro[c][Math.min(4095, v * 4096 | 0)]++; } const q = a ? a[k * 4 + 2] / 255 : 1; sm += q; sm2 += q * q; } if (!t) throw new Error('A UV do modelo está vazia');
  for (let c = 0; c < 3; c++) { let q = 0, i = 4095; for (; i > 0 && q + claro[c][i] < t * 0.004; i--) q += claro[c][i]; tinta[c] = Math.max(0.002, tinta[c] / t, (i + 1) / 8192); } // o motor vai até 2x a tinta: ela sobe quando a textura tem riscos muito claros
   const mm = sm / t, C = new ImageData(S, S), R = new ImageData(S, S); let corta = 0;
  for (let k = 0; k < N; k++) { for (let c = 0; c < 3; c++) { const v = d ? 0.5 * lin(d[k * 4 + c]) / tinta[c] : 0.5; if (v > 1 && uso[k * 4 + 3] > 127) corta++; C.data[k * 4 + c] = srgb(Math.min(1, v)); }
    const rx = n ? (n[k * 4] / 127.5 - 1) * relevo : 0, ry = n ? (1 - n[k * 4 + 1] / 127.5) * relevo : 0, f = (v) => Math.round(127.5 * (1 + Math.max(-1, Math.min(1, v)))); R.data[k * 4] = f(rx); R.data[k * 4 + 1] = f(ry); R.data[k * 4 + 2] = Math.round(Math.min(1, (a ? a[k * 4 + 1] / 255 : 1) * aspera) * 255); C.data[k * 4 + 3] = R.data[k * 4 + 3] = 255; }
  const base = (img) => { const c = new OffscreenCanvas(S, S); c.getContext('2d').putImageData(img, 0, 0); return c; }, texto = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, saida = {};
  for (const [nome, img] of [['cor', C], ['rel', R]]) { const c = base(img); for (const L of LADOS) { const o = new OffscreenCanvas(L, L), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, L, L); saida[`${nome}${L === S ? '' : `-${L}`}`] = await texto(await o.convertToBlob({ type: 'image/webp', quality: nome === 'cor' ? 0.86 : 0.9 })); } }
  return { saida, tinta: tinta.map((v, c) => +Math.min(1, v * cor[c]).toFixed(4)), metal: +(mm * metal).toFixed(3), misto: Math.sqrt(Math.max(0, sm2 / t - mm * mm)) * metal > 0.15, corta: corta / (3 * t) };
};

export const converterTexturas = (nav, c) => nav.js(`(${naPagina})(${JSON.stringify({ I: c.I, UV: c.UV, imagens: c.imagens, cor: c.cor, metal: c.metal, aspera: c.aspera, relevo: c.relevo, LADOS })})`);

async function main() {
  const livres = [], opt = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = process.argv[++i]; else livres.push(a); }
  const [arquivo, nome] = livres; if (!arquivo || !/^[a-z][a-z0-9-]*$/.test(nome ?? '') || Object.keys(opt).some((k) => !['giro', 'escala', 'partes'].includes(k))) nega('Uso: node tools/importar-modelo.mjs <arquivo.glb|gltf> <nome-em-minusculas> [--giro 0|90|180|270] [--escala n] [--partes nome,nome]');
  let bruto; try { bruto = readFileSync(arquivo); } catch { nega(`Não encontrei ${arquivo}`); }
  const { conjuntos, avisos } = lerModelo(bruto, dirname(resolve(arquivo))), tam = assentar(conjuntos, Number(opt.giro ?? 0), Number(opt.escala ?? 1)), feitas = conjuntos.map(cartas), tris = feitas.reduce((s, f) => s + f.tris, 0);
  if (opt.partes) { const l = opt.partes.split(','); if (l.length !== conjuntos.length || new Set(l).size < l.length || l.some((p) => !/^[a-z][a-z0-9]*$/.test(p))) nega(`--partes precisa de ${conjuntos.length} nomes diferentes, em minúsculas, na ordem: ${conjuntos.map((c) => c.nome).join(', ')}`); conjuntos.forEach((c, i) => { c.nome = l[i]; }); }
  if (tris > MAX_TRIS) nega(`O modelo tem ${tris} triângulos, e o limite é ${MAX_TRIS}. Reduza com o modificador Decimate`);
  for (const [i, f] of feitas.entries()) if (f.abertas) avisos.push(`${conjuntos[i].nome}: ${f.abertas} arestas abertas. O motor só mostra o lado da frente das faces; confira se não falta um verso`);
  const malha = gravarMalha(feitas.map((f) => f.cartas), tam), codigo = createHash('sha256').update(malha).digest('hex'), gz = gzipSync(malha, { level: 9 }), { abrirNavegador } = await import('./navegador.mjs'), nav = await abrirNavegador(RAIZ, 'modelo'), partes = [], texturas = [];
  try { for (const c of conjuntos) { const r = await converterTexturas(nav, c); if (r.misto) avisos.push(`${c.nome}: mistura metal e não metal. O motor usa um valor por material; separe em dois no Blender`); if (r.corta > 0.02) avisos.push(`${c.nome}: ${(100 * r.corta).toFixed(1)}% da textura é mais de duas vezes mais clara que a média e perde detalhe`); partes.push({ nome: c.nome, tinta: r.tinta, metal: r.metal }); for (const [k, v] of Object.entries(r.saida)) texturas.push([`${nome}-${c.nome}-${k}.webp`, Buffer.from(v, 'base64')]); } } finally { await nav.fechar(); }
  // só mexe no disco quando tudo deu certo
  const indiceAntigo = (await import(pathToFileURL(INDICE))).default; mkdirSync(PASTA, { recursive: true }); const bin = `${nome}.${codigo.slice(0, 10)}.bin`;
  for (const f of arquivosVelhos(nome, indiceAntigo, [bin, ...texturas.map(([t]) => t)])) rmSync(PASTA + f, { force: true });
  writeFileSync(PASTA + bin, gz); for (const [f, b] of texturas) writeFileSync(PASTA + f, b);
  const indice = { ...indiceAntigo, [nome]: { arquivo: bin, marca: parseInt(codigo.slice(0, 7), 16), largura: +tam[0].toFixed(4), fundo: +tam[2].toFixed(4), altura: +tam[1].toFixed(4), triangulos: tris, conjuntos: partes } };
  writeFileSync(INDICE, `// Gerado por tools/importar-modelo.mjs; não edite à mão. Origem e licença de cada modelo em docs/texturas.md.\nexport default {\n${Object.keys(indice).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(indice[k])},`).join('\n')}\n};\n`);
  const kb = (r) => Math.round(texturas.filter(([f]) => r.test(f)).reduce((s, [, b]) => s + b.length, 0) / 1024);
  console.log(`${nome}: ${indice[nome].largura} × ${indice[nome].fundo} × ${indice[nome].altura} m, ${tris} triângulos, ${feitas.reduce((s, f) => s + f.cartas.length, 0)} cartas\nmalha ${Math.round(gz.length / 1024)} KB; texturas ${kb(/-(cor|rel)\.webp$/)} KB em 1024, ${kb(/-512\.webp$/)} em 512, ${kb(/-256\.webp$/)} em 256`);
  for (const p of partes) console.log(`  ${p.nome}: tinta ${JSON.stringify(p.tinta)}, metal ${p.metal}`); for (const a of avisos) console.log(`aviso: ${a}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().then(() => process.exit(0), (e) => { console.error(`Não importei: ${e.message}`); process.exit(1); });
