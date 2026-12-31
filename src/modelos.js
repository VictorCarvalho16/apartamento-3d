// Modelos 3D de fora (GLB ou glTF), convertidos por tools/importar-modelo.mjs. Cada um fica em assets/modelos/ e só é baixado pela planta que o usa.
// O índice (moveis/modelos-indice.js) vem com o site: tem as medidas e as cores, o bastante para o catálogo e para a colisão sem baixar a malha.
import INDICE from './moveis/modelos-indice.js';
import { CATALOGO } from './catalogo.js';

const prontos = new Map(); // nome -> cartas da malha
let lerAgora = null; // fora do navegador a malha sai do disco quando alguém pede (ver tools/modelos.mjs)
export const lerModelosCom = (f) => { lerAgora = f; };
export const caminhoDoModelo = (nome) => `assets/modelos/${INDICE[nome].arquivo}`;

// ---------- formato do arquivo (gzip): tamanho do cabeçalho, cabeçalho em JSON e, depois, só números de 16 bits
// cada carta: pontos, normais, UV da textura, lugar no retângulo de luz (0 a 1) e triângulos
export function abrirMalha(bytes) {
  const b = new Uint8Array(bytes).slice().buffer, n = new DataView(b).getUint32(0, true), { caixa, uv, cartas } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  let o = 4 + n; const pega = (T, k) => { const a = new T(b, o, k); o += k * 2; return a; }, volta = (a, lo, hi) => Float32Array.from(a, (v, i) => { const c = i % lo.length; return lo[c] + (hi[c] - lo[c]) * v / 65535; });
  return cartas.map(([conjunto, np, ni, lu, lv]) => ({ conjunto, lu, lv, P: volta(pega(Uint16Array, np * 3), ...caixa), N: Float32Array.from(pega(Int16Array, np * 3), (v) => v / 32767), UV: volta(pega(Uint16Array, np * 2), ...uv[conjunto]), ST: volta(pega(Uint16Array, np * 2), [0, 0], [1, 1]), I: pega(Uint16Array, ni) }));
}

const usados = (planta) => [...new Set((planta.comodos ?? []).flatMap((c) => c.itens ?? []).map((i) => CATALOGO[i.tipo]?.modelo).filter(Boolean))];
// no navegador: baixa as malhas de uma planta antes de montar a casa
export const carregarModelos = (planta, raiz = '') => Promise.all(usados(planta).filter((n) => !prontos.has(n)).map(async (nome) => {
  const r = await fetch(`${raiz}${caminhoDoModelo(nome)}`); if (!r.ok) throw new Error(`Não consegui baixar o modelo "${nome}" (${r.status}). Recarregue a página.`);
  prontos.set(nome, abrirMalha(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
}));

// Conjuntos de textura que a planta usa, na ordem em que aparecem: a posição de cada um é a camada dele na placa de vídeo
export const camadasDe = (planta) => usados(planta).flatMap((nome) => INDICE[nome].conjuntos.map((c, i) => ({ ...c, modelo: nome, conjunto: i, chave: `${nome}-${c.nome}` })));

export const medidasDoModelo = (nome) => INDICE[nome];
// põe a malha na cena. tintas: a cor média de cada conjunto; sem ela, vale a do modelo
export function porModelo(b, nome, material, tintas = {}) {
  if (!prontos.has(nome) && lerAgora) prontos.set(nome, abrirMalha(lerAgora(caminhoDoModelo(nome))));
  const cartas = prontos.get(nome), m = INDICE[nome]; if (!cartas) throw new Error(`O modelo "${nome}" ainda não foi baixado`);
  const base = b.camadas.findIndex((c) => c.modelo === nome); if (base < 0) throw new Error(`A planta não reservou as texturas do modelo "${nome}"`);
  for (const c of cartas) b.mesh(c, material, tintas[m.conjuntos[c.conjunto].nome] ?? m.conjuntos[c.conjunto].tinta, base + c.conjunto, m.marca);
}
