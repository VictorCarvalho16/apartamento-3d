// Mostra os arquivos .md desta pasta. O endereço é #documento ou #documento/titulo.
const $ = (s) => document.querySelector(s), corpo = $('#conteudo'), sumario = $('#sumario'), menu = $('#menu'), botao = $('#abrir');
const PAGINAS = [...menu.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)), textos = new Map();
const limpo = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ancora = (t) => t.toLowerCase().replace(/[`*()]/g, '').trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');

// link para outro .md vira troca de página; o resto continua como está
function destino(url, atual) {
  const m = /^([\w-]+)\.md(?:#(.+))?$/.exec(url); if (m && PAGINAS.includes(m[1])) return `#${m[1]}${m[2] ? `/${m[2]}` : ''}`;
  if (url.startsWith('#')) return `#${atual}/${url.slice(1)}`; return /^(https?:|\.{0,2}\/|[\w-]+\.)/.test(url) ? url : '#';
}
function linha(t, atual) { // código primeiro, para nada dentro dele ser interpretado
  const cod = []; t = t.replace(/`([^`]+)`/g, (_, c) => `\u0000${cod.push(`<code>${limpo(c)}</code>`) - 1}\u0000`); t = limpo(t);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => `<a href="${destino(u, atual)}">${a}</a>`).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])(https?:\/\/[^\s<)]*[^\s<).,;:])/g, '$1<a href="$2">$2</a>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => cod[i]);
}
export function html(md, atual) {
  const L = md.split('\n'), out = [], usados = new Map(); let i = 0; const celulas = (s) => s.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => linha(c.trim().replaceAll('\\|', '|'), atual));
  while (i < L.length) {
    const s = L[i]; let m;
    if (!s.trim()) { i++; continue; }
    if ((m = /^```/.exec(s))) { const c = []; while (++i < L.length && !L[i].startsWith('```')) c.push(L[i]); i++; out.push(`<div class="codigo"><button class="copiar">Copiar</button><pre tabindex="0"><code>${limpo(c.join('\n'))}</code></pre></div>`); continue; }
    if ((m = /^(#{1,4})\s+(.+)/.exec(s))) { let id = ancora(m[2]); const n = usados.get(id) ?? 0; usados.set(id, n + 1); if (n) id += `-${n}`; out.push(`<h${m[1].length} id="${limpo(id)}">${linha(m[2], atual)}</h${m[1].length}>`); i++; continue; }
    if (s.startsWith('|') && /^\|[\s:|-]+$/.test(L[i + 1] ?? '')) { const h = celulas(s); i += 2; const r = []; while (L[i]?.startsWith('|')) r.push(celulas(L[i++])); out.push(`<div class="tabela" tabindex="0"><table><thead><tr>${h.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${r.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue; }
    if ((m = /^(\d+\.|-)\s/.exec(s))) { const tag = m[1] === '-' ? 'ul' : 'ol', re = tag === 'ul' ? /^-\s+/ : /^\d+\.\s+/, it = []; while (i < L.length && (re.test(L[i]) || /^\s{2,}\S/.test(L[i]))) { if (re.test(L[i])) it.push(L[i].replace(re, '')); else it[it.length - 1] += ` ${L[i].trim()}`; i++; } out.push(`<${tag}>${it.map((t) => `<li>${linha(t, atual)}</li>`).join('')}</${tag}>`); continue; }
    const p = [s]; while (++i < L.length && L[i].trim() && !/^(#{1,4}\s|```|\||-\s|\d+\.\s)/.test(L[i])) p.push(L[i]); out.push(`<p>${linha(p.join(' '), atual)}</p>`);
  }
  return out.join('\n');
}

const fechar = () => { menu.classList.remove('aberto'); botao.setAttribute('aria-expanded', 'false'); };
let pagina = null, vez = 0;
async function abrir() {
  const [nome, titulo] = decodeURIComponent(location.hash.slice(1)).split('/'); if (location.hash === '#conteudo') return; const alvo = PAGINAS.includes(nome) ? nome : 'inicio', minha = ++vez; fechar();
  if (alvo !== pagina) {
    try { if (!textos.has(alvo)) { const r = await fetch(`${alvo}.md`); if (!r.ok) throw new Error(r.status); textos.set(alvo, await r.text()); } } catch { if (minha === vez) corpo.innerHTML = `<h1>Não consegui abrir esta página</h1><p>Verifique a conexão e recarregue, ou abra o arquivo <a href="${alvo}.md">${alvo}.md</a>.</p>`; pagina = null; return; }
    if (minha !== vez) return; pagina = alvo; corpo.innerHTML = html(textos.get(alvo), alvo); montar(alvo); if (!titulo) scrollTo(0, 0);
  } else if (!titulo) scrollTo(0, 0);
  if (titulo) document.getElementById(titulo)?.scrollIntoView();
}
function montar(alvo) {
  const h1 = corpo.querySelector('h1'); document.title = `${h1.textContent} · Engine de interiores`;
  for (const a of menu.querySelectorAll('a')) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${alvo}`);
  const h2 = [...corpo.querySelectorAll('h2')]; sumario.innerHTML = h2.length > 1 ? `<p>Nesta página</p>${h2.map((h) => `<a href="#${alvo}/${h.id}">${limpo(h.textContent)}</a>`).join('')}` : '';
  h1.insertAdjacentHTML('afterend', `<p class="fonte"><a href="${alvo}.md">Ver em Markdown</a></p>`);
  if (alvo === 'catalogo') filtro();
}
// no catálogo: um campo para achar a peça sem rolar a lista inteira
function filtro() {
  const blocos = []; let grupo = null; for (const e of corpo.children) { if (e.tagName === 'H2') { grupo = { h: e, itens: [] }; blocos.push(grupo); } else if (e.tagName === 'H3') grupo?.itens.push([e]); else if (grupo?.itens.length) grupo.itens.at(-1).push(e); }
  const pecas = blocos.filter((b) => b.itens.length); pecas[0].h.insertAdjacentHTML('beforebegin', '<p class="busca"><label for="busca">Procurar peça</label><input id="busca" type="search" autocomplete="off"><span role="status" id="achados"></span></p>');
  const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  $('#busca').oninput = (e) => { const q = semAcento(e.target.value.trim()); let n = 0; for (const b of pecas) { let algum = false; for (const it of b.itens) { const ok = !q || semAcento(`${it[0].textContent} ${b.h.textContent}`).includes(q); n += ok; algum ||= ok; for (const x of it) x.hidden = !ok; } b.h.hidden = !algum; } $('#achados').textContent = q ? (n ? `${n} ${n === 1 ? 'peça' : 'peças'}` : 'Nenhuma peça com esse nome') : ''; };
}
corpo.addEventListener('click', async (e) => {
  const b = e.target.closest('.copiar'); if (!b) return; const t = b.nextElementSibling.textContent;
  try { await navigator.clipboard.writeText(t); b.textContent = 'Copiado'; } catch { getSelection().selectAllChildren(b.nextElementSibling); b.textContent = 'Selecionado'; } setTimeout(() => { b.textContent = 'Copiar'; }, 1600);
});
botao.onclick = () => botao.setAttribute('aria-expanded', String(menu.classList.toggle('aberto')));
addEventListener('hashchange', abrir); abrir();
