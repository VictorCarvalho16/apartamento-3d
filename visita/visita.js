// Moldura da visita: carrega os dados, troca de aba e guarda o que a pessoa marcou. O contrato com cada aba está em docs/visita.md.
import { lerVista } from './links.js';
import { momentosDe } from '../src/sol.js';
import { criarTour } from './tour.js';
import * as apartamento from './apartamento.js';
import * as predio from './predio.js';
import * as bairro from './bairro.js';
import * as contato from './contato.js';

const $ = (s) => document.querySelector(s), ABAS = { apartamento, predio, bairro };
const solicitado = /^[a-z0-9-]+$/.exec(new URLSearchParams(location.search).get('imovel') ?? '')?.[0] ?? 'apartamento';
const ler = async (nome) => { const r = await fetch(`${nome}.json`); if (!r.ok) throw new Error(`Não encontrei visita/${nome}.json.`); return r.json(); };

async function iniciar() {
  const carregar = id => Promise.all([ler(id), ler(`${id}-predio`), ler(`${id}-bairro`)]);
  let id = solicitado;
  const [imovel, doPredio, doBairro] = await carregar(id).catch(erro => {
    if (id === 'apartamento') throw erro;
    id = 'apartamento';
    return carregar(id);
  });
  const GUARDA = `visita-${id}`;
  const parametros = new URLSearchParams(location.search);
  let compartilhada = null;
  if (parametros.has('vista')) {
    try {
      const [catalogo, planta] = await Promise.all([ler('../plantas/fotografias/vistas'), ler('../plantas/' + imovel.planta)]);
      compartilhada = lerVista(parametros, id, imovel, doPredio, catalogo[imovel.planta] ?? [], momentosDe(planta));
    } catch { /* O catálogo é opcional. A visita continua na sala. */ }
  }
  const estado = { andar: null, interesses: [], rotina: [], comodos: [], acabamentos: {} }, ouvintes = [];
  // o que ficou guardado pode ser de uma versão antiga dos dados: só volta o que ainda existe
  try {
    const g = JSON.parse(localStorage.getItem(GUARDA)) ?? {}, so = (l, existe) => (Array.isArray(l) ? [...new Set(l)].filter((x) => existe.some((e) => e.id === x)) : []);
    if (Number.isInteger(g.andar) && g.andar >= 1 && g.andar <= doPredio.andares) estado.andar = g.andar; estado.interesses = so(g.interesses, doPredio.areas); estado.rotina = so(g.rotina, doBairro.lugares); estado.comodos = so(g.comodos, imovel.comodos);
    for (const a of imovel.acabamentos ?? []) if (a.opcoes.some((o) => o.id === g.acabamentos?.[a.id])) estado.acabamentos[a.id] = g.acabamentos[a.id];
  } catch { /* sem armazenamento: começa do zero */ }
  // O link vale só nesta abertura: o que a pessoa guardou (meu) muda apenas quando ela mesma escolhe outra opção
  const meu = { andar: estado.andar, acabamentos: { ...estado.acabamentos } };
  if (compartilhada) Object.assign(estado, { andar: compartilhada.andar, acabamentos: compartilhada.acabamentos });
  const contar = () => { const n = estado.interesses.length + estado.rotina.length; $('#marcados').textContent = n; $('#marcados').hidden = !n; };
  // depois de usado, o link sai do endereço: recarregar não pode desfazer o que a pessoa escolheu
  const consumirLink = () => {
    const url = new URL(location.href), p = url.searchParams;
    for (const k of [...p.keys()]) if (['vista', 'andar', 'hora'].includes(k) || k.startsWith('opcao.')) p.delete(k);
    history.replaceState(null, '', url);
  };
  const mudar = (parte) => {
    if ('andar' in parte) meu.andar = parte.andar;
    for (const [g, o] of Object.entries(parte.acabamentos ?? {})) if (o !== estado.acabamentos[g]) meu.acabamentos[g] = o;
    if (compartilhada && ('andar' in parte || 'acabamentos' in parte)) consumirLink();
    Object.assign(estado, parte); try { localStorage.setItem(GUARDA, JSON.stringify({ ...estado, ...meu })); } catch { /* sem armazenamento */ } contar(); for (const f of ouvintes) f(estado);
  };

  $('#titulo h1').textContent = imovel.nome; $('#titulo p').textContent = imovel.endereco; $('#aviso').textContent = imovel.aviso; document.title = imovel.nome;
  const partes = {}, janela = $('#contato'); let atual = null, conversa = null;
  const ctx = {
    id, compartilhada, consumirLink, imovel, predio: doPredio, bairro: doBairro, estado, mudar, alturaDoPiso: predio.alturaDoPiso, aoMudar: (f) => ouvintes.push(f), criarTour, minutos: (m) => Math.max(1, Math.round(m / 80)),
    ir(aba, alvo) {
      if (!Object.hasOwn(ABAS, aba)) return; const el = $(`[data-painel=${aba}]`);
      if (atual !== aba) {
        if (atual) { $(`[data-painel=${atual}]`).hidden = true; partes[atual].fechar(); } atual = aba; el.hidden = false;
        for (const b of document.querySelectorAll('[data-aba]')) if (b.dataset.aba === aba) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
        history.replaceState(null, '', `${location.search}#${aba}`);
      }
      partes[aba] ??= ABAS[aba].montar(el, ctx); partes[aba].abrir(alvo);
    },
    contato(foto = null) { ctx.foto = foto; conversa ??= contato.montar(janela, ctx); conversa.abrir(); if (!janela.open) janela.showModal(); },
  };
  janela.addEventListener('close', () => conversa?.fechar());
  for (const b of document.querySelectorAll('[data-aba]')) b.onclick = () => ctx.ir(b.dataset.aba);
  $('header [data-contato]').onclick = () => ctx.contato(); contar();
  const pedida = () => { const h = location.hash.slice(1); return Object.hasOwn(ABAS, h) ? h : 'apartamento'; }; addEventListener('hashchange', () => ctx.ir(pedida())); ctx.ir(compartilhada ? 'apartamento' : pedida());
}
iniciar().catch((e) => { console.error(e); $('#erro').textContent = `Não foi possível abrir a visita. ${e.message}`; $('#erro').hidden = false; });
