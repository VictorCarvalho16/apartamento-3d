// Onde o sol está, visto do imóvel, em uma data e hora. Fórmulas da NOAA (Meeus): erro bem abaixo de 0,1 grau para datas deste século.
// Prédios vizinhos, relevo e nuvens não entram na conta.
const RAD = Math.PI / 180, sen = (g) => Math.sin(g * RAD), cos = (g) => Math.cos(g * RAD);

// instante: Date. Devolve graus: altura acima do horizonte (sem a refração do ar) e azimute, do norte verdadeiro no sentido do relógio
export function posicaoDoSol(latitude, longitude, instante) {
  const dia = instante.getTime() / 864e5 + 2440587.5, t = (dia - 2451545) / 36525;
  const L = 280.46646 + t * (36000.76983 + t * 0.0003032), M = 357.52911 + t * (35999.05029 - 0.0001537 * t), e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centro = sen(M) * (1.914602 - t * (0.004817 + 0.000014 * t)) + sen(2 * M) * (0.019993 - 0.000101 * t) + sen(3 * M) * 0.000289, no = 125.04 - 1934.136 * t;
  const longe = L + centro - 0.00569 - 0.00478 * sen(no), inclina = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * cos(no);
  const declina = Math.asin(sen(inclina) * sen(longe)) / RAD, y = Math.tan(inclina / 2 * RAD) ** 2;
  const equacao = 4 / RAD * (y * sen(2 * L) - 2 * e * sen(M) + 4 * e * y * sen(M) * cos(2 * L) - 0.5 * y * y * sen(4 * L) - 1.25 * e * e * sen(2 * M)); // minutos entre o relógio de sol e o médio
  const minutos = ((dia - 0.5) % 1) * 1440, hora = (minutos + equacao + 4 * longitude) / 4 - 180; // ângulo horário
  const altura = Math.asin(sen(latitude) * sen(declina) + cos(latitude) * cos(declina) * cos(hora)) / RAD;
  const azimute = (Math.atan2(sen(hora), cos(hora) * sen(latitude) - Math.tan(declina * RAD) * cos(latitude)) / RAD + 540) % 360;
  return { altura, azimute };
}

export const nomeDaHora = (h) => `${Math.floor(h + 1e-6)}h${Math.round((h % 1) * 60) ? String(Math.round((h % 1) * 60)).padStart(2, '0') : ''}`;
// solReal: { latitude, longitude, data: "2026-06-21", horas: [9, 13, 17], fuso: -3, norte: 0 }; norte: azimute verdadeiro para onde aponta o norte do desenho
export function soisDe({ latitude, longitude, data, horas, fuso, norte = 0 }) {
  const [a, m, d] = data.split('-').map(Number);
  return horas.map((hora) => {
    const p = posicaoDoSol(latitude, longitude, new Date(Date.UTC(a, m - 1, d) + (hora - fuso) * 36e5)), g = p.azimute - norte;
    return { hora, nome: nomeDaHora(hora), ...p, dir: [sen(g) * cos(p.altura), sen(p.altura), -cos(g) * cos(p.altura)] };
  });
}

// Os momentos que o botão da hora percorre. peso: quanto cada um tem de dia, entardecer e noite, na cor da luz e no céu; sol: qual direção usa
const CLASSICOS = [['Dia', [1, 0, 0]], ['Entardecer', [0, 1, 0]], ['Noite', [0, 0, 1]]].map(([nome, peso]) => ({ nome, peso, sol: 0 }));
export const momentosDe = (planta) => (planta.solReal ? [
  ...soisDe(planta.solReal).map((s, sol) => { const q = Math.min(1, Math.max(0, (20 - s.altura) / 16)), baixo = q * q * (3 - 2 * q); return { nome: s.nome, peso: [1 - baixo, baixo, 0], sol }; }), // quente e fraco a 4 graus, branco a partir de 20
  { nome: 'Noite', peso: [0, 0, 1], sol: 0 },
] : CLASSICOS);
