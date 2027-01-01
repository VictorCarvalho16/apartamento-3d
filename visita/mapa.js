// Norte para cima. O desenho usa as mesmas paredes, vãos e obstáculos do passeio.
function desenhar(dados) {
  const { zones, colliders } = dados;
  const x = Math.min(...zones.map(q => q.lo[0])) - .4;
  const z = Math.min(...zones.map(q => q.lo[2])) - .4;
  const largura = Math.max(...zones.map(q => q.hi[0])) - x + .4;
  const altura = Math.max(...zones.map(q => q.hi[2])) - z + .4;
  const tela = document.createElement('canvas');
  tela.width = 960;
  tela.height = Math.round(960 * altura / largura);
  const g = tela.getContext('2d');
  g.scale(tela.width / largura, tela.height / altura);
  g.translate(-x, -z);
  for (const q of zones) {
    g.fillStyle = q.externo ? '#ccded0' : '#f4efe5';
    g.fillRect(q.lo[0], q.lo[2], q.hi[0]-q.lo[0], q.hi[2]-q.lo[2]);
  }
  for (const [a,b,c,d,ox,oz,cos,sen] of colliders) {
    g.save();
    if (ox !== undefined) {
      g.translate(ox,oz);
      g.rotate(Math.atan2(-sen,cos));
    }
    g.fillStyle = Math.min(c-a,d-b) <= .21 ? '#385448' : '#c6bca9';
    g.fillRect(a,b,c-a,d-b);
    g.restore();
  }
  return {
    tela,
    posicionar(el, px, pz) {
      el.style.left = (px-x)/largura*100+'%';
      el.style.top = (pz-z)/altura*100+'%';
    }
  };
}

export function criarMapa(topo, destinos, visitar, antesDeAbrir) {
  const novo = (tag, classe, texto = '') => {
    const e = document.createElement(tag);
    e.className = classe;
    e.textContent = texto;
    return e;
  };
  const mini = novo('button','ap-mini'), janela = novo('dialog','ap-mapa');
  mini.setAttribute('aria-label','Abrir planta do apartamento');
  mini.setAttribute('aria-haspopup','dialog');
  mini.hidden = true;
  janela.setAttribute('aria-label','Planta do apartamento');
  const painel = novo('div','ap-destinos'), fechar = novo('button','ap-fechar','Fechar');
  const local = novo('p','ap-local'), lista = novo('div','ap-lista');
  const campo = novo('input',''), angulo = novo('label','ap-angulo');
  Object.assign(campo,{ type:'range', min:50, max:85, value:66 });
  const valor = novo('span','','66°');
  angulo.append('Campo de visão ',valor,campo);
  painel.append(novo('h2','','Planta do apartamento'),local,lista,angulo,fechar);
  topo.append(mini,janela);
  let motor, planta, quadro, anterior, ativo = false;
  const setas = [], botoes = [];
  function atualizar() {
    const { p, yaw } = motor.cam;
    const chave = [p[0],p[2],yaw].join();
    if (chave === anterior) return;
    anterior = chave;
    for (const seta of setas) {
      planta.posicionar(seta,p[0],p[2]);
      seta.style.transform = 'translate(-50%,-50%) rotate('+yaw+'rad)';
    }
    const zona = motor.dados.zones[motor.dados.zoneAt(p)].id;
    const perto = c => Math.hypot(c.em[0]-p[0],c.em[1]-p[2]);
    const aqui = destinos.filter(c => c.comodo === zona).sort((a,b) => perto(a)-perto(b))[0];
    const nome = aqui?.nome ?? motor.dados.zones.find(q => q.id === zona).nome;
    if (local.dataset.zona === nome) return;
    local.dataset.zona = nome;
    local.textContent = 'Local atual · '+nome;
    mini.setAttribute('aria-label','Abrir planta do apartamento, local atual '+nome);
    for (const [c,b] of botoes) {
      if (c === aqui) b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    }
  }
  function acompanhar() {
    mini.hidden = motor.foto.ativa;
    if (!mini.hidden) atualizar();
    quadro = requestAnimationFrame(acompanhar);
  }
  function mostrar(sim) {
    ativo = sim;
    cancelAnimationFrame(quadro);
    if (!sim) {
      if (janela.open) janela.close();
    } else if (motor) acompanhar();
  }
  function ligar(casa) {
    motor = casa;
    planta = desenhar(casa.dados);
    const grande = novo('div','ap-desenho'), copia = planta.tela.cloneNode();
    copia.getContext('2d').drawImage(planta.tela,0,0);
    const moldura = novo('div','ap-moldura'); moldura.append(copia);
    mini.append(moldura,novo('span','','Planta'));
    grande.append(planta.tela);
    janela.append(grande,painel);
    for (const [i,c] of destinos.entries()) {
      const ponto = novo('button','ap-alvo',String(i+1));
      ponto.setAttribute('aria-label','Ir para '+c.nome);
      const b = novo('button','',c.nome);
      b.prepend(novo('span','',String(i+1)));
      const mesmo = destinos.filter(d => d.comodo === c.comodo);
      const q = casa.dados.zones.find(z => z.id === c.comodo);
      // Distribui os rótulos de um ambiente integrado na ordem dos atalhos no eixo leste-oeste.
      mesmo.sort((a,b) => a.em[0]-b.em[0]);
      const fracao = (mesmo.indexOf(c)+.5)/mesmo.length;
      planta.posicionar(ponto,q.lo[0]+fracao*(q.hi[0]-q.lo[0]),(q.lo[2]+q.hi[2])/2);
      b.onclick = ponto.onclick = () => { janela.close(); visitar(c,true); };
      botoes.push([c,b]);
      lista.append(b);
      grande.append(ponto);
    }
    for (const el of [moldura,grande]) {
      const seta = novo('i','ap-posicao');
      seta.setAttribute('aria-hidden','true');
      el.append(seta);
      setas.push(seta);
    }
    mini.onclick = () => {
      antesDeAbrir();
      motor.pararPasseio();
      atualizar();
      janela.showModal();
    };
    fechar.onclick = () => janela.close();
    janela.onclose = () => { motor.pararPasseio(); if (ativo) mini.focus(); };
    campo.oninput = () => {
      valor.textContent = campo.value+'°';
      motor.configurarPasseio(1.60, Number(campo.value));
    };
    mostrar(ativo);
  }
  return {mini,ligar,mostrar};
}
