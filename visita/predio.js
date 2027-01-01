// Aba do prédio: um corte desenhado em SVG, a ficha de cada área, a escolha do andar e o 3D das áreas que têm planta.
const SVG = 'http://www.w3.org/2000/svg';
const no = (nome, atributos = {}, texto) => { const e = document.createElement(nome); for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v); if (texto !== undefined) e.textContent = texto; return e; };
const noSvg = (nome, atributos = {}, texto) => { const e = document.createElementNS(SVG, nome); for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v); if (texto !== undefined) e.textContent = texto; return e; };

// Alturas de um prédio comum: térreo e lazer com 4 m cada e 3 m por andar. Por isso a página diz sempre "cerca de".
export const alturaDoPiso = (andar) => 8 + 3 * (andar - 1);

// ---------- o desenho: um corte sem escala, com a luz vindo do alto, à esquerda
const TORRE = { x: 120, largura: 252, lado: 20, topo: 38, base: 224 };
// onde fica cada área: caixa do cômodo e altura da faixa com o nome
const LUGARES = {
  academia: { caixa: [40, 224, 140, 100], faixa: 224 }, salao: { caixa: [180, 224, 220, 100], faixa: 224 }, piscina: { caixa: [400, 224, 200, 100], faixa: 298 },
  bicicletario: { caixa: [40, 324, 135, 92], faixa: 324 }, portaria: { caixa: [175, 324, 210, 92], faixa: 324 }, mercado: { caixa: [385, 324, 215, 92], faixa: 324 },
  garagem: { caixa: [40, 416, 560, 78], faixa: 416 },
};
const FAIXA = 26, MARGEM = 6, VISTA = { x: 34, largura: 572, altura: 500 };

