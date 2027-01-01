import { linkDaVista } from './links.js';

export function criarGaleria(ctx) {
  const janela = document.createElement('dialog');
  janela.className = 'galeria';
  janela.setAttribute('aria-label', 'Galeria do apartamento');
  janela.innerHTML = `
    <div class="gl-topo">
      <div><h2 aria-live="polite">Galeria</h2><p class="fraco"></p></div>
      <button class="gl-voltar" autofocus>Voltar ao 3D</button>
    </div>
    <div class="gl-quadro">
      <button class="gl-zoom" aria-label="Ampliar foto" disabled><img hidden alt=""></button>
      <span role="status"></span>
      <button class="gl-ant" aria-label="Foto anterior">‹</button>
      <button class="gl-prox" aria-label="Próxima foto">›</button>
    </div>
    <div class="gl-lista" role="group" aria-label="Fotos por ambiente"></div>
    <div class="gl-acoes">
      <input readonly hidden aria-label="Link para copiar">
      <button class="gl-copiar">Copiar link</button>
      <button class="principal">Prévia do contato</button>
    </div>`;
  document.body.append(janela);
  const $ = s => janela.querySelector(s);
  const lista = $('.gl-lista'), foto = $('img'), zoom = $('.gl-zoom'), aviso = $('[role=status]');
  const copiar = $('.gl-copiar'), campo = $('input'), contato = $('.principal');
  let sessao, tour, atual, vistas, hora, origem, erro;
  const link = () => linkDaVista(ctx, atual.id, hora);
  function ampliar(sim) {
    janela.classList.toggle('ampliada', sim);
    centralizar();
    zoom.setAttribute('aria-label', sim ? 'Reduzir foto' : 'Ampliar foto');
  }
  function centralizar() {
    zoom.scrollLeft = (zoom.scrollWidth - zoom.clientWidth) / 2;
  }
  foto.onload = centralizar;
  new ResizeObserver(centralizar).observe(zoom);
  function mostrar() {
    aviso.textContent = atual.url ? '' : atual.erro || erro || 'Preparando foto…';
    foto.hidden = zoom.disabled = !atual.url;
    if (atual.url) foto.src = atual.url;
    foto.alt = atual.nome;
  }
  function escolher(v) {
    atual = v;
    campo.hidden = true;
    copiar.textContent = 'Copiar link';
    $('h2').textContent = v.nome;
    $('.fraco').textContent = [origem, ctx.estado.andar && ctx.estado.andar + 'º andar', hora].filter(Boolean).join(' · ');
    for (const item of vistas) item.botao.setAttribute('aria-pressed', String(item === v));
    v.botao.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    mostrar();
  }
  function mover(delta) {
    if (atual) escolher(vistas[(vistas.indexOf(atual) + delta + vistas.length) % vistas.length]);
  }
  $('.gl-ant').onclick = () => mover(-1);
  $('.gl-prox').onclick = () => mover(1);
  zoom.onclick = () => ampliar(!janela.classList.contains('ampliada'));
  janela.onkeydown = e => {
    if (e.target === campo) return;
    if (e.key === 'ArrowLeft') mover(-1);
    if (e.key === 'ArrowRight') mover(1);
  };
  janela.oncancel = e => {
    e.preventDefault();
    if (janela.classList.contains('ampliada')) ampliar(false);
    else fechar();
  };
  $('.gl-voltar').onclick = fechar;
  contato.onclick = () => ctx.contato({ nome: atual.nome, hora, origem, link: link() });
  copiar.onclick = async () => {
    const url = link();
    try {
      await navigator.clipboard.writeText(url);
      if (atual && link() === url) copiar.textContent = 'Copiado';
    } catch {
      if (!atual || link() !== url) return;
      campo.value = url;
      campo.hidden = false;
      campo.select();
    }
  };
  function fechar() {
    if (!janela.open) return;
    sessao.abort();
    tour.pausar(false);
    for (const v of vistas) if (v.url) URL.revokeObjectURL(v.url);
    atual = null;
    foto.removeAttribute('src');
    lista.replaceChildren();
    janela.close();
    tour.focar();
  }
  function abrir(t, id) {
    if (janela.open) return;
    tour = t;
    sessao = new AbortController();
    const { signal } = sessao;
    vistas = [];
    erro = '';
    ampliar(false);
    $('h2').textContent = 'Galeria';
    $('.fraco').textContent = '';
    aviso.textContent = 'Preparando galeria…';
    campo.hidden = foto.hidden = zoom.disabled = copiar.disabled = contato.disabled = true;
    janela.showModal();
    tour.fotografarGaleria(signal, (itens, momento, procedencia) => {
      origem = procedencia;
      vistas = itens;
      hora = momento;
      for (const v of vistas) {
        const b = v.botao = document.createElement('button');
        v.mini = document.createElement('img');
        v.mini.alt = '';
        b.append(v.mini, v.nome);
        b.onclick = () => escolher(v);
        lista.append(b);
      }
      escolher(vistas.find(v => v.id === id) ?? vistas[0]);
      copiar.disabled = contato.disabled = false;
      const falta = v => !v.url && !v.erro;
      return () => falta(atual) ? atual : vistas.find(falta);
    }, (v, blob) => {
      v.mini.src = v.url = URL.createObjectURL(blob);
      if (atual === v) mostrar();
    }, (v, e) => {
      v.erro = e.message;
      if (atual === v) mostrar();
    }).catch(e => {
      if (signal.aborted) return;
      erro = e.message;
      if (!atual?.url) aviso.textContent = erro;
    });
  }
  return { abrir, fechar, get aberta() { return janela.open; } };
}
