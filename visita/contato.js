// Mensagem para o corretor, escrita com o que a pessoa marcou. Nada sai daqui: o link só abre o WhatsApp com o texto pronto.
const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
const botao = (texto, fn, classe) => { const b = novo('button', classe, texto); b.type = 'button'; b.onclick = fn; return b; };
const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const minuscula = (t) => (/^\p{Lu}\p{Ll}/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t); // "Academia" vira "academia" no meio da frase; siglas ficam

const chamar = (l) => (l.tipo === 'metro' && !/metr[ôo]|esta[çc][ãa]o/i.test(l.nome) ? `metrô ${l.nome}` : l.nome).replace(/\s+/g, ' '); // a estação costuma ter o nome do bairro

const trechoDaFoto = (foto) => `Quero saber mais sobre esta foto de ${foto.nome} (${foto.hora}). ${foto.origem ?? "Vista ilustrativa"}.\n${foto.link}`;

export function redigir({ imovel, predio, bairro, estado, minutos, foto }) {
  const achar = (lista, ids) => ids.map((id) => lista.find((x) => x.id === id)).filter(Boolean), areas = achar(predio.areas, estado.interesses), lugares = achar(bairro.lugares, estado.rotina);
  const t = [`Olá! Fiz a visita online do ${imovel.nome} (${imovel.endereco}) e gostaria de saber mais sobre o apartamento.`];
  if (foto) t.push(trechoDaFoto(foto));
  if (estado.andar !== null) t.push(`Prefiro um andar por volta do ${estado.andar}º.`);
  if (areas.length) t.push(`No prédio, o que mais me interessou foi: ${juntar(areas.map((a) => minuscula(a.nome)))}.`);
  if (lugares.length) t.push(`Pensando na minha rotina, olhei estas distâncias a pé: ${juntar(lugares.map((l) => `${chamar(l)} (cerca de ${minutos(l.metros)} min)`))}.`);
  const cores = (imovel.acabamentos ?? []).flatMap((a) => { const o = a.opcoes.find((x) => x.id === estado.acabamentos[a.id]); return o ? [`${minuscula(a.nome)} ${minuscula(o.nome)}`] : []; });
  if (cores.length) t.push(`Nos acabamentos, gostei mais de: ${juntar(cores)}.`);
  t.push('Podemos marcar uma visita? Quais dias e horários vocês têm?'); return t.join('\n\n');
}

