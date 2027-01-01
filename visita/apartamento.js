import { criarMapa } from './mapa.js';
import { ferramentas } from './ferramentas.js';
import { criarGaleria } from './galeria.js';
// Aba do apartamento: o 3D ocupa tudo e a visita põe por cima só os cômodos, o resumo, a dica e o convite para o bairro.
const DICA = 'visita-dica', novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };

export function montar(el, ctx) {
  const { imovel, estado } = ctx, palco = novo('div', 'ap-palco'), botoes = new Map();
  let tour = null, relogio = 0, aqui = null, pendente = ctx.compartilhada; // pendente: a vista do link, até ser mostrada

  const barra = novo('div', 'ap-comodos'); barra.setAttribute('role', 'group'); barra.setAttribute('aria-label', 'Cômodos');
  for (const c of imovel.comodos) { const b = novo('button', '', c.nome); b.type = 'button'; b.dataset.comodo = c.id; b.setAttribute('aria-label', `Ir para ${c.nome}`); b.onclick = (e) => { dispensar(); visitar(c, e.detail > 0); }; botoes.set(c.id, b); barra.append(b); }

  const resumo = novo('details', 'ap-resumo'), lista = novo('dl'), titulo = novo('summary'); const rotuloResumo = novo('span', '', 'Resumo'); rotuloResumo.append(novo('span', 'ap-complemento', ' do imóvel')); titulo.append(rotuloResumo); titulo.setAttribute('aria-label', 'Resumo do imóvel'); resumo.append(titulo, lista);
  // aberto por conta própria só onde sobra espaço; depois que a pessoa mexe, vale o que ela escolheu
  const largo = matchMedia('(min-width:1000px) and (min-height:560px)'); let escolheu = false; const ajustar = () => { if (!escolheu) resumo.open = largo.matches; }; titulo.addEventListener('click', () => { escolheu = true; }); largo.addEventListener('change', ajustar); ajustar();
  resumo.addEventListener('keydown', (e) => { if (e.key === 'Escape' && resumo.open && !largo.matches) { escolheu = true; resumo.open = false; titulo.focus(); } });
  for (const { rotulo, valor } of imovel.resumo) { const linha = novo('div'); linha.append(novo('dt', '', rotulo), novo('dd', '', valor)); lista.append(linha); }

  // cores do imóvel: a primeira opção de cada grupo é a da planta; as outras são trocas de cor sobre ela
  const grupos = imovel.acabamentos ?? [], cores = novo('details', 'ap-resumo ap-cores'), tituloCores = novo('summary', '', 'Cores'), painel = novo('div', 'ap-painel'), amostras = []; cores.append(tituloCores, painel); cores.hidden = !grupos.length;
  const opcaoDe = (g) => g.opcoes.find((o) => o.id === estado.acabamentos[g.id]) ?? g.opcoes[0], trocas = () => Object.assign({}, ...grupos.map((g) => opcaoDe(g).trocas));
  const marcarCores = () => { for (const [g, o, b] of amostras) b.setAttribute('aria-pressed', String(opcaoDe(g) === o)); };
  for (const g of grupos) {
    const caixa = novo('div', 'ap-opcoes'), nome = novo('p', '', g.nome); nome.id = `cores-${g.id}`; caixa.setAttribute('role', 'group'); caixa.setAttribute('aria-labelledby', nome.id); painel.append(nome, caixa);
    for (const o of g.opcoes) { const b = novo('button', '', o.nome), cor = novo('span', 'ap-amostra'); b.type = 'button'; b.dataset.acabamento = `${g.id}-${o.id}`; cor.style.background = o.amostra; b.prepend(cor); b.onclick = () => { ctx.mudar({ acabamentos: { ...estado.acabamentos, [g.id]: o.id } }); marcarCores(); tour?.pintar(trocas()); }; amostras.push([g, o, b]); caixa.append(b); }
  }
  painel.append(novo('p', 'ap-nota', 'Cores ilustrativas, com luz aproximada. Confirme as opções com o corretor.')); marcarCores();
  cores.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cores.open) { cores.open = false; tituloCores.focus(); } });
  // em tela estreita os dois painéis ocupam o mesmo lugar: abrir um fecha o outro
  cores.addEventListener('toggle', () => { if (cores.open && !largo.matches) resumo.open = false; medir(); }); resumo.addEventListener('toggle', () => { if (resumo.open && !largo.matches) cores.open = false; });

  const dica = novo('div', 'ap-recado'), entendi = novo('button', '', 'Entendi'); entendi.type = 'button';
  dica.append(novo('p', '', matchMedia('(pointer:coarse)').matches ? 'Ande com o analógico à esquerda. Para olhar em volta, arraste o lado direito da tela.' : 'Arraste para olhar em volta. Para andar, use W, A, S e D.'), entendi);
  let vista = false; try { vista = localStorage.getItem(DICA) === '1'; } catch { /* sem armazenamento: a dica volta na próxima visita */ }
  entendi.onclick = (e) => { vista = true; try { localStorage.setItem(DICA, '1'); } catch { /* idem */ } recados(); if (e.detail > 0) focar(); };

  const convite = novo('div', 'ap-recado'), volta = novo('button', 'principal', 'O que há em volta'); volta.type = 'button'; volta.onclick = () => ctx.ir('bairro');
  const dizer = novo('p'); convite.append(dizer, volta);
  const altura = () => (estado.andar === null ? null : ctx.alturaDoPiso(estado.andar)); // a paisagem acompanha o andar escolhido na aba do prédio

  const fotos = novo('button', 'ap-fotos', 'Galeria');
  fotos.disabled = true;
  const galeria = criarGaleria(ctx);
  fotos.onclick = () => galeria.abrir(tour, aqui?.id);
  const topo = novo('div', 'ap-topo'), avisos = novo('div', 'ap-recados'); avisos.append(convite, dica); topo.append(barra, fotos, cores, resumo, avisos); el.append(palco, topo);

  const controles = ferramentas(palco, avisos, imovel.pontos ?? [], id => opcaoDe(grupos.find(g => g.id === id)).nome);
  const mapa = criarMapa(topo, imovel.comodos, (c, foco) => { dispensar(); visitar(c, foco); }, controles.sair);
  // o 3D põe o zoom e o analógico abaixo do que a visita cobre em cada lado; o resumo aberto em tela estreita já desvia do zoom
  function medir() {
    const c = palco.getBoundingClientRect(); if (!c.width) return; let esquerda = 0, direita = 0;
    for (const e of [barra, titulo, lista, tituloCores, painel, convite, dica, fotos, controles.barra, mapa.mini]) { const r = e.getBoundingClientRect(); if (!r.height || !e.checkVisibility({ visibilityProperty: true })) continue; if (r.left < c.left + 150) esquerda = Math.max(esquerda, r.bottom - c.top); if (r.right > c.right - 64) direita = Math.max(direita, r.bottom - c.top); }
    tour?.reservar(esquerda, direita);
  }
  // cômodos que não couberam: a borda esmaece do lado em que há mais, e o selecionado continua inteiro à vista
  const beiras = () => { barra.classList.toggle('antes', barra.scrollLeft > 2); barra.classList.toggle('depois', barra.scrollLeft + barra.clientWidth < barra.scrollWidth - 2); };
  const centrar = () => { const b = aqui && botoes.get(aqui.id); if (b) barra.scrollTo({ left: b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2 }); beiras(); };
  barra.addEventListener('scroll', beiras, { passive: true }); resumo.addEventListener('toggle', medir);
  const olho = new ResizeObserver((l) => { if (l.some((x) => x.target === barra)) centrar(); medir(); }); for (const e of [palco, barra, titulo, lista, tituloCores, painel, convite, dica, fotos, controles.barra, mapa.mini]) olho.observe(e);

  // as teclas de andar só chegam ao 3D com o foco nele; quem usa os botões pelo teclado continua neles
  const focar = () => tour?.focar();
  let origem;
  function recados() {
    origem = tour?.casa?.origemVista ?? 'Vista ilustrativa · simulação';
    const [tipo, ...detalhes] = origem.split(' · ');
    dizer.textContent = estado.andar === null ? 'Esta vista é ilustrativa. O mapa mostra o bairro de verdade.'
      : [tipo + ' do ' + estado.andar + 'º andar', ...detalhes].join(' · ');
    const fora = !!aqui && !!zonaDe(aqui)?.externo;
    convite.hidden = !fora;
    dica.hidden = fora || vista;
  }
  const zonaDe = (c) => tour?.casa?.dados.zones.find((z) => z.id === c.comodo);

  function marcar(c) {
    if (c === aqui) return; aqui = c;
    for (const [id, b] of botoes) if (id === c.id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    centrar();
    if (!estado.comodos.includes(c.id)) ctx.mudar({ comodos: [...estado.comodos, c.id] }); recados();
  }
  // onde a pessoa está agora; sala e cozinha dividem o mesmo cômodo da planta, então vale a vista mais próxima
  function acompanhar() {
    const casa = tour?.casa;
    if (!casa || galeria.aberta) return;
    if (origem !== casa.origemVista) recados();
    if (casa.foto.ativa) return;
    const p = casa.cam.p, zona = casa.dados.zones[casa.dados.zoneAt(p)]?.id, longe = (c) => Math.min(...[c, c.retrato].filter(Boolean).map(({ em }) => Math.hypot(em[0] - p[0], em[1] - p[2])));
    const perto = imovel.comodos.filter((c) => c.comodo === zona).sort((a, b) => longe(a) - longe(b))[0]; if (perto) marcar(perto);
  }
  // o relógio para durante a troca: a câmera ainda está no cômodo antigo e o botão voltaria para trás
  // em pé a tela mostra menos dos lados: o cômodo pode ter outro enquadramento. Só vale ao abrir ou escolher; girar o aparelho não move a câmera
  const enquadre = (c) => (c.retrato && palco.clientHeight > palco.clientWidth ? c.retrato : c);
  const dispensar = () => { if (pendente) { pendente = null; ctx.consumirLink(); } };
  let pedidos = 0, viajando = false;
  async function visitar(c, comFoco) {
    const n = ++pedidos;
    fotos.disabled = viajando = true;
    await tour.irPara(enquadre(c));
    if (n !== pedidos) return false;
    fotos.disabled = viajando = false;
    if (!relogio) return false;
    acompanhar();
    if (comFoco) focar();
    return true;
  }

  recados();
  return {
    abrir(alvo) {
      const pedido = imovel.comodos.find((c) => c.id === alvo), primeira = !tour; tour ??= ctx.criarTour(palco, imovel.planta, { altura: altura(), cores: trocas(), passeio: true });
      mapa.mostrar(true);
      if (primeira) tour.pronto.then(ok => {
        if (ok) { controles.ligar(tour.casa); mapa.ligar(tour.casa); }
      });
      tour.vista(altura(), imovel.panoramas, estado.andar); recados(); tour.pausar(false); medir();
      clearInterval(relogio); relogio = setInterval(() => { if (!viajando) acompanhar(); }, 400);
      if (pedido) dispensar();
      if (pedido || primeira || pendente) {
        // quem troca de aba antes de o 3D abrir ainda encontra a vista do link na volta
        const inicial = pendente;
        const destino = imovel.comodos.find(c => c.id === inicial?.vista);
        visitar(pedido ?? destino ?? imovel.comodos[0], primeira && document.activeElement === document.body).then(chegou => {
          if (inicial && chegou && inicial === pendente) {
            dispensar();
            const casa = tour.casa;
            casa.target.time = casa.dados.momentos.findIndex(m => m.nome === inicial.hora);
            if (casa.dados.momentos[casa.target.time].peso[2] === 1) {
              for (const id of casa.dados.noite) casa.target[id] = 1;
            }
            casa.syncUI();
            galeria.abrir(tour, inicial.vista);
          }
        });
      }
      else if (document.activeElement?.matches('[data-aba]:not(:focus-visible)')) focar(); // voltou pela aba com o mouse: W A S D já valem
    },
    fechar() { mapa.mostrar(false); controles.sair(); galeria.fechar(); clearInterval(relogio); relogio = 0; tour?.pausar(true); },
  };
}