const r = (x, y, w, h, cor, resto = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${cor}" ${resto}/>`;
const traco = (d, cor, largura = 2, resto = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round" ${resto}/>`;
const sombra = (x, y, w) => `<ellipse cx="${x + 4}" cy="${y}" rx="${w / 2}" ry="2.4" fill="#1b2420" opacity=".2"/>`; // cai para a direita
const sala = ([x, y, w, h], parede, piso) => r(x, y, w, h, parede) + r(x, y + h - 6, w, 6, piso) + r(x, y, w, h, 'url(#pr-luz)');
const pessoa = (x, y, roupa, calca = '#33423b') => `${sombra(x, y, 14)}${traco(`M${x - 3} ${y - 1}V${y - 17}M${x + 3} ${y - 1}V${y - 17}`, calca, 5)}${r(x - 6, y - 33, 12, 18, roupa, 'rx="4"')}<circle cx="${x}" cy="${y - 39}" r="5" fill="#a97653"/><path d="M${x - 5} ${y - 40}a5 5 0 0 1 10 0z" fill="#2d211a"/>`;
const vaso = (x, y, h = 34) => `${sombra(x, y, 16)}<path d="M${x - 6} ${y - 12}h12l-2 12h-8z" fill="#b04524"/><path d="M${x} ${y - 11}Q${x - 14} ${y - h * 0.6} ${x - 9} ${y - h + 4}Q${x - 1} ${y - h * 0.7} ${x} ${y - 11}Q${x - 1} ${y - h * 0.8} ${x + 2} ${y - h}Q${x + 8} ${y - h * 0.6} ${x} ${y - 11}Q${x + 5} ${y - h * 0.6} ${x + 13} ${y - h + 8}Q${x + 12} ${y - 18} ${x} ${y - 11}" fill="#3d6b4f"/>`;
const arvore = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="10" cy="0" rx="26" ry="3" fill="#1b2420" opacity=".16"/><path d="M-3 0L-1-40h4L5 0z" fill="#7d5b3c"/><circle cx="2" cy="-56" r="25" fill="#5d8768"/><circle cx="-10" cy="-42" r="16" fill="#5d8768"/><circle cx="17" cy="-42" r="15" fill="#4a7257"/><circle cx="-5" cy="-63" r="14" fill="#79a081"/></g>`;
const bicicleta = (x, y, cor) => `${sombra(x + 14, y, 40)}<g fill="none" stroke="#2b3430" stroke-width="2"><circle cx="${x}" cy="${y - 9}" r="8.5"/><circle cx="${x + 27}" cy="${y - 9}" r="8.5"/></g>${traco(`M${x} ${y - 9}L${x + 9} ${y - 23}H${x + 22}L${x + 12} ${y - 9}zM${x + 12} ${y - 9}L${x + 7} ${y - 27}M${x + 27} ${y - 9}L${x + 21} ${y - 28}`, cor, 2.6)}${traco(`M${x + 3} ${y - 28}h8M${x + 21} ${y - 28}h6`, '#2b3430', 3)}`;
const carro = (x, y, cor) => `${sombra(x + 38, y, 82)}<path d="M${x} ${y - 6}v-9q0-5 7-6l10-2 10-11q2-2 6-2h18q4 0 7 3l9 10 6 2q4 1 4 6v9z" fill="${cor}"/><path d="M${x + 21} ${y - 23}l8-9h8v9zM${x + 41} ${y - 32}h10q2 0 3 1l7 8h-20z" fill="#cfe0e2"/><path d="M${x + 1} ${y - 15}h75" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>${[17, 60].map((d) => `<circle cx="${x + d}" cy="${y - 7}" r="7.5" fill="#20261f"/><circle cx="${x + d}" cy="${y - 7}" r="3.2" fill="#aeb6b0"/>`).join('')}<path d="M${x + 74} ${y - 17}h3v4h-3z" fill="#ffe3a0"/>`;
const pendente = (x, y) => `${traco(`M${x} ${y}v12`, '#33423b', 1.2)}<path d="M${x - 8} ${y + 19}a8 8 0 0 1 16 0z" fill="#b04524"/><path d="M${x - 8} ${y + 19}h16l7 22h-30z" fill="#ffd98a" opacity=".22"/>`;
const esteira = (x, y, roupa) => `${sombra(x + 14, y, 42)}${r(x - 6, y - 6, 38, 5, '#2b3430', 'rx="2"')}${traco(`M${x + 28} ${y - 5}L${x + 33} ${y - 32}h-7`, '#4b5a52', 3)}${traco(`M${x + 8} ${y - 7}l5-9-2-7M${x + 21} ${y - 11}l-7-4-3-8`, '#33423b', 4.5)}${traco(`M${x + 12} ${y - 34}l7 6 5-3`, '#a97653', 3.5)}${r(x + 6, y - 39, 11, 18, roupa, 'rx="4" transform="rotate(6 ' + (x + 11) + ' ' + (y - 30) + ')"')}<circle cx="${x + 14}" cy="${y - 45}" r="5" fill="#8a5a3c"/><path d="M${x + 9} ${y - 46}a5 5 0 0 1 10 0z" fill="#2d211a"/>`;

const CENAS = {
  academia(c) { // janela alta, duas pessoas nas esteiras e um suporte de pesos
    const y = 318; return sala(c, '#e9eee6', '#5b6a62') + r(48, 256, 52, 24, '#c6dade') + r(48, 256, 52, 24, 'url(#pr-vidro)') + traco('M74 256v24', '#fff', 1.6) + esteira(54, y, '#c79a63') + esteira(100, y, '#b04524')
      + traco(`M146 ${y - 1}v-30M172 ${y - 1}v-30M146 ${y - 12}h26M146 ${y - 26}h26`, '#4b5a52', 2.4) + [150, 159, 168].map((x) => r(x - 3, y - 18, 6, 6, '#22372e', 'rx="1.5"') + r(x - 3.5, y - 33, 7, 7, '#b04524', 'rx="1.5"')).join('');
  },
  salao(c) { // o mesmo salão do 3D: parede verde com TV, sofá claro, mesa grande com pendentes e bancada de café
    const y = 318; return sala(c, '#f2efe6', '#c79a63') + r(180, 250, 78, 68, '#7f9a88') + r(180, 250, 78, 68, 'url(#pr-luz)') + r(192, 262, 34, 20, '#1b2420', 'rx="1.5"') + r(188, 306, 42, 7, '#7a5232')
      + sombra(250, y, 48) + r(227, 302, 42, 14, '#d9cfbb', 'rx="4"') + r(262, 289, 11, 27, '#cbbfa8', 'rx="4"') + r(247, 293, 13, 11, '#b04524', 'rx="3"')
      + pendente(303, 250) + pendente(330, 250) + sombra(316, y, 70) + r(283, 295, 67, 4, '#b98a55', 'rx="1"') + traco(`M288 299v18M345 299v18`, '#b98a55', 3) + [294, 316, 338].map((x) => traco(`M${x - 6} ${y - 1}v-12h11v12M${x - 6} ${y - 13}v-16`, '#2f5745', 2.6)).join('') + r(309, 288, 14, 7, '#33423b', 'rx="1"')
      + r(360, 292, 36, 24, '#3d5a4c') + r(358, 288, 40, 4, '#fbf9f3') + r(364, 276, 10, 12, '#1b2420', 'rx="1.5"') + r(380, 280, 5, 8, '#c79a63', 'rx="1"') + r(388, 282, 5, 6, '#c79a63', 'rx="1"') + r(360, 256, 36, 13, '#c79a63');
  },
  piscina() { // a céu aberto; a faixa com o nome é a frente do tanque
    const y = 282; return r(400, 224, 200, 74, '#fff', 'fill-opacity="0"') + r(400, 282, 200, 42, '#d8cdb9') + r(478, 283, 118, 15, '#5fb0b5') + r(478, 283, 118, 4, '#a9dadb') + traco('M486 291q5-3 10 0t10 0M528 293q5-3 10 0t10 0M566 291q5-3 10 0t10 0', '#d9f1f0', 1.5)
      + sombra(436, y, 50) + traco(`M431 ${y}V236`, '#7a5232', 2.4) + '<path d="M405 244q26-22 52 0z" fill="#b04524"/><path d="M422 244q9-15 9-15t9 15z" fill="#d9805f"/><path d="M431 229q16 2 26 15h-17q-3-11-9-15z" fill="#8f3519"/>'
      + traco(`M412 ${y - 7}h30l13-12M417 ${y}v-7M438 ${y}v-7`, '#fbf9f3', 4) + traco(`M412 ${y - 7}h30l13-12M417 ${y}v-7M438 ${y}v-7`, '#8c9a90', 1)
      + traco('M488 292v-19q0-5 5-5t5 5M498 292v-19', '#f4f7f3', 2.4) + '<circle cx="540" cy="279" r="5" fill="#8a5a3c"/><path d="M535 278a5 5 0 0 1 10 0z" fill="#2d211a"/><path d="M533 287q7-6 14 0z" fill="#c79a63"/>'
      + traco(`M596 ${y}v-26M572 ${y}v-26M584 ${y}v-26M560 ${y}v-26M556 ${y - 26}h42`, '#fff', 1.6) + vaso(470, y, 30);
  },
  bicicletario(c) { const y = 410; return sala(c, '#e4e9e2', '#8c9a90') + r(48, 356, 118, 4, '#7d8b82') + bicicleta(54, y, '#b04524') + bicicleta(92, y, '#2f5745') + bicicleta(130, y, '#c79a63') + traco('M68 356v10M106 356v10M144 356v10', '#7d8b82', 2.4); },
  portaria(c) { // porta de vidro, balcão com porteiro, espera e armário de encomendas
    const y = 410; return sala(c, '#f4f0e6', '#cbb591') + r(184, 362, 50, 48, '#a9c6cb') + r(184, 362, 50, 48, 'url(#pr-vidro)') + traco('M184 410v-48h50v48M209 362v48', '#33423b', 2) + traco('M205 384v9M213 384v9', '#c79a63', 2)
      + pessoa(283, y - 2, '#3d5a4c') + sombra(284, y, 62) + r(256, 385, 58, 25, '#c79a63', 'rx="1"') + r(253, 382, 64, 4, '#7a5232', 'rx="1"') + traco('M266 390v16M276 390v16M286 390v16M296 390v16M306 390v16', '#a97c48', 1.4)
      + r(345, 360, 34, 50, '#7f9a88') + [0, 1, 2].map((i) => r(347.5, 363 + i * 15, 13, 12, i === 1 ? '#c79a63' : '#dfe8df') + r(363.5, 363 + i * 15, 13, 12, i === 2 ? '#b04524' : '#dfe8df')).join('') + vaso(331, y, 38);
  },
  mercado(c) { // geladeiras com porta de vidro, prateleiras e caixa de autoatendimento
    const y = 410, cores = ['#b04524', '#c79a63', '#3d5a4c', '#e3c27a', '#7f9a88', '#d9805f']; let s = sala(c, '#f0f2ec', '#aab4ad');
    for (const x of [394, 419]) s += r(x, 356, 24, 53, '#33423b', 'rx="1.5"') + r(x + 2.5, 359, 19, 46, '#d6eaec') + [0, 1, 2].map((i) => r(x + 2.5, 372 + i * 14, 19, 1.4, '#8fa9ad') + [0, 1, 2].map((j) => r(x + 4 + j * 6, 364 + i * 14, 4, 8, cores[(i * 2 + j + (x > 400)) % 6], 'rx="1"')).join('')).join('') + r(x + 2.5, 359, 19, 46, 'url(#pr-vidro)');
    s += r(452, 358, 84, 52, '#c9b08a') + r(455, 361, 78, 46, '#8a6a45'); for (let i = 0; i < 3; i++) { for (let j = 0; j < 9; j++) { const h = 7 + ((i * 5 + j * 3) % 4); s += r(457 + j * 8.4, 374 + i * 15.5 - h, 6.6, h, cores[(i + j * 2 + (j > 4)) % 6], 'rx="1"'); } s += r(455, 374 + i * 15.5, 78, 2, '#e9dcc3'); }
    return s + sombra(556, y, 24) + r(546, 386, 20, 24, '#3d5a4c', 'rx="1.5"') + r(549, 366, 14, 17, '#1b2420', 'rx="1.5"') + r(551, 368, 10, 12, '#a9dadb') + pessoa(582, y, '#c79a63');
  },
  garagem(c) { // carros entre os pilares e o carregador na parede
    const y = 488, cores = ['#b04524', '#dfe3dc', '#3d5a4c', '#c79a63', '#8fa3a8']; let s = sala(c, '#c3cbc4', '#6f7c74') + r(40, 442, 560, 5, '#c79a63', 'opacity=".75"');
    for (let i = 0; i < 6; i++) if (i) s += r(39 + i * 93.3, 442, 9, 46, '#98a49b') + r(45 + i * 93.3, 442, 3, 46, '#7f8c83') + r(39 + i * 93.3, 472, 9, 10, '#e3c27a');
    cores.forEach((cor, i) => { s += carro(52 + i * 93.3, y, cor); }); return s + r(526, 454, 12, 18, '#f4f7f3', 'rx="2"') + '<path d="M533 456l-4 8h3l-1 6 5-8h-3z" fill="#3d5a4c"/>' + traco('M538 466q10 2 10 14', '#22372e', 1.8) + carro(518, y, '#e9ece6');
  },
};

function desenhar(predio) {
  const svg = noSvg('svg', { viewBox: `${VISTA.x} 0 ${VISTA.largura} ${VISTA.altura}`, preserveAspectRatio: 'xMidYMax meet', role: 'group', 'aria-label': 'Corte do prédio. Escolha uma área para ver os detalhes.' }), { x, largura, lado, topo, base } = TORRE, h = (base - topo) / predio.andares;
  // Fundo e torre são texto fixo deste arquivo; tudo que vem dos dados entra por textContent.
  let fundo = `<defs>
    <linearGradient id="pr-luz"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1b2420" stop-opacity=".16"/></linearGradient>
    <linearGradient id="pr-vidro" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <circle cx="62" cy="58" r="24" fill="#f6dfa8"/>
    <g fill="#c9d6cf"><path d="M-900 416V300h140v-50h90v80h150v-60h80v70h130v-90h70v60h90v-34h60v50h60v-80h52v254z"/><path d="M640 416V240h56v60h70v-90h80v120h110v-50h90v60h120v-40h200v116z"/></g>
    ${r(-900, 416, 2600, 900, '#a98a66')}${r(-900, 412, 2600, 8, '#8c9a90')}${r(-900, 440, 2600, 2, '#94774f', 'opacity=".5"')}${arvore(8, 413, 1)}${arvore(634, 413, 1.1)}${arvore(-62, 413, 1.25)}${arvore(700, 413, 0.9)}${arvore(-150, 413, 0.95)}${arvore(790, 413, 1.2)}`;
  // cobertura: caixa-d'água, casa de máquinas e platibanda
  fundo += r(x + 84, 12, 62, 22, '#dcd5c5') + r(x + 146, 12, 12, 22, '#b3ab99') + r(x + 80, 8, 82, 5, '#8c9a90') + traco(`M${x + 40} 32V12M${x + 33} 15l14 -3M${x + 35} 20l10 -2`, '#55615a', 1.8) + r(x - 5, topo - 6, largura + 5, 7, '#fbf9f3') + r(x + largura, topo - 6, lado + 5, 7, '#cfc8b8');
  let andares = '';
  for (let n = 1; n <= predio.andares; n++) {
    const y = base - n * h; let s = r(x, y, largura, h, '#efe9dc') + r(x + largura, y, lado, h, '#bdb5a4'); const a = y + h * 0.2, alto = h * 0.66;
    for (let i = 0; i < 6; i++) { const e = x + 7 + i * 41; if (i % 3 === 1) s += r(e, y + 1, 34, h - 2, '#cfc6b3') + r(e + 3, a, 28, alto + 1, '#4f6a6c', 'class="vidro"') + r(e - 2, y + h * 0.56, 38, h * 0.34, '#dce9e8', 'opacity=".85"') + r(e - 2, y + h * 0.54, 38, 1.2, '#33423b'); else s += r(e + 3, a, 28, alto, '#7d999c', 'class="vidro"') + r(e + 16.4, a, 1.4, alto, '#efe9dc') + r(e + 3, a, 28, 1.6, '#1b2420', 'opacity=".25"'); }
    andares += `<g class="piso" data-piso="${n}">${s}${r(x - 3, y + h - 1.6, largura + 3, 2.2, '#fbf9f3')}${r(x + largura, y + h - 1.6, lado + 2, 2.2, '#a59d8c')}<rect class="contorno" x="${x - 3}" y="${y}" width="${largura + lado + 5}" height="${h}"/></g>`;
  }
  svg.innerHTML = `${fundo}<g class="torre" aria-hidden="true">${andares}</g>`;
  const legenda = noSvg('g', { class: 'legenda', 'aria-hidden': 'true' }), linha = noSvg('path', { class: 'guia' }), forte = noSvg('text', { x: 418, class: 'forte' }), leve = noSvg('text', { x: 418 }); legenda.append(linha, forte, leve);
  const mostrar = (andar) => {
    for (const g of [...svg.querySelectorAll('.piso')]) { const sim = Number(g.dataset.piso) === andar; g.classList.toggle('aceso', sim); if (sim) g.parentNode.append(g); } // por último, para o vizinho de cima não cobrir o contorno
    const meio = andar ? base - (andar - 0.5) * h : 110, y = Math.min(meio, 176); linha.setAttribute('d', andar ? `M${x + largura + lado + 4} ${meio}H${404}L414 ${y}` : '');
    forte.textContent = andar ? `${andar}º andar` : `${predio.andares} andares`; leve.textContent = andar ? `cerca de ${alturaDoPiso(andar)} m` : 'de apartamentos'; forte.setAttribute('y', y); leve.setAttribute('y', y); leve.setAttribute('dy', '1.25em');
  };
  const areas = new Map(predio.areas.map((a) => [a.id, a]));
  for (const a of predio.areas) {
    const l = LUGARES[a.id]; if (!l) continue; const [ax, ay, w, alto] = l.caixa, g = noSvg('g', { class: 'area', 'data-area': a.id, role: 'button', tabindex: 0, 'aria-label': a.nome, 'aria-pressed': false });
    g.innerHTML = CENAS[a.id](l.caixa); g.append(noSvg('rect', { class: 'faixa', x: ax, y: l.faixa, width: w, height: FAIXA }), noSvg('text', { class: 'nome', x: ax + MARGEM, y: l.faixa + FAIXA / 2 }, a.nome), noSvg('rect', { class: 'contorno', x: ax + 2, y: ay + 2, width: w - 4, height: alto - 4 })); svg.append(g);
  }
  for (const id of Object.keys(LUGARES)) if (!areas.has(id)) { const [ax, ay, w, alto] = LUGARES[id].caixa; if (id !== 'piscina') svg.append(noSvg('rect', { x: ax, y: ay, width: w, height: alto, fill: '#c3cbc4' })); }
  // lajes e paredes de fora por cima das cenas, sem receber cliques
  const estrutura = noSvg('g', { 'pointer-events': 'none' }); estrutura.innerHTML = traco('M40 224V494H600V324M180 224V324M400 224V324M175 324V416M385 324V416', '#fbf9f3', 5, 'stroke-linecap="square"') + r(34, 220, 372, 6, '#fbf9f3') + r(34, 321, 572, 6, '#fbf9f3') + r(34, 413, 572, 6, '#fbf9f3') + r(34, 491, 572, 6, '#fbf9f3'); svg.append(estrutura, legenda);
  // a área escolhida vai para cima da estrutura só pelo contorno, para não ficar escondido
  const realce = noSvg('rect', { class: 'realce', visibility: 'hidden' }); svg.append(realce);
  const destacar = (id) => { const l = LUGARES[id]; realce.setAttribute('visibility', l ? 'visible' : 'hidden'); if (l) ['x', 'y', 'width', 'height'].forEach((k, i) => realce.setAttribute(k, l.caixa[i])); };
  // as letras acompanham o tamanho da tela, não o do desenho: nunca menos de 12 px. Nome que não couber fica só com a primeira palavra e, em último caso, é estreitado.
  const ajustar = () => {
    const k = Math.min(svg.clientWidth / VISTA.largura, svg.clientHeight / VISTA.altura); if (!k) return; const nomes = [...svg.querySelectorAll('text.nome')], cabe = (t) => t.getBBox().width + 2 * MARGEM <= t.previousSibling.width.baseVal.value;
    for (const t of nomes) { t.textContent = areas.get(t.parentNode.dataset.area).nome; t.removeAttribute('textLength'); }
    for (const px of [13, 12.2]) { svg.style.setProperty('--nome', `${Math.max(17, px / k)}px`); if (nomes.every(cabe)) break; }
    for (const t of nomes) if (!cabe(t)) { t.textContent = t.textContent.split(' ')[0]; if (!cabe(t)) { t.setAttribute('textLength', t.previousSibling.width.baseVal.value - 2 * MARGEM); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } }
    svg.style.setProperty('--forte', `${Math.max(20, 15 / k)}px`); svg.style.setProperty('--leve', `${Math.max(15, 12.2 / k)}px`);
  };
  new ResizeObserver(ajustar).observe(svg);
  return { svg, mostrar, destacar };
}

// ---------- a aba
const DICA = 'visita-dica', dicaVista = () => { try { return localStorage.getItem(DICA) === '1'; } catch { return false; } }; // a mesma marca da aba do apartamento: quem já entendeu lá não vê de novo
export function montar(el, ctx) {
  const { predio, estado } = ctx, areas = new Map(predio.areas.map((a) => [a.id, a])), caixa = no('div', { class: 'dividido predio' }), lateral = no('div', { class: 'lateral' }), palco = no('div', { class: 'palco' });
  const desenho = desenhar(predio); let escolhida = null, tour = null, janela3d = null, dica = null;
  palco.append(desenho.svg);

  const lista = no('div', { class: 'lista', role: 'group', 'aria-label': 'Áreas do prédio' }); for (const a of predio.areas) lista.append(no('button', { type: 'button', 'data-area': a.id, 'aria-pressed': false }, a.nome));
  const ficha = no('article', { 'data-ficha': '', tabindex: -1 }); ficha.hidden = true;

  // andar: a barra começa no meio, mas nada fica escolhido até a pessoa mexer
  const bloco = no('section', { class: 'andar' }), rotulo = no('label', { for: 'predio-andar' }, 'Em que andar você quer morar?'), dito = no('output', { for: 'predio-andar' }), linha = no('div', { class: 'controle' });
  const menos = no('button', { type: 'button', 'aria-label': 'Um andar abaixo' }, '−'), mais = no('button', { type: 'button', 'aria-label': 'Um andar acima' }, '+'), barra = no('input', { id: 'predio-andar', type: 'range', 'data-andar': '', min: 1, max: predio.andares, step: 1 }), limpar = no('button', { type: 'button', class: 'limpar' }, 'Ainda não sei');
  linha.append(menos, barra, mais); bloco.append(rotulo, linha, dito, limpar);
  const andarValido = () => (estado.andar >= 1 && estado.andar <= predio.andares ? estado.andar : null), escolherAndar = (n) => { n = Math.max(1, Math.min(predio.andares, n)); if (n !== estado.andar) ctx.mudar({ andar: n }); };
  const meio = Math.ceil(predio.andares / 2), passo = (d) => () => escolherAndar((andarValido() ?? meio) + d); barra.oninput = barra.onclick = () => escolherAndar(Number(barra.value)); menos.onclick = passo(-1); mais.onclick = passo(1);
  limpar.onclick = () => { ctx.mudar({ andar: null }); barra.focus(); };

  lateral.append(no('h2', {}, 'O prédio por dentro'), no('p', {}, 'Escolha uma área no desenho ou na lista para ver o que será entregue.'), no('p', { class: 'fraco' }, 'Desenho ilustrativo, sem escala.'), lista, ficha, bloco); caixa.append(lateral, palco); el.append(caixa);

  const bloquinho = (titulo, itens, classe) => { const d = no('div', { class: `bloco ${classe}` }), ul = no('ul'); ul.append(...itens.map((t) => no('li', {}, t))); d.append(no('h4', {}, titulo), ul); return d; };
  const atualizar = () => {
    const andar = andarValido(); desenho.mostrar(andar); barra.value = andar ?? meio; bloco.classList.toggle('sem-andar', !andar); barra.setAttribute('aria-valuetext', andar ? `${andar}º andar, piso a cerca de ${alturaDoPiso(andar)} metros da rua` : `Nenhum andar escolhido. A barra parte do ${meio}º`);
    dito.textContent = andar ? `${andar}º andar. Piso a cerca de ${alturaDoPiso(andar)} m da rua (altura aproximada). No 3D do apartamento, a vista acompanha o andar. Confira a origem na varanda.` : `Nenhum andar escolhido. Use a barra ou os botões, a partir do ${meio}º, para ver no desenho.`; limpar.hidden = !andar; menos.disabled = andar === 1; mais.disabled = andar === predio.andares;
    const b = ficha.querySelector('[data-interesse]'); if (b) { const sim = estado.interesses.includes(b.dataset.interesse); b.setAttribute('aria-pressed', sim); b.textContent = sim ? 'Marcado para o corretor' : 'Isto me interessa'; }
  };

  // com o 3D aberto, sair e ampliar ficam só em cima dele; o botão da ficha some e volta com o foco ao fechar
  const rotular3d = () => { const b = ficha.querySelector('[data-tres-d]'); if (b) b.hidden = !!tour; };
  let ampliado = false, rolagem = 0; const botaoAmpliar = no('button', { type: 'button', 'data-ampliar': '' }, 'Ampliar 3D');
  function ampliar(sim) { // o 3D cobre a ficha inteira, que sai da ordem de foco e volta onde estava
    if (sim === ampliado) return; if (sim) rolagem = lateral.scrollTop; ampliado = sim; caixa.classList.toggle('ampliado', sim); lateral.inert = sim; botaoAmpliar.textContent = sim ? 'Reduzir 3D' : 'Ampliar 3D'; if (!sim) { lateral.scrollTop = rolagem; mostrarTitulo(); }
  }
  botaoAmpliar.onclick = (e) => { ampliar(!ampliado); if (e.detail > 0) tour?.focar(); };
  // título da ficha inteiro à vista, sem animação: quem volta do 3D cai onde estava
  function mostrarTitulo() { const h = ficha.querySelector('h3'); if (!h) return; const t = h.getBoundingClientRect(), l = lateral.getBoundingClientRect(); if (t.top < l.top + 4 || t.bottom > l.bottom) lateral.scrollTop += t.top - l.top - 12; }
  function fechar3d(devolverFoco) {
    if (!tour) return; ampliar(false); olho.disconnect(); tour.fechar(); tour = null; dica?.remove(); dica = null; janela3d.remove(); janela3d = null; desenho.svg.style.visibility = ''; rotular3d(); if (!devolverFoco) return; mostrarTitulo(); ficha.querySelector('[data-tres-d]')?.focus({ preventScroll: true });
  }
  const reduzir = () => { ampliar(false); botaoAmpliar.focus({ preventScroll: true }); };
  // o analógico fica abaixo dos botões que estão por cima do 3D; o zoom já tem a coluna dele livre
  const olho = new ResizeObserver(() => { const t = janela3d?.querySelector('.topo'); if (t) tour?.reservar(t.offsetTop + t.offsetHeight, 0); });
  async function abrir3d(a) {
    janela3d = no('div', { class: 'tres-d' }); const sair = no('button', { type: 'button', 'data-fechar-3d': '' }, 'Voltar ao prédio'), topo = no('div', { class: 'topo' }); sair.onclick = () => fechar3d(true); topo.append(sair, botaoAmpliar);
    palco.append(janela3d); desenho.svg.style.visibility = 'hidden'; const este = tour = ctx.criarTour(janela3d, a.planta, { aoSair: () => (ampliado ? reduzir() : fechar3d(true)) }); janela3d.append(topo); const foco = sair; if (ficha.contains(document.activeElement)) sair.focus({ preventScroll: true }); rotular3d(); mostrarTitulo(); olho.observe(topo); for (const b of topo.children) olho.observe(b);
    if (a.entrada) este.irPara(a.entrada); if (!await este.pronto || tour !== este) return;
    if (!dicaVista()) { // no toque a dica vai para a ficha: em cima do 3D ela taparia o analógico
      const toque = matchMedia('(pointer:coarse)').matches, entendi = no('button', { type: 'button' }, 'Entendi'); dica = no('div', { class: 'dica' });
      dica.append(no('p', {}, toque ? 'Ande com o analógico à esquerda. Para olhar em volta, arraste o lado direito da tela.' : 'Arraste para olhar em volta. Para andar, use W, A, S e D.'), entendi);
      entendi.onclick = () => { try { localStorage.setItem(DICA, '1'); } catch { /* sem armazenamento: a dica volta na próxima vez */ } dica?.remove(); dica = null; este.focar(); };
      if (toque) { ficha.querySelector('h3 + p').after(dica); mostrarFicha(); } else topo.append(dica);
    }
    if ([foco, document.body].includes(document.activeElement) || janela3d.contains(document.activeElement)) este.focar(); // quem já foi para outro botão enquanto abria continua nele
  }

  function mostrarFicha() {
    const f = ficha.getBoundingClientRect(), l = lateral.getBoundingClientRect(); if (f.bottom > l.bottom || f.top < l.top) lateral.scrollTo({ top: lateral.scrollTop + f.top - l.top - 12, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function selecionar(id, rolar) {
    const a = areas.get(id); if (!a) return; if (id !== escolhida) fechar3d(); escolhida = id; desenho.destacar(id);
    for (const e of el.querySelectorAll('[data-area]')) e.setAttribute('aria-pressed', e.dataset.area === id);
    const acoes = no('div', { class: 'acoes' }), interesse = no('button', { type: 'button', 'data-interesse': id });
    interesse.onclick = () => ctx.mudar({ interesses: estado.interesses.includes(id) ? estado.interesses.filter((x) => x !== id) : [...estado.interesses, id] });
    if (a.planta) { const b = no('button', { type: 'button', class: 'principal', 'data-tres-d': id }, 'Entrar em 3D'); b.onclick = () => abrir3d(a); acoes.append(b); } acoes.append(interesse);
    ficha.replaceChildren(no('h3', {}, a.nome), no('p', { class: 'fraco' }, a.piso), no('p', {}, a.texto), acoes, bloquinho('Será entregue', a.entrega, 'entrega'), bloquinho('Ilustrativo', a.ilustrativo, 'ilustrativo'));
    if (!a.planta) ficha.append(no('p', { class: 'fraco' }, 'Esta área ainda é só um desenho: não dá para entrar nela em 3D.')); ficha.hidden = false; rotular3d(); atualizar();
    if (rolar) mostrarFicha();
  }

  el.addEventListener('click', (e) => { const alvo = e.target.closest('[data-area]'), piso = e.target.closest('[data-piso]'); if (alvo) selecionar(alvo.dataset.area, true); else if (piso) escolherAndar(Number(piso.dataset.piso)); });
  desenho.svg.addEventListener('keydown', (e) => { const alvo = e.target.closest('[data-area]'); if (alvo && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selecionar(alvo.dataset.area, true); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && tour && !document.querySelector('dialog[open]')) { if (ampliado) reduzir(); else fechar3d(true); } });
  ctx.aoMudar(atualizar); atualizar();
  return { abrir(alvo) { if (alvo) selecionar(alvo, true); }, fechar() { fechar3d(); } };
}
