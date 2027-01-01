// node tools/medir-taa.mjs: oscilação e contraste dos quadros de comparar-taa.mjs. Não precisa de navegador nem de bibliotecas.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const { abs, cos, floor, max, round, sin, sqrt, tan } = Math;
const PASTA = fileURLToPath(new URL('../fotos/taa/', import.meta.url));
const L = 1280, A = 720, FOCAL = A / 2 / tan(1.15 / 2);

// Tons de cinza de um PNG de 8 bits por canal, sem entrelaçamento, como os que o Chrome grava.
function cinza(arquivo) {
  const b = readFileSync(arquivo), partes = []; let canais;
  for (let o = 8; o < b.length;) {
    const n = b.readUInt32BE(o), tipo = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n);
    if (tipo === 'IHDR') {
      canais = { 2: 3, 6: 4 }[d[9]];
      if (d.readUInt32BE(0) !== L || d.readUInt32BE(4) !== A) throw Error(`${arquivo}: esperava ${L} × ${A}`);
      if (!canais || d[8] !== 8 || d[12]) throw Error(`${arquivo}: formato de PNG não previsto`);
    }
    if (tipo === 'IDAT') partes.push(d);
    o += n + 12;
  }
  const bruto = inflateSync(Buffer.concat(partes)), linha = L * canais, p = new Uint8Array(linha * A);
  for (let y = 0, o = 0; y < A; y++) {
    const filtro = bruto[o++];
    for (let x = 0; x < linha; x++, o++) {
      const i = y * linha + x, a = x >= canais ? p[i - canais] : 0, c = y ? p[i - linha] : 0, e = y && x >= canais ? p[i - linha - canais] : 0;
      let previsto = 0;
      if (filtro === 1) previsto = a;
      else if (filtro === 2) previsto = c;
      else if (filtro === 3) previsto = (a + c) >> 1;
      else if (filtro === 4) { const t = a + c - e, pa = abs(t - a), pc = abs(t - c), pe = abs(t - e); previsto = pa <= pc && pa <= pe ? a : pc <= pe ? c : e; }
      p[i] = bruto[o] + previsto;
    }
  }
  return Float64Array.from({ length: L * A }, (_, i) => round(p[i * canais] * .299 + p[i * canais + 1] * .587 + p[i * canais + 2] * .114));
}

const base = (a, b) => [[cos(a), 0, sin(a)], [-sin(a) * sin(b), cos(b), cos(a) * sin(b)], [-sin(a) * cos(b), -sin(b), cos(a) * cos(b)]];
const ponto = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];

// Só a rotação muda. Segue cada raio da pose de parada e interpola os quatro pixels.
function alinhar(imagem, [x0, y0, x1, y1], inclinacao, giro) {
  const parada = base(0, inclinacao), rotacao = base(giro, inclinacao).map((l) => parada.map((m) => ponto(l, m))), o = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const raio = [x - (L - 1) / 2, (A - 1) / 2 - y, -FOCAL], [u, v, w] = rotacao.map((l) => ponto(l, raio));
    const px = (L - 1) / 2 - FOCAL * u / w, py = (A - 1) / 2 + FOCAL * v / w, i = floor(px + 1e-9), j = floor(py + 1e-9), s = px - i, t = py - j, k = j * L + i;
    o.push((imagem[k] * (1 - s) + imagem[k + 1] * s) * (1 - t) + (imagem[k + L] * (1 - s) + imagem[k + L + 1] * s) * t);
  }
  return o;
}

for (const [cena, inclinacao, recorte] of [['sala', -.18, [380, 365, 630, 465]], ['varanda', -.05, [200, 260, 1080, 400]]])
  for (const lado of ['antes', 'depois'])
    for (const [etapa, de, ate] of [['giro', 0, 30], ['parada', 41, 60], ['retomada', 60, 90]]) {
      const largura = recorte[2] - recorte[0], n = ate - de, soma = [], quadrados = []; let contraste = 0, pares = 0;
      for (let q = de; q < ate; q++) {
        const giro = .004 * (q < 30 ? q - 29 : max(0, q - 59)), m = alinhar(cinza(`${PASTA}${lado}/${cena}-${q}.png`), recorte, inclinacao, giro);
        m.forEach((v, i) => {
          soma[i] = (soma[i] ?? 0) + v; quadrados[i] = (quadrados[i] ?? 0) + v * v;
          if (i % largura) { contraste += abs(v - m[i - 1]); pares++; }
        });
      }
      // Menos contraste também reduz a oscilação: os dois juntos separam estabilidade de borrão.
      const oscilacao = soma.reduce((t, s, i) => t + sqrt(max(0, quadrados[i] / n - (s / n) ** 2)), 0) / soma.length;
      console.log(`${cena} ${lado} ${etapa}: oscilação ${oscilacao.toFixed(3)}, contraste ${(contraste / pares).toFixed(3)}`);
    }
