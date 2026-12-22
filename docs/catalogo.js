// Catálogo: um seletor por categoria, as fotos da categoria e a ficha da peça escolhida. Lê catalogo.json e as fotos de pecas/.
import { limpo } from './docs.js';

let dados = null, grupos = {}, ordem = [], atual = null, avisar = null;
const metros = (v) => String(v).replace('.', ',');
const valor = (v) => (v === null ? 'nenhum' : v === true ? 'sim' : v === false ? 'não' : typeof v === 'number' ? metros(v) : Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? `${mancha(v)}${v.map(metros).join(' · ')}` : Array.isArray(v) ? `${v.length} ${v.length === 1 ? 'item' : 'itens'}` : dados.cores[v] ? `${mancha(dados.cores[v])}${limpo(v)}` : limpo(typeof v === 'object' ? JSON.stringify(v) : v));
const mancha = (c) => `<i class="cor" style="background:rgb(${c.map((x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))).join()})"></i>`; // a paleta está em espaço linear
const aceita = (c) => (c.tipo === 'medida' ? `${metros(c.min)} a ${metros(c.max)} m` : c.tipo === 'numero' ? `${metros(c.min)} a ${metros(c.max)}` : c.tipo === 'cor' ? '<a href="#catalogo/cores">cor</a>' : c.tipo === 'liga' ? 'sim ou não' : limpo(Array.isArray(c.opcoes) ? c.opcoes.join(', ') : c.opcoes ? Object.entries(c.opcoes).map(([k, t]) => (k === t ? k : `${k} (${t})`)).join(', ') : c.item ?? 'lista'));
const foto = (k, alt) => `<img src="pecas/${k}.webp" width="640" height="480" alt="${alt}">`;
const APOIO = { chao: 'no chão', mesa: 'em cima de um móvel', parede: 'na parede', teto: 'no teto' };

function casca() {
  return `<h1>Catálogo de peças</h1><p class="fonte"><a href="catalogo.md">Ver em Markdown</a> · <a href="#moveis">Como usar as peças</a></p>
<div class="escolha"><label for="peca">Peça</label><select id="peca">${Object.entries(grupos).map(([g, l]) => `<optgroup label="${limpo(g)}">${l.map((k) => `<option value="${k}">${limpo(dados.pecas[k].nome)}</option>`).join('')}</optgroup>`).join('')}</select><button data-passo="-1">Anterior</button><button data-passo="1">Próxima</button></div>
<div class="tira" id="tira" role="group"></div><div id="ficha"></div>
<h2 id="cores">Cores</h2><p>Nomes aceitos em qualquer ajuste de cor. Também vale <code>[r, g, b]</code> de 0 a 1, em espaço linear.</p><ul class="paleta">${Object.entries(dados.cores).map(([k, c]) => `<li>${mancha(c)}<code>${k}</code></li>`).join('')}</ul>
<h2 id="materiais">Materiais</h2><p>${dados.materiais.map((m) => `<code>${m}</code>`).join(' ')}</p>`;
}
function ficha(k) {
  const p = dados.pecas[k], [l, f, a] = p.tamanho.map((v) => metros(v.toFixed(2)));
  const linhas = [['Nome na planta', `<code>${k}</code>`], ['Tamanho padrão', `${l} m de largura, ${f} m de profundidade, ${a} m de altura`], ['Fica', APOIO[p.apoio]], ['Posição contada', `pelo ${p.posicao}`], p.luz && ['Luz', 'acende e apaga'], p.tv && ['Tela', 'liga e desliga'], p.apoiaObjetos && ['Objetos', 'aceita outros em cima, com <code>base</code>'], p.giro && ['Giro', p.giro]].filter(Boolean);
  const ajustes = Object.entries(p.ajustes);
  return `<div class="ficha"><div class="foto">${foto(k, limpo(p.nome))}</div><div><h2 id="nome">${limpo(p.nome)}</h2><dl>${linhas.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></div></div>
<div class="tabela" tabindex="0"><table><thead><tr><th scope="col">Ajuste</th><th scope="col">O que é</th><th scope="col">Padrão</th><th scope="col">Aceita</th></tr></thead><tbody>${ajustes.map(([n, c]) => `<tr><td><code>${n}</code></td><td>${limpo(c.nome)}</td><td>${valor(c.padrao)}</td><td>${aceita(c)}</td></tr>`).join('')}</tbody></table></div>`;
}
function escolher(corpo, k) {
  const g = dados.pecas[k].grupo, tira = corpo.querySelector('#tira'), mudou = tira.dataset.grupo !== g; atual = k;
  if (mudou) { tira.dataset.grupo = g; tira.setAttribute('aria-label', `Peças de ${g}`); tira.innerHTML = grupos[g].map((t) => `<a href="#catalogo/${t}">${foto(t, '')}<span>${limpo(dados.pecas[t].nome)}</span></a>`).join(''); tira.scrollLeft = 0; }
  for (const a of tira.children) a.toggleAttribute('aria-current', a.getAttribute('href') === `#catalogo/${k}`);
  const a = tira.querySelector('[aria-current]'), x = a.offsetLeft - tira.offsetLeft; if (x < tira.scrollLeft || x + a.offsetWidth > tira.scrollLeft + tira.clientWidth) tira.scrollLeft = x - (tira.clientWidth - a.offsetWidth) / 2;
  corpo.querySelector('#peca').value = k; corpo.querySelector('#ficha').innerHTML = ficha(k);
}
export async function mostrar(corpo, alvo, nova, vale) {
  if (!dados) { const r = await fetch('catalogo.json'); if (!r.ok) throw new Error(r.status); const d = await r.json(); grupos = {}; for (const [k, p] of Object.entries(d.pecas)) (grupos[p.grupo] ??= []).push(k); ordem = Object.values(grupos).flat(); dados = d; }
  if (!vale()) return; const existe = Object.hasOwn(dados.pecas, alvo ?? '');
  if (nova) {
    corpo.innerHTML = casca(); corpo.querySelector('#peca').onchange = (e) => { location.hash = `catalogo/${e.target.value}`; };
    corpo.querySelector('.escolha').onclick = (e) => { const d = Number(e.target.dataset?.passo); if (d) location.hash = `catalogo/${ordem[(ordem.indexOf(atual) + d + ordem.length) % ordem.length]}`; };
    if (!avisar) corpo.addEventListener('error', avisar = (e) => { if (e.target.tagName === 'IMG') e.target.replaceWith(Object.assign(document.createElement('span'), { className: 'sem-foto', textContent: 'Sem foto' })); }, true);
  }
  if (existe || nova) escolher(corpo, existe ? alvo : atual ?? 'sofa'); else if (!alvo) escolher(corpo, atual);
  if (alvo === 'cores' || alvo === 'materiais') corpo.querySelector(`#${alvo}`).scrollIntoView();
}
