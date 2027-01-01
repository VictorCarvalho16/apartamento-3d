// Apenas dados públicos da captura. A autorização em si fica fora do site.
const simulacao = 'Vista ilustrativa · simulação';
const texto = (s) => typeof s === 'string' && s.trim().length > 0;
const dataValida = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export function selecionarPanorama(registros, andar, altura, hora) {
  if (!Array.isArray(registros) || !Number.isInteger(andar) || andar < 1 || !Number.isFinite(altura) || !texto(hora)) return null;
  const candidatos = registros.filter(r => r?.andar === andar && r.hora === hora);
  if (candidatos.length !== 1) return null; // cadastro ambíguo
  const [r] = candidatos;
  if (!Number.isFinite(r.altura) || Math.abs(r.altura - altura) > 0.001 ||
      !Number.isFinite(r.azimute) || r.azimute < 0 || r.azimute >= 360 ||
      !Number.isFinite(r.horizonte) || r.horizonte <= 0 || r.horizonte >= 1 ||
      !texto(r.autoria) || !texto(r.autorizacao) || r.privacidadeRevisada !== true ||
      typeof r.amostra !== 'boolean' || !texto(r.arquivo) ||
      !/^assets\/panoramas\/[a-z0-9_-]+\.jpe?g$/i.test(r.arquivo)) return null;
  if ((!r.amostra || r.data != null) && !dataValida(r.data)) return null;
  if ((!r.amostra || r.horario != null) && !(texto(r.horario) && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.horario))) return null;
  return r;
}

async function baixar(arquivo, signal) {
  const resposta = await fetch(arquivo, { signal, redirect: 'error', mode: 'same-origin' });
  if (!resposta.ok) throw Error('Panorama indisponível');
  return createImageBitmap(await resposta.blob());
}

// Uma única textura por visita. Ao trocar andar, horário ou qualidade, o pedido
// antigo deixa de valer inclusive se a decodificação já estiver em andamento.
export function criarPanoramas(aplicar, carregar = baixar) {
  let atual = null, pedido, pronta = Promise.resolve(), origem = simulacao;
  async function abrir(r, controle) {
    const { signal } = controle;
    const limite = setTimeout(() => controle.abort(), 8000);
    let foto;
    try {
      foto = await carregar(r.arquivo, signal);
      if (signal.aborted || foto.width !== 2 * foto.height || foto.width > 4096) return;
      aplicar(foto, r);
      origem = r.amostra ? 'Vista ilustrativa · amostra de ' + r.autoria : 'Vista real · ' + r.autoria + ' · ' + r.data + ' ' + r.horario;
    } catch {
      // Sem rede, foto inválida ou falta de memória: a simulação continua ativa.
    } finally {
      // Permite tentar de novo ao voltar à aba depois de uma falha de rede.
      if (pedido === controle && origem === simulacao) atual = null;
      clearTimeout(limite);
      foto?.close();
    }
  }
  return {
    get origem() { return origem; },
    async esperar() {
      let carga;
      do { carga = pronta; await carga; } while (carga !== pronta);
    },
    selecionar(r) {
      if (atual === r) return;
      pedido?.abort();
      atual = r;
      origem = simulacao;
      aplicar(null);
      pedido = new AbortController();
      pronta = r ? abrir(r, pedido) : Promise.resolve();
    },
  };
}
