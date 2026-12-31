// Só identificadores públicos entram no link. A URL de origem pode conter dados privados.
export function linkDaVista({ id, imovel, estado }, vista, hora, origem = location.href) {
  const url = new URL(origem);
  url.search = '';
  url.hash = 'apartamento';
  const p = url.searchParams;
  p.set('imovel', id);
  p.set('vista', vista);
  p.set('andar', estado.andar ?? 'padrao');
  p.set('hora', hora);
  for (const g of imovel.acabamentos ?? []) {
    const opcao = g.opcoes.find(o => o.id === estado.acabamentos[g.id]);
    if (opcao) p.set('opcao.' + g.id, opcao.id);
  }
  return url.href;
}

export function lerVista(p, id, imovel, predio, vistas, momentos) {
  const unico = k => p.getAll(k).length === 1 ? p.get(k) : null;
  const vista = unico('vista'), andar = unico('andar'), hora = unico('hora');
  if (unico('imovel') !== id || !vistas.some(v => v.id === vista) ||
      !momentos.some(m => m.nome === hora)) return null;
  if (andar !== 'padrao' && (!/^[1-9]\d*$/.test(andar) || Number(andar) > predio.andares)) return null;
  const acabamentos = {};
  for (const chave of p.keys()) {
    if (!chave.startsWith('opcao.')) continue;
    const g = imovel.acabamentos?.find(g => g.id === chave.slice(6));
    if (!g?.opcoes.some(o => o.id === unico(chave))) return null;
    acabamentos[g.id] = unico(chave);
  }
  return { vista, hora, andar: andar === 'padrao' ? null : Number(andar), acabamentos };
}
