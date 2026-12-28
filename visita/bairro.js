// Aba do bairro: mapa inclinado em canvas, lugares por perto e o caminho a pé até cada um. Lê só o arquivo gerado por tools/bairro.mjs; nada é pedido a outro site.
const TIPOS = {
  metro: ['Metrô', 'Estação de metrô', 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M9 14h.01M15 14h.01M8 17l-2 3M16 17l2 3'],
  mercado: ['Mercado', 'Mercado', 'M3 4h2.5l2.2 11h10l2-8H6.2M9 19.5h.01M16.5 19.5h.01'],
  padaria: ['Padaria', 'Padaria', 'M5 11a3.6 3.6 0 0 1 2-6.5h10A3.6 3.6 0 0 1 19 11v8H5zM10 9.5v4M14 9.5v4'],
  farmacia: ['Farmácia', 'Farmácia', 'M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7'],
  escola: ['Escola', 'Escola', 'M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.7 9 2.7 12 0v-4.5M22 9v6'],
  academia: ['Academia', 'Academia', 'M6.5 7v10M17.5 7v10M3 9.5v5M21 9.5v5M6.5 12h11'],
  saude: ['Hospital', 'Hospital', 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z'],
  parque: ['Praça', 'Praça ou parque', 'M12 21v-9M12 15a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zM8 21h8'],
};
const CASA = 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5', MAIS = 'M12 5v14M5 12h14', MENOS = 'M5 12h14', FECHAR = 'M6 6l12 12M18 6L6 18';
// pontos a cada poucos metros ao longo do caminho, já no plano do mapa
const salpicar = (l) => l.flatMap((a, i) => { const b = l[i + 1]; if (!b) return [plano(a)]; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9); return Array.from({ length: n }, (_, k) => plano([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])); });
const REDES = { public: 'Rede pública', government: 'Rede pública', private: 'Rede particular' };

function criar(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k === 'texto') e.textContent = v; else if (k === 'classe') e.className = v; else if (k === 'aoClicar') e.onclick = v; else e.setAttribute(k, v);
  e.append(...filhos.filter(Boolean)); return e;
}
function icone(d) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s;
}

// ---------- horário: traduz o formato comum do OpenStreetMap em linhas. Devolve null se houver algo que não conhece
const DIAS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su', 'PH'], NOMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo', 'feriados'];
export function traduzirHorario(texto) {
  const dia = [], hora = (h) => { const [a, b] = h.split(':'); return `${+a}h${b === '00' ? '' : b}`; };
  for (const regra of texto.split(';').map((r) => r.trim()).filter(Boolean)) {
    if (regra === '24/7') { for (let i = 0; i < 8; i++) dia[i] = 'aberto 24 horas'; continue; }
    const m = /^(?:((?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su|PH))*)\s*)?(off|closed|\d\d:\d\d\s*-\s*\d\d:\d\d(?:\s*,\s*\d\d:\d\d\s*-\s*\d\d:\d\d)*)$/.exec(regra); if (!m) return null;
    const quais = [];
    for (const parte of m[1]?.split(',') ?? ['Mo-Su']) {
      const [a, b = a] = parte.split('-').map((d) => DIAS.indexOf(d.trim())); if (parte.includes('-') && (a > 6 || b > 6)) return null;
      for (let i = a; ; i = (i + 1) % 7) { quais.push(i); if (i === b) break; }
    }
    const horas = /^[oc]/.test(m[2]) ? 'fechado' : m[2].split(',').map((h) => { const [a, b] = h.trim().split(/\s*-\s*/); return a === '00:00' && /^(00|24):00$/.test(b) ? 'aberto 24 horas' : `das ${hora(a)} às ${hora(b)}`; }).join(' e ');
    for (const i of quais) dia[i] = horas;
  }
  const linhas = [];
  for (let i = 0; i < 7; i++) if (dia[i]) { const de = i; while (i < 6 && dia[i + 1] === dia[de]) i++; linhas.push([de === 0 && i === 6 ? 'todos os dias' : de === i ? NOMES[de] : `${NOMES[de]} ${i === de + 1 ? 'e' : 'a'} ${NOMES[i]}`, dia[de]]); }
  if (dia[7]) { const igual = linhas.length === 1 && linhas[0][1] === dia[7]; if (igual) linhas[0][0] += ', com feriados'; else linhas.push([NOMES[7], dia[7]]); }
  return linhas.length ? linhas.map(([d, h]) => `${d[0].toUpperCase()}${d.slice(1)}: ${h}`) : null;
}

// ---------- mapa. O plano gira e achata; os prédios sobem pela altura. Tudo é projetado uma vez, em metros; mover e aproximar só mudam a escala
const GIRO = -24 * Math.PI / 180, ACHATA = 0.64, SOBE = Math.sqrt(1 - ACHATA * ACHATA), COS = Math.cos(GIRO), SEN = Math.sin(GIRO);
const plano = ([x, z]) => [x * COS - z * SEN, (x * SEN + z * COS) * ACHATA], entre = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (t) => 1 - (1 - t) ** 3;
const caminho = (pontos, fecha) => { const p = new Path2D(); pontos.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (fecha) p.closePath(); return p; };

