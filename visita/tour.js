// Põe um imóvel 3D dentro da visita. É a página da raiz em um iframe da mesma origem: src/ não conhece a visita.
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// aoSair: chamada quando a pessoa aperta Esc dentro do 3D; altura: do piso à rua, em metros, para a paisagem (sem ela, vale a da planta); cores: trocas de cor sobre a planta
export function criarTour(el, planta, { aoSair, altura = null, cores = {}, passeio = false } = {}) {
  const caixa = document.createElement('div'), quadro = document.createElement('iframe'), veu = document.createElement('p'); let fechado = false, casa = null, parado = false, vez = 0, alto = [0, 0];
  caixa.className = 'tour'; veu.className = 'veu'; veu.setAttribute('role', 'status'); veu.textContent = 'Abrindo o 3D…'; quadro.title = 'Imóvel em 3D'; quadro.src = `../?planta=${encodeURIComponent(planta)}${altura === null ? '' : `&altura=${altura}`}`; caixa.append(quadro, veu); el.append(caixa);
  const mirar = ({ em, giro = 180, inclina = -6 }) => { casa.cam.p[0] = em[0]; casa.cam.p[2] = em[1]; casa.cam.yaw = Math.PI - giro * Math.PI / 180; casa.cam.pitch = inclina * Math.PI / 180; };

  const pronto = (async () => {
    while (!fechado) {
      const w = quadro.contentWindow, d = quadro.contentDocument, texto = d?.querySelector('#status')?.textContent; if (texto) veu.textContent = texto;
      if (w?.casa?.ready) {
        // sem prender o mouse: quem compra arrasta para olhar e alcança os botões da visita quando quiser
        const tela = d.querySelector('#c'); tela.requestPointerLock = null;
        const estilo = d.createElement('style'); estilo.textContent = '#start.off,#menu,#info{display:none!important}#bar button{min-height:44px;min-width:44px}'; d.head.append(estilo);
        w.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !w.casa.foto.ativa) { e.stopImmediatePropagation(); parent.focus(); aoSair?.(); } }, true);
        casa = w.casa; if (passeio) casa.configurarPasseio(1.60, 66); quadro.title = `${casa.dados.nome} em 3D`; d.querySelector('#enter').click(); casa.paused = parado; casa.vista(altura); casa.pintar(cores); casa.reservar(...alto); veu.classList.add('fora'); return true;
      }
      await espera(120);
    }
    return false;
  })();

  return {
    pronto, get casa() { return casa; },
    async irPara(vista) {
      const n = ++vez;
      if (!await pronto || fechado || n !== vez) return;
      casa.pararPasseio();
      casa.foto.sair();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        mirar(vista);
        veu.classList.add('fora');
        return;
      }
      veu.textContent = '';
      veu.classList.remove('fora');
      await espera(220);
      if (n !== vez || fechado) return;
      casa.pararPasseio();
      mirar(vista);
      await espera(120);
      if (n === vez) veu.classList.add('fora');
    },
    focar() { quadro.contentWindow?.focus(); quadro.contentDocument?.querySelector('#c')?.focus(); }, // W A S D só chegam ao 3D com o foco nele
    reservar(esquerda, direita) { alto = [esquerda, direita]; casa?.reservar(...alto); }, // altura coberta por quem põe botões sobre o 3D: o analógico e o zoom ficam abaixo dela
    vista(metros) { altura = metros; casa?.vista(altura); },
    pintar(trocas) { cores = trocas; casa?.pintar(cores); }, // muda na hora, sem mover a câmera
    pausar(sim) { parado = sim; if (sim) casa?.pararPasseio(); if (casa) casa.paused = sim; },
    fechar() { fechado = true; quadro.src = 'about:blank'; caixa.remove(); },
  };
}
