// Formato da luz pré-calculada: um arquivo por cômodo e por nível. Usado pelo empacotador (Node) e pelo navegador.
// Cada retângulo do atlas pode ter menos pontos onde a luz varia pouco: um código por eixo diz quanto ele encolheu.
export const SCALES = [1, 0.75, 0.5, 0.375, 0.25, 0.1875, 0.125, 0.0625];
export const shrink = (n, code) => (n <= 2 ? n : Math.max(2, Math.round((n - 1) * SCALES[code]) + 1));
// um caractere por retângulo: 3 bits para a largura e 3 para a altura
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const packCodes = (list) => list.map(([u, v]) => ABC[u * 8 + v]).join('');
export const unpackCodes = (s) => Array.from(s, (c) => { const k = ABC.indexOf(c); return [k >> 3, k & 7]; });

// Cada canal RGBA guarda a diferença para a linha anterior, módulo 256.
// A ordem inversa na escrita preserva a referência sem copiar o atlas.
export function deltaVertical(bytes, largura, codificar) {
  const passo = largura * 4;
  if (!Number.isSafeInteger(passo) || passo <= 0 || bytes.length % passo)
    throw Error('Dimensões inválidas do atlas direcional');
  const dados = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (codificar) {
    for (let i = dados.length - 1; i >= passo; i--) dados[i] -= dados[i - passo];
  } else {
    for (let i = passo; i < dados.length; i++) dados[i] += dados[i - passo];
  }
}

// Cada ponto é expoente + 3 bytes (RGB9_E5 com o último bit zerado). Guarda a diferença para uma previsão feita com os
// vizinhos da esquerda e de cima, dentro do mesmo retângulo, em 4 planos de bytes; o gzip faz o resto.
const med = (a, b, c) => (c >= (a > b ? a : b) ? (a < b ? a : b) : c <= (a < b ? a : b) ? (a > b ? a : b) : a + b - c);
const fit = (m, d) => { m = d > 0 ? m << d : m >> -d; return m > 255 ? 255 : m; }; // leva o valor vizinho para o expoente atual

// rects: [x, y, w, h, ...] dentro da faixa do cômodo; texels: Uint32 W x H. Os dois sentidos usam o mesmo laço.
function walk(planes, n, rects, W, tex, encoding) {
  let k = 0, pe = 0;
  for (let i = 0; i < rects.length; i += 4) {
    const x0 = rects[i], y0 = rects[i + 1], w = rects[i + 2], h = rects[i + 3];
    for (let y = 0; y < h; y++) for (let x = 0, o = (y0 + y) * W + x0; x < w; x++, o++, k++) {
      let v = 0, e, g, r, b; if (encoding) { v = tex[o]; e = v >>> 27; planes[k] = e - pe; } else e = (pe + planes[k]) & 31;
      pe = e;
      const A = x ? tex[o - 1] : y ? tex[o - W] : 0, B = y ? tex[o - W] : A, C = x && y ? tex[o - W - 1] : y ? B : A, da = (A >>> 27) - e, db = (B >>> 27) - e, dc = (C >>> 27) - e;
      const pg = med(fit((A >>> 10) & 255, da), fit((B >>> 10) & 255, db), fit((C >>> 10) & 255, dc));
      const pr = med(fit((A >>> 1) & 255, da), fit((B >>> 1) & 255, db), fit((C >>> 1) & 255, dc)), pb = med(fit((A >>> 19) & 255, da), fit((B >>> 19) & 255, db), fit((C >>> 19) & 255, dc));
      if (encoding) {
        g = ((v >>> 10) & 255) - pg; planes[n + k] = zig(g); planes[2 * n + k] = zig(((v >>> 1) & 255) - pr - g); planes[3 * n + k] = zig(((v >>> 19) & 255) - pb - g);
      } else {
        const dg = zag(planes[n + k]); g = (pg + dg) & 255; r = (pr + dg + zag(planes[2 * n + k])) & 255; b = (pb + dg + zag(planes[3 * n + k])) & 255; tex[o] = (e << 27) | (b << 19) | (g << 10) | (r << 1);
      }
    }
  }
}
const zig = (d) => { d = (d << 24) >> 24; return (d << 1) ^ (d >> 31); }, zag = (z) => (z >>> 1) ^ -(z & 1);
// retângulos de um cômodo, com y contado a partir do início da faixa dele no atlas
export function zoneRects(scene, zone) { const y0 = zone ? scene.bands[zone - 1] : 0, out = []; for (const p of scene.patches) if (p.zone === zone) out.push(p.x, p.y - y0, p.w, p.h); return Uint16Array.from(out); }
export const area = (rects) => { let n = 0; for (let i = 0; i < rects.length; i += 4) n += rects[i + 2] * rects[i + 3]; return n; };
export const encodeLayer = (tex, rects, W) => { const n = area(rects), out = new Uint8Array(n * 4); walk(out, n, rects, W, tex, true); return out; };
export const decodeLayer = (bytes, rects, W, H) => { const tex = new Uint32Array(W * H); walk(bytes, bytes.length / 4, rects, W, tex, false); return tex; };
