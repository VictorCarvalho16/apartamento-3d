import { geometria, projetor, distancia } from './geometria.js';

function criar(tag, texto = '') {
  const el = document.createElement(tag);
  el.textContent = texto;
  return el;
}

export function ferramentas(palco, avisos, pontos, cor) {
  const barra = criar('div'), info = criar('button','Acabamentos'), medir = criar('button','Medir');
  const voltar = criar('button','Desfazer'), estado = criar('output');
  barra.className = 'ap-ferramentas';
  barra.append(info, medir, voltar, estado);
  avisos.prepend(barra);
  info.disabled = medir.disabled = true;
  info.hidden = !pontos.length;

  const ficha = criar('dialog'), titulo = criar('h2'), material = criar('p'), entrega = criar('strong');
  const referencia = criar('p'), fechar = criar('button','Fechar');
  ficha.className = 'ap-ficha';
  titulo.id = 'ap-material';
  ficha.setAttribute('aria-labelledby',titulo.id);
  ficha.append(titulo, entrega, material, referencia, criar('p','Entrega simulada para este imóvel de demonstração.'), fechar);
  palco.append(ficha);
  fechar.onclick = () => ficha.close();

  const camada = criar('div');
  camada.className = 'ap-marcas';
  const marcas = pontos.map(p => {
    const b = criar('button','i');
    b.setAttribute('aria-label',p.nome);
    b.onclick = () => {
      titulo.textContent = p.nome;
      material.textContent = p.material + (p.grupo ? ' · '+cor(p.grupo) : '');
      referencia.textContent = 'Referência · '+p.referencia;
      entrega.textContent = p.entrega;
      ficha.showModal();
      ficha.onclose = () => (b.hidden ? info : b).focus();
    };
    camada.append(b);
    return b;
  });
  const extremos = [criar('span','A'),criar('span','B')], linha = criar('i');
  camada.append(linha,...extremos);

  let casa, janela, raio, cena, modo, quadro, anterior, gesto;
  const medidas = [];
  function camera() {
    if (cena !== casa.R.scene) {
      cena = casa.R.scene;
      raio = geometria(cena);
    }
    return projetor(casa, palco.clientWidth, palco.clientHeight, raio);
  }
  function atualizar() {
    voltar.hidden = !medidas.length;
    estado.hidden = modo !== medir;
    if (medidas.length === 2) {
      const metros = distancia(...medidas.map(m => m.ponto));
      estado.textContent = 'Aprox. '+metros.toFixed(2).replace('.',',')+' m';
    } else estado.textContent = medidas.length ? (medidas[0].encaixe ? 'A encaixado · ' : '')+'Marque B' : 'Marque A';
    anterior = null;
  }
  function ativar(botao) {
    cancelAnimationFrame(quadro);
    modo = botao;
    gesto = null;
    medidas.length = 0;
    for (const b of [info,medir]) b.setAttribute('aria-pressed',String(modo === b));
    medir.textContent = modo === medir ? 'Cancelar' : 'Medir';
    info.hidden = !pontos.length || modo === medir;
    camada.hidden = !modo;
    avisos.classList.toggle('usando',!!modo);
    atualizar();
    if (modo) quadro = requestAnimationFrame(desenhar);
  }
  const sair = () => ativar(null);
  sair();
  info.onclick = () => ativar(modo === info ? null : info);
  medir.onclick = () => ativar(modo === medir ? null : medir);
  voltar.onclick = () => { medidas.pop(); atualizar(); };

  function desenhar() {
    quadro = requestAnimationFrame(desenhar);
    if (casa.foto.ativa || !palco.clientWidth) { sair(); return; }
    const {p,x,y,fov} = casa.cam;
    const chave = [...p,...x,...y,fov,palco.clientWidth,palco.clientHeight].join();
    const origem = palco.getBoundingClientRect();
    const caixas = [];
    function reservar(el, dx, dy) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && el.checkVisibility({visibilityProperty:true,opacityProperty:true}))
        caixas.push([r.left-dx,r.top-dy,r.right-dx,r.bottom-dy]);
    }
    for (const e of avisos.parentNode.querySelectorAll('.ap-comodos,summary,dl,.ap-painel,.ap-fotos,.ap-mini,.ap-ferramentas')) reservar(e,origem.x,origem.y);
    for (const e of janela.document.querySelectorAll('#bar button,#zoombox,#stick,#prompt,#toast')) reservar(e,0,0);
    const assinatura = chave+'|'+caixas.join();
    if (assinatura === anterior) return;
    anterior = assinatura;
    const {projetar} = camera();
    function posicionar(el, ponto, r) {
      const pos = ponto && projetar(ponto);
      el.hidden = true;
      if (!pos) return;
      const [u,v] = pos;
      if (u<r || v<r || u>origem.width-r || v>origem.height-r ||
          caixas.some(([a,b,c,d]) => u+r>a && u-r<c && v+r>b && v-r<d)) return;
      el.style.left = u+'px';
      el.style.top = v+'px';
      el.hidden = false;
      caixas.push([u-r,v-r,u+r,v+r]);
      return pos;
    }
    marcas.forEach((b,i) => posicionar(b,modo === info && pontos[i].em,23));
    const [a,b] = extremos.map((e,i) => posicionar(e,medidas[i]?.ponto,11));
    linha.hidden = !(a && b);
    if (a && b) Object.assign(linha.style, {
      left:a[0]+'px', top:a[1]+'px', width:distancia(a,b)+'px',
      transform:'rotate('+Math.atan2(b[1]-a[1],b[0]-a[0])+'rad)'
    });
  }

  function cancelar(e) {
    if (modo && e.key === 'Escape' && !ficha.open) {
      e.stopImmediatePropagation();
      const origem = modo;
      sair();
      origem.focus();
    }
  }
  function ligar(motor) {
    casa = motor;
    palco.append(camada);
    janela = palco.querySelector('iframe').contentWindow;
    info.disabled = medir.disabled = false;
    window.addEventListener('keydown',cancelar,true);
    janela.addEventListener('keydown',cancelar,true);
    const tela = janela.document.querySelector('#c');
    // Intercepta só o canvas. O arraste continua girando a câmera, sem acionar interruptores.
    tela.addEventListener('pointerdown', e => {
      if (modo !== medir) return;
      e.stopImmediatePropagation();
      if (!e.isPrimary || e.button !== 0) return;
      tela.setPointerCapture(e.pointerId);
      gesto = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw:casa.cam.yaw,pitch:casa.cam.pitch};
    },true);
    tela.addEventListener('pointermove', e => {
      if (gesto?.id !== e.pointerId) return;
      const dx = e.clientX-gesto.x, dy = e.clientY-gesto.y;
      if (Math.hypot(dx,dy) < 6 && !gesto.arrastou) return;
      gesto.arrastou = true;
      casa.cam.yaw = gesto.yaw-dx*0.0042/casa.zoom;
      casa.cam.pitch = Math.max(-1.45,Math.min(1.45,gesto.pitch-dy*0.0042/casa.zoom));
    });
    tela.addEventListener('pointercancel', () => { gesto = null; });
    tela.addEventListener('pointerup', e => {
      if (gesto?.id !== e.pointerId) return;
      const arrastou = gesto.arrastou;
      gesto = null;
      if (arrastou) return;
      const alvo = camera().selecionar(e.clientX,e.clientY);
      if (!alvo) { estado.textContent = 'Escolha uma superfície'; return; }
      if (medidas.length === 2) medidas.length = 0;
      medidas.push(alvo);
      atualizar();
    });
  }
  return {barra,ligar,sair};
}