function erguer({ h, l }) {
  const p = l.map(plano), alto = h * SOBE; let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const claras = new Path2D(), escuras = new Path2D(), sinal = Math.sign(area);
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], nx = (b[1] - a[1]) * sinal, ny = (a[0] - b[0]) * sinal; if (ny <= 0) return; // só as faces viradas para quem olha
    const f = nx < 0 ? claras : escuras; f.moveTo(a[0], a[1]); f.lineTo(b[0], b[1]); f.lineTo(b[0], b[1] - alto); f.lineTo(a[0], a[1] - alto); f.closePath();
  });
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), y1 = Math.max(...ys), y0 = Math.min(...ys);
  return { claras, escuras, teto: caminho(p.map(([x, y]) => [x, y - alto]), true), x0: Math.min(...xs), x1: Math.max(...xs), y0: y0 - alto, y1, fundo: (y0 + y1) / 2 };
}
// Junta em um desenho só os prédios que não se cobrem: a ordem de trás para a frente continua certa com muito menos chamadas. Como a escala não muda quem cobre quem, basta fazer uma vez.
function empilhar(lista) {
  const niveis = [];
  lista.sort((a, b) => a.fundo - b.fundo).forEach((p, i) => {
    p.nivel = 0; for (let j = 0; j < i; j++) { const q = lista[j]; if (q.nivel >= p.nivel && p.x0 < q.x1 && p.x1 > q.x0 && p.y0 < q.y1 && p.y1 > q.y0) p.nivel = q.nivel + 1; }
    const n = niveis[p.nivel] ??= { claras: new Path2D(), escuras: new Path2D(), teto: new Path2D(), x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const k of ['claras', 'escuras', 'teto']) n[k].addPath(p[k]); n.x0 = Math.min(n.x0, p.x0); n.x1 = Math.max(n.x1, p.x1); n.y0 = Math.min(n.y0, p.y0); n.y1 = Math.max(n.y1, p.y1);
  });
  return niveis;
}
// o OpenStreetMap corta cada rua em pedaços; para escrever o nome é preciso emendá-los
function emendar(ruas) {
  const porNome = new Map(); for (const r of ruas) if (r.nome) { const k = `${r.nome}|${r.n}`; if (!porNome.has(k)) porNome.set(k, []); porNome.get(k).push([...r.l]); }
  const saida = [], igual = (a, b) => a[0] === b[0] && a[1] === b[1];
  for (const [k, partes] of porNome) while (partes.length) {
    let c = partes.pop();
    for (let achou = true; achou;) { achou = false; for (let i = 0; i < partes.length; i++) { const p = partes[i], fim = c.at(-1); let novo = null; if (igual(p[0], fim)) novo = [...c, ...p.slice(1)]; else if (igual(p.at(-1), c[0])) novo = [...p, ...c.slice(1)]; else if (igual(p.at(-1), fim)) novo = [...c, ...p.reverse().slice(1)]; else if (igual(p[0], c[0])) novo = [...p.reverse(), ...c.slice(1)]; if (novo) { c = novo; partes.splice(i, 1); achou = true; break; } } }
    const [nome, n] = k.split('|'), l = c.map(plano), soma = [0]; for (let i = 1; i < l.length; i++) soma.push(soma[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
    const xs = l.map((q) => q[0]), ys = l.map((q) => q[1]); saida.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), nome: nome.replace(/^Avenida /, 'Av. ').replace(/^Rua /, 'R. '), n: +n, l, soma });
  }
  return saida.sort((a, b) => b.n - a.n || b.soma.at(-1) - a.soma.at(-1));
}