export function montar(janela, ctx) {
  const numero = String(ctx.imovel.telefone ?? '').replace(/\D/g, ''), caixa = novo('div', 'ct'), topo = novo('div', 'ct-topo'), titulo = novo('h2', '', 'Mensagem para o corretor');
  let fotoDoTexto = null, trecho = ''; // a vista considerada no último texto e o parágrafo dela que está no campo
  let gerado = null, aviso = 0; // gerado: o último texto escrito pela página; se o campo está diferente dele, a pessoa editou
  titulo.tabIndex = -1; titulo.autofocus = true; topo.append(titulo, botao('Fechar', () => janela.close()));

  const falta = novo('div', 'ct-falta'), dizer = novo('p'), atalhos = novo('div', 'ct-atalhos'), levar = (aba) => () => { janela.close(); ctx.ir(aba); };
  const noPredio = botao('Escolher no prédio', levar('predio')), noBairro = botao('Escolher no bairro', levar('bairro')); atalhos.append(noPredio, noBairro); falta.append(dizer, atalhos);

  const rotulo = novo('label', '', 'Revise e mude o que quiser'), campo = novo('textarea'); campo.id = 'mensagem'; rotulo.htmlFor = campo.id; campo.rows = 10;
  const editada = novo('div', 'ct-editada'); const mantido = novo('p'); editada.append(mantido, botao('Refazer com o que marquei', () => { escrever(); titulo.focus(); }));

  const enviar = novo('a', 'botao principal', 'Abrir no WhatsApp'); enviar.id = 'enviar'; enviar.target = '_blank'; enviar.rel = 'noopener';
  const copiar = botao('Copiar mensagem', async () => {
    let ok = false; try { await navigator.clipboard.writeText(campo.value); ok = true; } catch { campo.focus(); campo.select(); try { ok = document.execCommand('copy'); } catch { /* segue com o texto selecionado */ } }
    copiar.textContent = ok ? 'Copiada' : 'Copiar mensagem'; retorno.textContent = ok ? 'Mensagem copiada.' : 'Não consegui copiar. O texto está selecionado: copie pelo teclado ou pelo menu.'; clearTimeout(aviso); aviso = setTimeout(limpar, 4000);
  });
  const retorno = novo('p', 'ct-retorno'); retorno.setAttribute('role', 'status'); const limpar = () => { clearTimeout(aviso); copiar.textContent = 'Copiar mensagem'; retorno.textContent = ''; };
  const acoes = novo('div', 'ct-acoes'); acoes.append(enviar, copiar);
  const nota = novo('p', 'fraco', `Nada é enviado por esta página: a mensagem só sai quando você tocar em enviar, no WhatsApp.`);
  const semNumero = novo('p', 'ct-sem-numero', 'O número do corretor ainda não está configurado: no WhatsApp, você vai escolher o contato.'); semNumero.id = 'sem-numero'; semNumero.hidden = !!numero; if (!numero) enviar.setAttribute('aria-describedby', semNumero.id);
  caixa.append(topo, falta, rotulo, campo, editada, semNumero, acoes, retorno, nota); janela.append(caixa);

  function ligar() { const t = campo.value; enviar.href = `https://wa.me/${numero}?text=${encodeURIComponent(t.toWellFormed?.() ?? t)}`; editada.hidden = t === gerado; enviar.hidden = copiar.disabled = !t.trim();
    mantido.textContent = redigir(ctx) === gerado ? 'O texto que você mudou foi mantido. Refazer descarta a sua edição.' : 'Você marcou outras coisas depois de mudar o texto, e elas não entraram. Refazer inclui tudo, mas descarta a sua edição.'; }
  function escrever() { campo.value = gerado = redigir(ctx); fotoDoTexto = ctx.foto; trecho = ctx.foto ? trechoDaFoto(ctx.foto) : ''; ligar(); }
  // a pessoa editou: só o parágrafo da vista entra ou é trocado, o resto fica como ela escreveu
  function incluirFoto() {
    const emDia = redigir({ ...ctx, foto: fotoDoTexto }) === gerado; // nada mais mudou desde o último texto
    if (ctx.foto) {
      const novoTrecho = trechoDaFoto(ctx.foto), texto = campo.value;
      if (!texto.includes(novoTrecho)) {
        const corte = texto.indexOf('\n\n');
        campo.value = trecho && texto.includes(trecho) ? texto.replace(trecho, () => novoTrecho)
          : corte < 0 ? [texto.trimEnd(), novoTrecho].filter(Boolean).join('\n\n') : `${texto.slice(0, corte)}\n\n${novoTrecho}${texto.slice(corte)}`;
      }
      trecho = novoTrecho;
    }
    if (emDia) { gerado = redigir(ctx); fotoDoTexto = ctx.foto; }
    ligar();
  }
  campo.addEventListener('input', () => { limpar(); ligar(); });

  return {
    abrir() {
      const { interesses, rotina } = ctx.estado, semPredio = !interesses.length, semBairro = !rotina.length; limpar(); falta.hidden = !semPredio && !semBairro; noPredio.hidden = !semPredio; noBairro.hidden = !semBairro;
      dizer.textContent = semPredio && semBairro ? 'A mensagem já pode ir assim. Se você marcar o que gostou no prédio e os lugares da sua rotina, isso entra no texto.' : semPredio ? 'Dá para incluir também o que você gostou no prédio.' : 'Dá para incluir também os lugares da sua rotina.';
      if (gerado === null || campo.value === gerado) escrever(); else incluirFoto();
    },
    fechar: limpar,
  };
}
