// Fotometria das luminárias: temperatura de cor, perfis de facho e leitura do formato IES (LM-63).
// Perfis próprios, definidos pelo ângulo total do facho (metade da intensidade) e do campo (10%). "tools/gerar-ies.mjs" grava os arquivos que o cálculo da luz lê.
export const PERFIS = { 'spot-24': { nome: 'spot de 24 graus', facho: 24, campo: 44 }, 'spot-36': { nome: 'spot de 36 graus', facho: 36, campo: 62 }, 'downlight-60': { nome: 'luz de teto de 60 graus', facho: 60, campo: 96 }, 'downlight-90': { nome: 'luz de teto aberta, de 90 graus', facho: 90, campo: 132 } };
const RAD = Math.PI / 180, NEUTRO = 4000; // a câmera trata 4000 K como branco: mais baixo fica quente, mais alto fica frio

// Planck integrado de forma aproximada (ajuste de Kim et al. para o lugar geométrico), em RGB linear e com o maior canal em 1
function corpoNegro(k) {
  const t = 1e3 / k, x = k <= 4000 ? -0.2661239 * t ** 3 - 0.234358 * t * t + 0.8776956 * t + 0.17991 : -3.0258469 * t ** 3 + 2.1070379 * t * t + 0.2226347 * t + 0.24039;
  const y = k <= 2222 ? -1.1063814 * x ** 3 - 1.3481102 * x * x + 2.18555832 * x - 0.20219683 : k <= 4000 ? -0.9549476 * x ** 3 - 1.37418593 * x * x + 2.09137015 * x - 0.16748867 : 3.081758 * x ** 3 - 5.8733867 * x * x + 3.75112997 * x - 0.37001483;
  const X = x / y, Z = (1 - x - y) / y; return [3.2406 * X - 1.5372 - 0.4986 * Z, -0.9689 * X + 1.8758 + 0.0415 * Z, 0.0557 * X - 0.204 + 1.057 * Z].map((v) => Math.max(0, v));
}
export function corDe(kelvin) { const a = corpoNegro(kelvin), b = corpoNegro(NEUTRO), c = a.map((v, i) => v / b[i]), m = Math.max(...c); return c.map((v) => v / m); }

// intensidade relativa ao centro, com 50% na borda do facho e 10% na do campo
export function intensidade({ facho, campo }, graus) { if (graus >= 90) return 0; const p = Math.log(Math.log(10) / Math.LN2) / Math.log(campo / facho); return Math.exp(-Math.LN2 * (graus / (facho / 2)) ** p); }

export function lerIES(texto) {
  const linhas = texto.split(/\r?\n/), t = linhas.findIndex((l) => /^TILT=/.test(l)); if (!/^IESNA/.test(linhas[0]) || t < 0) throw new Error('Não é um arquivo IES (LM-63)'); if (linhas[t].trim() !== 'TILT=NONE') throw new Error('Só arquivos IES com TILT=NONE');
  const v = linhas.slice(t + 1).join(' ').trim().split(/[\s,]+/).map(Number), nv = v[3], nh = v[4]; if (v[5] !== 1) throw new Error('Só fotometria tipo C'); if (nh !== 1) throw new Error('Só perfis simétricos em volta do eixo');
  // Um perfil truncado ou sem energia produziria NaN ao normalizar o fluxo no cálculo offline.
  if (!Number.isInteger(nv) || nv < 2 || v.length !== 14 + 2 * nv || !v.every(Number.isFinite)) throw new Error('Tabela IES incompleta');
  const graus = v.slice(13, 13 + nv), candelas = v.slice(14 + nv).map((c) => c * v[2]);
  if (graus[0] !== 0 || graus.at(-1) > 180 || graus.some((g, i) => i && g <= graus[i - 1]) || v[13 + nv] !== 0) throw new Error('Ângulos IES inválidos');
  if (v[2] <= 0 || candelas.some(c => !Number.isFinite(c) || c < 0)) throw new Error('Intensidade IES inválida');
  return { graus, candelas };
}
// Tabela por cosseno do ângulo com o eixo, com o mesmo fluxo de uma superfície difusa: trocar o perfil redistribui a luz, não muda a força
export function tabela({ graus, candelas }, n = 1024) {
  const em = (g) => { if (g > graus.at(-1)) return 0; let i = 1; while (i < graus.length - 1 && graus[i] < g) i++; const f = (g - graus[i - 1]) / (graus[i] - graus[i - 1]); return candelas[i - 1] + (candelas[i] - candelas[i - 1]) * f; };
  let fluxo = 0; for (let k = 0; k < 4096; k++) fluxo += em(Math.acos((k + 0.5) / 4096) / RAD) * 2 * Math.PI / 4096;
  if (!Number.isFinite(fluxo) || fluxo <= 0) throw new Error('Perfil IES sem fluxo válido no hemisfério inferior');
  return Float64Array.from({ length: n + 1 }, (_, i) => em(Math.acos(i / n) / RAD) * Math.PI / fluxo);
}
export const naTabela = (t, cos) => { if (cos <= 0) return 0; const x = Math.min(1, cos) * (t.length - 1), i = Math.min(t.length - 2, x | 0); return t[i] + (t[i + 1] - t[i]) * (x - i); };