function criarMapa(palco, canvas, dados, { aoArrumar }) {
  const g = canvas.getContext('2d'), css = getComputedStyle(palco), cor = (n) => css.getPropertyValue(n).trim(), VERDE = cor('--verde'), BARRO = cor('--barro'), CHAO = cor('--mapa');
  const predios = empilhar(dados.predios.map(erguer)), parques = new Path2D(), ruas = [1, 2, 3].map((n) => { const p = new Path2D(); for (const r of dados.ruas) if (r.n === n) p.addPath(caminho(r.l.map(plano))); return p; });
  for (const l of dados.parques) parques.addPath(caminho(l.map(plano), true));
  const nomes = emendar(dados.ruas), etiquetas = new Map();
  let w = 0, h = 0, dpr = 1, v = { x: 0, y: 0, s: 1 }, camada = null, voo = null, rota = null, quadro = 0, nitido = 0, aberto = false, alfinetes = { ligacoes: [], caixas: [] };
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches, tela = ([x, y]) => [(x - v.x) * v.s + w / 2, (y - v.y) * v.s + h / 2];
  const limitar = (n) => ({ s: entre(n.s, Math.max(0.08, Math.min(w, h) / 2600), 4), x: entre(n.x, -1300, 1300), y: entre(n.y, -900, 900) });

  // o contorno branco do texto é a parte cara do desenho: cada nome vira imagem uma vez e depois só é girado
  function etiqueta(nome) {
    const k = `${nome}|${dpr}`; if (etiquetas.has(k)) return etiquetas.get(k);
    const img = document.createElement('canvas'), c = img.getContext('2d'), fonte = '600 12px system-ui,-apple-system,"Segoe UI",sans-serif'; c.font = fonte; const larg = c.measureText(nome).width;
    img.width = Math.ceil((larg + 8) * dpr); img.height = Math.ceil(22 * dpr); c.scale(dpr, dpr); c.font = fonte; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = '#46534c';
    const x = img.width / dpr / 2; c.strokeText(nome, x, 11); c.fillText(nome, x, 11); const e = { larg, img }; etiquetas.set(k, e); return e;
  }
  function escrever(c, lw, lh, desvioX, desvioY) {
    const colunas = Math.ceil(lw / 8), linhas = Math.ceil(lh / 8), cheio = new Uint8Array(colunas * linhas), casaDe = (q, n) => entre(Math.floor(q / 8), 0, n - 1); // quadradinhos de 8 px já ocupados
    const ocupar = (x0, y0, x1, y1) => { if (x1 < 0 || y1 < 0 || x0 > lw || y0 > lh) return; for (let j = casaDe(y0, linhas); j <= casaDe(y1, linhas); j++) cheio.fill(1, j * colunas + casaDe(x0, colunas), j * colunas + casaDe(x1, colunas) + 1); }, livre = ([x, y]) => x < 0 || y < 0 || x >= lw || y >= lh || !cheio[casaDe(y, linhas) * colunas + casaDe(x, colunas)];
    for (const [x, y, a, b] of alfinetes.caixas) ocupar(x + desvioX - 9, y + desvioY - 9, x + desvioX + a + 9, y + desvioY + b + 9);
    const usados = [], mx = lw / 2 / v.s, my = lh / 2 / v.s, minimo = v.s < 0.33 ? 3 : v.s < 1.1 ? 2 : 1;
    for (const r of nomes) {
      if (r.n < minimo) break; if (r.x1 < v.x - mx || r.x0 > v.x + mx || r.y1 < v.y - my || r.y0 > v.y + my) continue;
      const { larg, img } = etiqueta(r.nome), total = r.soma.at(-1) * v.s, vagas = []; if (total < larg + 8) continue;
      let i = 1; const em = (d) => { d /= v.s; while (i > 1 && r.soma[i - 1] > d) i--; while (i < r.soma.length - 1 && r.soma[i] < d) i++; const t = (d - r.soma[i - 1]) / (r.soma[i] - r.soma[i - 1] || 1), a = r.l[i - 1], b = r.l[i]; return [(a[0] + (b[0] - a[0]) * t - v.x) * v.s + lw / 2, (a[1] + (b[1] - a[1]) * t - v.y) * v.s + lh / 2]; };
      for (let d = larg / 2 + 4; d <= total - larg / 2 - 4; d += 32) {
          const meio = em(d); if (meio[0] < 0 || meio[1] < 0 || meio[0] > lw || meio[1] > lh) continue;
        const a = em(d - larg / 2), b = em(d + larg / 2), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (x < 0 || y < 0 || x > lw || y > lh || Math.hypot(b[0] - a[0], b[1] - a[1]) < larg * 0.985) continue;
        vagas.push([Math.hypot(x - lw / 2, y - lh / 2), x, y, Math.atan2(b[1] - a[1], b[0] - a[0])]);
      }
      vagas.sort((a, b) => a[0] - b[0]);
      for (const [, x, y, ang] of vagas) {
        if (usados.some((u) => u[0] === r.nome && Math.hypot(u[1] - x, u[2] - y) < 520)) continue;
        const meus = []; for (let k = -larg / 2; k <= larg / 2 + 5; k += 10) meus.push([x + Math.cos(ang) * k, y + Math.sin(ang) * k]);
        if (!meus.every(livre)) continue;
        for (const [a, b] of meus) ocupar(a - 15, b - 15, a + 15, b + 15); usados.push([r.nome, x, y]);
        c.save(); c.translate(x, y); c.rotate(Math.abs(ang) > Math.PI / 2 ? ang + Math.PI : ang); c.drawImage(img, -img.width / dpr / 2, -img.height / dpr / 2, img.width / dpr, img.height / dpr); c.restore();
      }
    }
  }
  // chão, ruas, prédios e nomes ficam em uma imagem maior que a tela: arrastar só a desloca
  function pintarCamada() {
    const mx = Math.round(w * 0.25), my = Math.round(h * 0.25), lw = w + 2 * mx, lh = h + 2 * my, tl = camada?.tela ?? document.createElement('canvas'), lp = Math.round(lw * dpr), ap = Math.round(lh * dpr);
    if (tl.width !== lp || tl.height !== ap) { tl.width = lp; tl.height = ap; } const c = camada?.c ?? tl.getContext('2d', { alpha: false }), { s, x, y } = v;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = CHAO; c.fillRect(0, 0, lp, ap);
    c.setTransform(s * dpr, 0, 0, s * dpr, (lw / 2 - x * s) * dpr, (lh / 2 - y * s) * dpr); c.lineJoin = c.lineCap = 'round';
    c.fillStyle = '#c3d9b6'; c.fill(parques);
    const larg = [Math.max(6, 1.3 / s), Math.max(9, 2.6 / s), Math.max(13, 4 / s)];
    c.strokeStyle = '#cdd5c8'; ruas.forEach((p, i) => { c.lineWidth = larg[i] + 1.6 / s; c.stroke(p); }); c.strokeStyle = '#fff'; ruas.forEach((p, i) => { c.lineWidth = larg[i]; c.stroke(p); });
    const x0 = x - lw / 2 / s, x1 = x + lw / 2 / s, y0 = y - lh / 2 / s, y1 = y + lh / 2 / s, borda = s > 0.45; c.lineWidth = 0.7 / s; c.strokeStyle = '#c9c8bb';
    for (const p of predios) { if (p.x1 < x0 || p.x0 > x1 || p.y1 < y0 || p.y0 > y1) continue; c.fillStyle = '#dcdacd'; c.fill(p.claras); c.fillStyle = '#bcbdae'; c.fill(p.escuras); c.fillStyle = '#f8f6ef'; c.fill(p.teto); if (borda) c.stroke(p.teto); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); escrever(c, lw, lh, mx, my);
    camada = { tela: tl, c, x, y, s, lw, lh, valida: true };
  }
  function tracarRota() {
    const { l, soma, parte } = rota, ate = soma.at(-1) * parte, p = []; let ponta = null;
    for (let i = 0; i < l.length; i++) { if (soma[i] <= ate) { p.push(tela(l[i])); continue; } const t = (ate - soma[i - 1]) / (soma[i] - soma[i - 1]); p.push(tela([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t])); break; }
    const linha = caminho(p); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(linha); g.strokeStyle = BARRO; g.lineWidth = 5; g.stroke(linha);
    ponta = p.at(-1); g.beginPath(); g.arc(ponta[0], ponta[1], 6, 0, 7); g.fillStyle = BARRO; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
  }
  function desenhar(agora) {
    quadro = 0; if (!aberto || !w || !h) return; let segue = false;
    if (voo) { voo.t0 ??= agora; const t = entre((agora - voo.t0) / 450, 0, 1), k = suave(t), { de, ate } = voo; v = { s: de.s * (ate.s / de.s) ** k, x: de.x + (ate.x - de.x) * k, y: de.y + (ate.y - de.y) * k }; if (t < 1) segue = true; else { v = ate; voo = null; if (camada) camada.valida = false; } }
    if (rota && rota.parte < 1) { rota.t0 ??= agora; rota.parte = entre((agora - rota.t0) / 700, 0, 1); if (rota.parte < 1) segue = true; else canvas.dataset.rota = rota.id; }
    alfinetes = aoArrumar(tela, w, h);
    let r = camada ? v.s / camada.s : 1, ex = 0, ey = 0; const onde = () => { ex = (camada.x - v.x) * v.s + w / 2 - camada.lw * r / 2; ey = (camada.y - v.y) * v.s + h / 2 - camada.lh * r / 2; };
    if (camada) onde();
    const cobre = camada && ex <= 0.5 && ey <= 0.5 && ex + camada.lw * r >= w - 0.5 && ey + camada.lh * r >= h - 0.5;
    if (!cobre || !camada.valida || r > 1.8) { pintarCamada(); r = 1; onde(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = r !== 1; g.drawImage(camada.tela, Math.round(ex * dpr), Math.round(ey * dpr), Math.round(camada.lw * r * dpr), Math.round(camada.lh * r * dpr)); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [cx, cy] = tela([0, 0]); g.fillStyle = 'rgba(176,69,36,.16)'; g.strokeStyle = 'rgba(176,69,36,.7)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx, cy, 24, 24 * ACHATA, 0, 0, 7); g.fill(); g.stroke();
    if (rota) tracarRota();
    for (const { de, ate, forte } of alfinetes.ligacoes) { g.strokeStyle = g.fillStyle = forte ? BARRO : VERDE; g.lineWidth = 2; g.beginPath(); g.moveTo(...de); g.lineTo(...ate); g.stroke(); g.beginPath(); g.arc(...ate, 4.5, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
    if (segue) pedir(); else if (r !== 1) { clearTimeout(nitido); nitido = setTimeout(() => { if (camada) camada.valida = false; pedir(); }, 130); } // depois de aproximar, refaz a imagem no tamanho certo
  }
  const pedir = () => { if (aberto && !quadro) quadro = requestAnimationFrame(desenhar); };
  const medir = () => { const nw = palco.clientWidth, nh = palco.clientHeight, nd = Math.min(2, devicePixelRatio || 1); if (!nw || !nh || (nw === w && nh === h && nd === dpr)) return false; w = nw; h = nh; dpr = nd; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); if (camada) camada.valida = false; pedir(); return true; };
  const irPara = (n, seco) => { n = limitar(n); clearTimeout(nitido); if (seco || calmo()) { voo = null; v = n; if (camada) camada.valida = false; } else voo = { de: { ...v }, ate: n }; pedir(); };
  const mover = (dx, dy) => { voo = null; v = limitar({ s: v.s, x: v.x - dx / v.s, y: v.y - dy / v.s }); pedir(); };
  const ancorar = (de, fator, x, y) => { const s = limitar({ ...de, s: de.s * fator }).s, k = 1 / de.s - 1 / s; return { s, x: de.x + (x - w / 2) * k, y: de.y + (y - h / 2) * k }; };
  const aproximar = (fator, x, y) => { v = limitar(ancorar(v, fator, x, y)); voo = null; pedir(); };
  function enquadrar(pontos, seco) {
    const p = pontos.map(plano), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const m = h < 230 ? { e: 40, d: 40, c: 84, b: 44 } : w < 560 ? { e: 48, d: 100, c: 64, b: 46 } : { e: 90, d: 130, c: 90, b: 70 }, s = Math.min((w - m.e - m.d) / Math.max(x1 - x0, 1), (h - m.c - m.b) / Math.max(y1 - y0, 1), 2.4);
    irPara({ s, x: (x0 + x1) / 2 + (m.d - m.e) / 2 / s, y: (y0 + y1) / 2 + (m.b - m.c) / 2 / s }, seco);
  }

  // ---------- arrastar, roda e pinça. O dedo pode começar em cima de um alfinete: só vira arrasto depois de andar um pouco
  const dedos = new Map(); let arrastou = false; const local = (e) => { const r = palco.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  palco.addEventListener('pointerdown', (e) => { if (e.target.closest('.fixo') || (e.pointerType === 'mouse' && e.button)) return; if (!dedos.size) arrastou = false; dedos.set(e.pointerId, local(e)); if (dedos.size === 2) { arrastou = true; for (const id of dedos.keys()) palco.setPointerCapture(id); } });
  palco.addEventListener('pointermove', (e) => {
    const antes = dedos.get(e.pointerId); if (!antes) return; const p = local(e);
    if (dedos.size === 1) { if (!arrastou) { if (Math.hypot(p[0] - antes[0], p[1] - antes[1]) < 5) return; arrastou = true; palco.setPointerCapture(e.pointerId); palco.classList.add('arrastando'); } mover(p[0] - antes[0], p[1] - antes[1]); }
    else if (dedos.size === 2) { const o = [...dedos].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(antes[0] - o[0], antes[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]); mover((p[0] - antes[0]) / 2, (p[1] - antes[1]) / 2); if (d0 > 8 && d1 > 8) aproximar(d1 / d0, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2); }
    dedos.set(e.pointerId, p);
  });
  const soltar = (e) => { dedos.delete(e.pointerId); if (!dedos.size) palco.classList.remove('arrastando'); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) palco.addEventListener(t, soltar);
  palco.addEventListener('pointerleave', (e) => { if (!palco.hasPointerCapture(e.pointerId)) soltar(e); });
  palco.addEventListener('click', (e) => { if (arrastou && !e.target.closest('.fixo')) { e.stopPropagation(); e.preventDefault(); } if (e.detail) arrastou = false; }, true);
  palco.addEventListener('wheel', (e) => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1); aproximar(Math.exp(-entre(d, -240, 240) * (e.ctrlKey ? 0.01 : 0.0018)), ...local(e)); }, { passive: false });
  canvas.addEventListener('keydown', (e) => { const p = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key]; if (p) { e.preventDefault(); mover(...p); } else if (e.key === '+' || e.key === '=') botao(1.5); else if (e.key === '-') botao(1 / 1.5); });
  const botao = (fator) => irPara(ancorar(voo?.ate ?? v, fator, w / 2, h / 2));
  const olho = new ResizeObserver(() => medir());
  canvas.dataset.rota = '';
  return {
    enquadrar, botao, refazer() { if (camada) camada.valida = false; pedir(); },
    rota(lugar) { canvas.dataset.rota = ''; rota = null; if (lugar) { const l = lugar.rota.map(plano), soma = [0]; for (let i = 1; i < l.length; i++) soma.push(soma[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); rota = { id: lugar.id, l, soma, parte: calmo() ? 1 : 0 }; if (rota.parte) canvas.dataset.rota = rota.id; } pedir(); },
    abrir() { if (aberto) return false; aberto = true; olho.observe(palco); medir(); pedir(); return true; },
    // o que estava em movimento termina na hora, para a volta não encontrar um caminho pela metade
    fechar() { aberto = false; cancelAnimationFrame(quadro); quadro = 0; clearTimeout(nitido); olho.disconnect(); dedos.clear(); arrastou = false; palco.classList.remove('arrastando'); if (voo) { v = voo.ate; voo = null; } if (camada) camada.valida = false; if (rota && rota.parte < 1) { rota.parte = 1; canvas.dataset.rota = rota.id; } },
  };
}

// Posições possíveis de um alfinete em volta do seu ponto, da mais natural (logo acima) à mais distante.
const VAGAS = []; for (let dy = -132; dy <= 132; dy += 12) for (let dx = -156; dx <= 156; dx += 12) if (Math.abs(dy) >= 36 || Math.abs(dx) >= 36) VAGAS.push([dx, dy, Math.hypot(dx, dy + 36) + (dy > 0 ? 14 : 0)]); VAGAS.sort((a, b) => a[2] - b[2]);
// Escolhe a vaga que não cobre outro alfinete nem um botão; cobrir um ponto ou a rota é permitido, mas custa. Devolve null se não couber ou se passar do limite de custo.
function encaixar(ax, ay, larg, alto, caixas, pontos, w, h, limite) {
  let melhor = null, menor = limite;
  for (const [dx, dy, longe] of VAGAS) {
    if (longe >= menor) break; const x0 = ax + dx - larg / 2, y0 = ay + dy - alto / 2, x1 = x0 + larg, y1 = y0 + alto;
    if (x0 < 4 || y0 < 4 || x1 > w - 4 || y1 > h - 4 || caixas.some((c) => x0 < c[0] + c[2] + 4 && x1 > c[0] - 4 && y0 < c[1] + c[3] + 4 && y1 > c[1] - 4)) continue;
    let custo = longe; for (const [x, y, peso] of pontos) if (x > x0 - 5 && x < x1 + 5 && y > y0 - 5 && y < y1 + 5) custo += peso;
    if (custo < menor) { menor = custo; melhor = [ax + dx, ay + dy]; }
  }
  return melhor;
}

export function montar(el, ctx) {
  const { bairro, estado, minutos } = ctx, lugares = [...bairro.lugares].sort((a, b) => a.metros - b.metros), porId = new Map(lugares.map((l) => [l.id, l])), [lat, lon] = bairro.centro;
  const tipos = Object.keys(TIPOS).filter((t) => lugares.some((l) => l.tipo === t)), primeiro = (t) => lugares.find((l) => l.tipo === t), emMin = (l) => `${minutos(l.metros)} min`;
  let filtro = null, escolhido = null, visto = false, botaoRotina = null;

  // lojas de mesmo nome só se distinguem pela rua: a mais próxima com nome, se estiver a até 25 m. É "perto de", não o endereço
  function ruaPerto([x, z]) {
    let nome = null, menor = 25; for (const r of bairro.ruas) if (r.nome) for (let i = 1; i < r.l.length; i++) { const [a, b] = [r.l[i - 1], r.l[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = entre(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); if (d < menor) { menor = d; nome = r.nome; } }
    return nome && `perto ${/^(Rua|Avenida|Praça|Alameda|Travessa|Rodovia|Estrada|Ladeira|Vila)\b/.test(nome) ? 'da' : 'de'} ${nome}`;
  }
  const descricao = new Map(lugares.map((l) => { const rua = lugares.some((o) => o !== l && o.nome === l.nome && o.tipo === l.tipo) && ruaPerto(l.em), tipo = TIPOS[l.tipo]?.[1] ?? 'Lugar'; return [l.id, rua ? `${tipo}, ${rua}` : tipo]; }));

  // ---------- palco
  const canvas = criar('canvas', { role: 'img', tabindex: '0', 'aria-label': 'Mapa do bairro em volta do endereço. Os mesmos lugares estão na lista.' }), camadaPinos = criar('div', { classe: 'pinos' });
  const casa = criar('div', { classe: 'pino casa' }, icone(CASA), criar('span', { texto: 'O imóvel' })); camadaPinos.append(casa);
  const controles = criar('div', { classe: 'controles fixo' },
    criar('button', { type: 'button', 'aria-label': 'Aproximar o mapa', title: 'Aproximar', aoClicar: () => mapa.botao(1.6) }, icone(MAIS)), criar('button', { type: 'button', 'aria-label': 'Afastar o mapa', title: 'Afastar', aoClicar: () => mapa.botao(1 / 1.6) }, icone(MENOS)),
    criar('button', { type: 'button', 'aria-label': 'Voltar ao endereço', title: 'Voltar ao endereço', aoClicar: () => inicio() }, icone(CASA)));
  const credito = criar('p', { classe: 'credito fixo' }, criar('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener', texto: '© colaboradores do OpenStreetMap' }), criar('span', {}, criar('span', { classe: 'dados-de', texto: 'dados de ' }), bairro.consulta.split('-').reverse().join('/')));
  const palco = criar('div', { classe: 'palco' }, canvas, camadaPinos, controles, credito);
  const pinos = new Map(lugares.map((l) => {
    const nome = criar('span', { classe: 'nome', texto: l.nome }), b = criar('button', { type: 'button', classe: 'pino', 'data-pino': l.id, 'aria-label': `${l.nome}, ${descricao.get(l.id)}, ${emMin(l)} a pé`, title: `${l.nome}, ${emMin(l)} a pé`, hidden: '', aoClicar: () => escolher(l.id) }, icone(TIPOS[l.tipo]?.[2] ?? CASA), nome, criar('span', { classe: 'min', texto: emMin(l) }));
    camadaPinos.append(b); return [l.id, { b, ponto: plano(l.em), l, larg: 0 }];
  }));

  // ---------- lateral
  const proximos = ['metro', 'mercado', 'padaria', 'farmacia', 'escola'].map((t) => primeiro(t)).filter(Boolean).sort((a, b) => a.metros - b.metros).slice(0, 2);
  const [um, dois] = proximos, dito = (l) => TIPOS[l.tipo][0], titulo = !um ? 'O que há por perto' : !dois ? `${dito(um)} a ${emMin(um)} a pé` : emMin(um) === emMin(dois) ? `${dito(um)} e ${dito(dois).toLowerCase()} a ${emMin(um)} a pé` : `${dito(um)} a ${emMin(um)} e ${dito(dois).toLowerCase()} a ${emMin(dois)} a pé`;
  const rotina = criar('p', { classe: 'rotina', role: 'status' }), falta = criar('p', { classe: 'fraco falta', hidden: '' }), ficha = criar('article', { classe: 'ficha-lugar', 'data-ficha': '', 'aria-label': 'Lugar escolhido', hidden: '' }), lista = criar('ul', { classe: 'lista-lugares' });
  const filtros = criar('div', { classe: 'filtros', role: 'group', 'aria-label': 'Mostrar só um tipo de lugar' }, ...tipos.map((t) => criar('button', { type: 'button', 'data-tipo': t, 'aria-pressed': 'false', aoClicar: () => filtrar(filtro === t ? null : t) }, icone(TIPOS[t][2]), criar('span', { texto: TIPOS[t][0] }))));
  const nomeLista = criar('h3'), todos = criar('button', { type: 'button', classe: 'discreto', texto: 'Mostrar todos', hidden: '', aoClicar: () => filtrar(null) });
  const lateral = criar('div', { classe: 'lateral' }, criar('div', { classe: 'abertura' }, criar('h2', { texto: titulo }), rotina, falta), filtros, ficha, criar('div', { classe: 'topo-lista' }, nomeLista, todos), criar('p', { classe: 'fraco', texto: 'Tempo aproximado, a 80 m por minuto, sem contar ladeiras e semáforos.' }), lista);
  const itens = new Map(lugares.map((l) => {
    const marca = criar('span', { classe: 'marca', texto: 'Na sua rotina', hidden: '' }), b = criar('button', { type: 'button', 'data-lugar': l.id, aoClicar: () => escolher(l.id) }, icone(TIPOS[l.tipo]?.[2] ?? CASA), criar('span', { classe: 'quem' }, criar('strong', { texto: l.nome }), criar('small', { texto: descricao.get(l.id) }), marca), criar('span', { classe: 'quanto' }, criar('strong', { texto: emMin(l) }), criar('small', { texto: `${l.metros} m` })));
    const li = criar('li', {}, b); lista.append(li); return [l.id, { li, b, marca }];
  }));
  el.append(criar('div', { classe: 'dividido bairro' }, lateral, palco));

  // ---------- alfinetes: sem filtro, o mais perto de cada tipo e o que é da rotina, se couber sem amontoar; com um lugar escolhido, só ele
  const aVista = (l) => l.id === escolhido || (filtro ? l.tipo === filtro : !escolhido && (estado.rotina.includes(l.id) || primeiro(l.tipo) === l));
  let fixos = [], larguraCasa = 0, trajeto = [];
  function medirPinos() { palco.classList.toggle('compacto', !filtro && palco.clientWidth < 560); palco.classList.toggle('baixo', palco.clientHeight < 230); // no celular, sem filtro, só o ícone: assim cabe um de cada tipo
    larguraCasa = casa.offsetWidth; for (const p of pinos.values()) p.larg = p.b.hidden ? 0 : p.b.offsetWidth; const r = palco.getBoundingClientRect(); fixos = [controles, credito].map((e) => { const q = e.getBoundingClientRect(); return [q.left - r.left, q.top - r.top, q.width, q.height]; }); }
  function arrumar(tela, w, h) {
    const fora = [];
    const [cx, cy] = tela([0, 0]), dentro = (x, y) => x > 0 && y > 0 && x < w && y < h, altura = 42, ligacoes = [], caixas = fixos.map((f) => [...f]), rota = trajeto.map(tela).filter(([x, y]) => dentro(x, y));
    const por = (b, x, y, larg) => { b.style.transform = `translate(${Math.round(x - larg / 2)}px,${Math.round(y - altura / 2)}px)`; caixas.push([x - larg / 2, y - altura / 2, larg, altura]); };
    const casaVista = dentro(cx, cy); casa.style.visibility = casaVista ? '' : 'hidden'; if (casaVista) { const [x, y] = encaixar(cx, cy, larguraCasa, altura, caixas, [[cx, cy, 60]], w, h, Infinity) ?? [cx, cy - 40]; por(casa, x, y, larguraCasa); ligacoes.push({ de: [x, y], ate: [cx, cy], forte: true }); }
    const vivos = []; for (const p of pinos.values()) { if (p.b.hidden) continue; const [x, y] = tela(p.ponto); if (dentro(x, y)) vivos.push({ p, x, y }); else p.b.style.visibility = 'hidden'; }
    vivos.sort((a, b) => (b.p.l.id === escolhido) - (a.p.l.id === escolhido)); // o escolhido pega o lugar primeiro; os outros, do mais perto ao mais longe
    const pontos = [[cx, cy, 60], ...vivos.map((m) => [m.x, m.y, 40]), ...rota.map(([x, y]) => [x, y, 7])];
    for (const { p, x, y } of vivos) { const vaga = encaixar(x, y, p.larg, altura, caixas, pontos, w, h, filtro || p.l.id === escolhido ? Infinity : 125), forte = p.l.id === escolhido; p.b.style.visibility = vaga ? '' : 'hidden'; if (vaga) por(p.b, ...vaga, p.larg); if (vaga || filtro) ligacoes.push({ de: vaga ?? [x, y], ate: [x, y], forte }); if (!vaga) fora.push(filtro ? p.l.nome : TIPOS[p.l.tipo][0].toLowerCase()); }
    const nota = fora.length ? `Sem espaço no mapa para ${[...new Set(fora)].join(', ').replace(/, ([^,]*)$/, ' e $1')}. Aproxime ou use a lista.` : ''; if (falta.textContent !== nota) { falta.textContent = nota; falta.hidden = !nota; }
    for (const [x, y] of rota) caixas.push([x - 2, y - 2, 4, 4]); // nome de rua também não fica embaixo da rota
    return { ligacoes, caixas };
  }
  const mapa = criarMapa(palco, canvas, bairro, { aoArrumar: arrumar });

  function atualizar() {
    for (const l of lugares) { const { li, b, marca } = itens.get(l.id), p = pinos.get(l.id).b, eu = l.id === escolhido; li.hidden = Boolean(filtro && l.tipo !== filtro); marca.hidden = !estado.rotina.includes(l.id); if (eu) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); p.hidden = !aVista(l); p.classList.toggle('escolhido', eu); }
    for (const b of filtros.children) b.setAttribute('aria-pressed', String(b.dataset.tipo === filtro));
    nomeLista.textContent = filtro ? `${TIPOS[filtro][0]} por perto` : 'Do mais perto ao mais longe'; todos.hidden = !filtro;
    const meus = estado.rotina.map((id) => porId.get(id)).filter(Boolean).sort((a, b) => a.metros - b.metros), longe = meus.at(-1);
    rotina.textContent = !meus.length ? 'Escolha um lugar para ver o caminho e guarde os que fazem parte da sua rotina.' : meus.length === 1 ? `1 lugar da sua rotina, a ${emMin(longe)} a pé: ${longe.nome}.` : `${meus.length} lugares da sua rotina, todos a até ${emMin(longe)} a pé. O mais longe é ${longe.nome}.`;
    if (botaoRotina) { const sim = estado.rotina.includes(escolhido); botaoRotina.setAttribute('aria-pressed', String(sim)); botaoRotina.textContent = sim ? 'Na minha rotina' : 'Guardar na minha rotina'; }
    medirPinos(); mapa.refazer();
  }
  function preencher(l) {
    const linha = (rotulo, ...v) => criar('div', {}, criar('dt', { texto: rotulo }), criar('dd', {}, ...v)), dados = criar('dl'), fora = (href, texto, extra = {}) => criar('a', { href, target: '_blank', rel: 'noopener', texto, ...extra });
    const horas = l.horario && traduzirHorario(l.horario); dados.append(linha('Horário', ...(horas ? horas.map((t) => criar('span', { texto: t })) : [criar('span', { texto: l.horario ? `${l.horario} (como está no OpenStreetMap)` : 'Não informado. Confira no Google Maps.' })])));
    if (REDES[l.rede]) dados.append(linha('Rede', criar('span', { texto: REDES[l.rede] })));
    if (l.fone) { const n = l.fone.replace(/[^\d+]/g, ''); dados.append(linha('Telefone', n.length > 7 ? criar('a', { href: `tel:${n}`, texto: l.fone }) : criar('span', { texto: l.fone }))); }
    let site = null; try { site = new URL(l.site); } catch { /* sem site, ou endereço quebrado */ }
    if (site && /^https?:$/.test(site.protocol)) dados.append(linha('Site', fora(site.href, /(^|\.)wikipedia\.org$/.test(site.hostname) ? 'Página na Wikipédia' : site.hostname.replace(/^www\./, ''))));
    const ponto = `${l.lat},${l.lon}`, nome = criar('h3', { texto: l.nome, tabindex: '-1' }); botaoRotina = criar('button', { type: 'button', classe: 'largo', 'data-rotina': l.id, aoClicar: () => { const tem = estado.rotina.includes(l.id); ctx.mudar({ rotina: tem ? estado.rotina.filter((i) => i !== l.id) : [...estado.rotina, l.id] }); } });
    ficha.replaceChildren(
      criar('div', { classe: 'topo-ficha' }, criar('div', {}, nome, criar('p', { classe: 'fraco', texto: descricao.get(l.id) })), criar('button', { type: 'button', classe: 'discreto', 'aria-label': 'Fechar a ficha', title: 'Fechar', aoClicar: () => { const volta = itens.get(l.id).b; largar(); reenquadrar(); volta.focus({ preventScroll: true }); } }, icone(FECHAR))),
      criar('p', { classe: 'distancia' }, criar('strong', { texto: `aprox. ${emMin(l)} a pé` }), criar('span', { texto: `${l.metros} m de caminhada` })), botaoRotina, dados,
      criar('div', { classe: 'links' }, fora(`https://www.google.com/maps/dir/?api=1&origin=${lat},${lon}&destination=${ponto}&travelmode=walking`, 'Rota no Google Maps', { classe: 'botao', 'data-google': 'rota' }), fora(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ponto}`, 'Ver a rua', { classe: 'botao', 'data-google': 'rua' })));
    ficha.hidden = false; return nome;
  }
  const largar = () => { escolhido = null; trajeto = []; botaoRotina = null; ficha.hidden = true; ficha.replaceChildren(); mapa.rota(null); atualizar(); };
  function escolher(id) {
    const l = porId.get(id); if (!l) return; if (filtro && l.tipo !== filtro) filtro = null; escolhido = id; trajeto = salpicar(l.rota); const nome = preencher(l); atualizar(); mapa.enquadrar([[0, 0], ...l.rota]); mapa.rota(l); // a rota inteira cabe, mesmo quando dá a volta
    const alto = ficha.offsetTop - lateral.offsetTop; if (matchMedia('(max-width:760px)').matches || alto < lateral.scrollTop || alto + 200 > lateral.scrollTop + lateral.clientHeight) lateral.scrollTop = alto - 12; nome.focus({ preventScroll: true });
  }
  function filtrar(t) { filtro = t; if (escolhido) largar(); else atualizar(); reenquadrar(); }
  // enquadramento de partida: o endereço e o mais perto de cada tipo
  const inicio = (seco) => mapa.enquadrar([[0, 0], [-170, -120], [170, 120], ...tipos.map(primeiro).map((l) => l.em)], seco);
  const reenquadrar = () => (filtro ? mapa.enquadrar([[0, 0], ...lugares.filter((l) => l.tipo === filtro).map((l) => l.em)]) : inicio());
  ctx.aoMudar(atualizar);

  return {
    abrir(alvo) { if (mapa.abrir()) { medirPinos(); mapa.refazer(); } if (!visto) { visto = true; atualizar(); inicio(true); } if (alvo !== undefined) escolher(alvo); },
    fechar() { mapa.fechar(); },
  };
}
