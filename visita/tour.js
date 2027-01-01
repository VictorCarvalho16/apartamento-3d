import { capturarPNG } from '../src/fotografia.js';
// Põe um imóvel 3D dentro da visita. É a página da raiz em um iframe da mesma origem: src/ não conhece a visita.
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// aoSair: chamada quando a pessoa aperta Esc dentro do 3D; altura: do piso à rua, em metros, para a paisagem (sem ela, vale a da planta); cores: trocas de cor sobre a planta
export function criarTour(el, planta, { aoSair, altura = null, cores = {}, passeio = false } = {}) {
  let panoramas = [], andar = null;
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
        casa = w.casa; if (passeio) casa.configurarPasseio(1.60, 66); quadro.title = `${casa.dados.nome} em 3D`; d.querySelector('#enter').click(); casa.paused = parado; casa.vista(altura, panoramas, andar); casa.pintar(cores); casa.reservar(...alto); veu.classList.add('fora'); return true;
      }
      await espera(120);
    }
    return false;
  })();

  // Espera a vista ficar pronta para a foto: luz, lâmpadas, reflexos, e a exposição e o branco parados no valor final.
  async function assentar(signal) {
    const medir = () => [casa.R.exposure, ...(casa.R.wb ?? [])];
    let antes = performance.now(), gasto = 0, parada = 0, base = null, leitura = casa.R.sync, novas = 0;
    const assentada = () => parada >= 150 && novas >= 3;
    while (!assentada()) {
      await new Promise(requestAnimationFrame);
      signal.throwIfAborted();
      if (!casa.foto.ativa) throw Error('As fotos foram interrompidas. Reabra a galeria.');
      // em segundo plano não há quadros: um intervalo longo conta pouco
      const agora = performance.now(), passo = Math.min(agora - antes, 250); antes = agora; gasto += passo;
      const { R, loader, cur, target, dados } = casa;
      const pronta = (!loader || loader.ready(R.need)) && cur.mode[target.time] === 1 &&
        R.need.every((z) => R.light[z].k === 1 && R.envDirty[z] < 2) && dados.circuitos.every(({ id }) => cur[id] === target[id]);
      casa.assentar(); // sem a adaptação gradual, que levaria de 2 a 3 segundos por vista
      const valores = medir();
      if (R.sync !== leitura) { leitura = R.sync; novas++; }
      // O brilho é lido com atraso, maior em placa ocupada: a primeira leitura ainda é da vista anterior.
      // Por isso, além de 150 ms seguidos dentro de 1%, exige três leituras concluídas nesse intervalo.
      if (!pronta || !base || base.length !== valores.length || valores.some((v, i) => Math.abs(v / base[i] - 1) > .01)) { base = valores; parada = novas = 0; } else parada += passo;
      if (!assentada() && gasto > 20000) throw Error('A luz demorou a carregar. Reabra a galeria.');
    }
  }

  return {
    // O modo de fotografia guarda câmera, zoom, exposição e luzes até sair.
    async fotografarGaleria(signal, iniciar, receber, falhar) {
      if (casa.foto.ativa) throw Error('Feche o modo Foto antes de abrir a galeria.');
      const d = quadro.contentDocument;
      const lista = d.getElementById('vistaFoto'), hora = d.getElementById('horaFoto');
      // Entrar e sair do modo Foto focam o 3D. O foco volta para a galeria, senão Esc e setas iriam para o motor.
      const semFoco = (f) => {
        const antes = document.activeElement, r = f();
        if (document.activeElement === quadro && antes !== quadro) antes.focus({ preventScroll: true });
        return r;
      };
      const encerrar = () => semFoco(() => casa.foto.sair());
      signal.addEventListener('abort', encerrar, { once: true });
      try {
        await semFoco(() => casa.foto.entrar());
        signal.throwIfAborted();
        if (!casa.foto.ativa || lista.length < 2) throw Error('Fotos indisponíveis neste imóvel.');
        d.getElementById('quadroFoto').click();
        hora.dispatchEvent(new Event('change'));
        await casa.esperarVista();
        signal.throwIfAborted();
        const vistas = Array.from(lista.options).slice(1).map(o => ({ id: o.value, nome: o.text }));
        const proxima = iniciar(vistas, casa.dados.momentos[casa.target.time].nome, casa.origemVista);
        for (let i = 0; i < vistas.length; i++) {
          const vista = proxima();
          lista.value = vista.id;
          lista.dispatchEvent(new Event('change'));
          try {
            await assentar(signal);
            const imagem = await capturarPNG(casa.R, casa.st, casa.cam, 1600, 900);
            signal.throwIfAborted();
            receber(vista, imagem);
          } catch (erro) { // uma foto que falha não leva as outras
            if (signal.aborted || !casa.foto.ativa) throw erro;
            falhar(vista, erro);
          }
        }
      } finally {
        signal.removeEventListener('abort', encerrar);
        if (!signal.aborted) { encerrar(); this.pausar(true); }
      }
    },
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
    vista(metros, registros = [], numero = null) {
      altura = metros;
      panoramas = registros;
      andar = numero;
      casa?.vista(altura, panoramas, andar);
    },
    pintar(trocas) { cores = trocas; casa?.pintar(cores); }, // muda na hora, sem mover a câmera
    pausar(sim) { parado = sim; if (sim) casa?.pararPasseio(); if (casa) casa.paused = sim; },
    fechar() { fechado = true; quadro.src = 'about:blank'; caixa.remove(); },
  };
}
