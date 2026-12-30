// Medidas em mm. Recorte central do sensor 3:2, girado no retrato.
// sx e sy deslocam o campo visível em frações da largura e altura finais.
export const fovVertical = (mm, altura) => 2 * Math.atan(altura / (2 * mm));
export const focal = (fov, altura) => altura / (2 * Math.tan(fov / 2));

export function compor(vista, variante, aspecto) {
  const v = aspecto < 1 ? { ...vista, ...vista.retrato } : vista;
  const b = variante === 'B';
  return {
    p: [v.em[0], v.altura ?? 1.4, v.em[1]], giro: v.giro, inclina: v.inclina ?? -6,
    mm: b ? v.mm ?? 30 : 30, sensor: 36, nivel: true,
    sx: b ? v.sx ?? 0 : 0, sy: b ? v.sy ?? -.1 : aspecto < 1 ? -.06 : -.12,
  };
}

export function camera(q, aspecto) {
  const h = q.sensor * (aspecto < 1 ? Math.min(1, 2 / (3 * aspecto)) : Math.min(2/3, 1 / aspecto));
  const yaw = Math.PI - q.giro * Math.PI / 180, pitch = q.nivel ? 0 : q.inclina * Math.PI / 180;
  const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
  const { p, sx, sy } = q;
  const canto = Math.hypot(aspecto * (.5 + Math.abs(sx)), .5 + Math.abs(sy)) * h;
  return { p, yaw, pitch, sx, sy, fov: fovVertical(q.mm, h), angulo: Math.atan(canto / q.mm) * 180 / Math.PI,
    x: [ca, 0, sa], z: [-sa * cb, -sb, ca * cb], y: [-sa * sb, cb, ca * sb] };
}

// A captura lê só o WebGL. A interface e as guias vivem no DOM.
export function capturar(r, st, cam, w, h) {
  const { W, H, scale, gl } = r;
  try {
    const anterior = gl.getError();
    if (anterior) console.warn('Erro WebGL anterior à captura', anterior);
    r.resize(w, h, 1);
    if (!r.cabe || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h ||
        r.hdr.w !== w || r.hdr.h !== h) throw Error('Resolução indisponível neste dispositivo');
    r.render(st, cam);
    const png = r.canvas.toDataURL('image/png');
    const erro = gl.getError();
    if (gl.isContextLost() || erro !== gl.NO_ERROR || !png.startsWith('data:image/png;'))
      throw Error('Falha no WebGL ao exportar PNG (' + erro + ')');
    return png;
  } finally {
    r.resize(W, H, scale);
  }
}

export function painel(cam, render, st, mudar, iluminada) {
  const el = id => document.getElementById(id);
  const tela = el('c'), painel = el('foto'), pose = el('pose');
  const nivel = el('nivel'), grade = el('grade'), aviso = el('avisoFoto');
  let q, vistas, animacao;
  const campos = [
    ['mm','Focal (mm)',28,35,1], ['altura','Altura (m)',1.3,1.5,.01],
    ['giro','Giro (°)',0,360,.1], ['sy','Vertical',-.35,.35,.01],
    ['sensor','Sensor (mm)',32,40,1], ['sx','Horizontal',-.25,.25,.01],
    ['inclina','Inclinação (°)',-25,25,.1],
  ].map(([id,nome,min,max,step]) => {
    const label = document.createElement('label'), input = document.createElement('input');
    const valor = document.createElement('output');
    Object.assign(input,{type:'range',min,max,step});
    input.oninput = () => {
      if (id === 'altura') q.p[1] = +input.value;
      else q[id] = +input.value;
      atualizar();
    };
    label.append(nome,input,valor);
    el('ajustes').append(label);
    return {id,label,input,valor};
  });
  function atualizar() {
    nivel.checked = q.nivel;
    for (const {id,label,input,valor} of campos) {
      label.hidden = id === 'inclina' && q.nivel;
      input.value = id === 'altura' ? q.p[1] : q[id];
      valor.value = input.value;
    }
    const a = camera(q,innerWidth/innerHeight).angulo;
    el('angulo').textContent = 'Canto extremo ' + a.toFixed(1) + '°' + (a > 40 ? ' · atenção às bordas' : '');
    aviso.textContent = 'Toque na imagem para ocultar ou mostrar.';
  }
  function selecionar() {
    q = compor(vistas[pose.selectedIndex], 'B', innerWidth/innerHeight);
    atualizar();
  }
  // Dissolver até o preto evita interpolar posições através das paredes.
  pose.onchange = async () => {
    animacao?.cancel();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animacao = tela.animate({opacity:[1,0]}, {duration:170,fill:'forwards'});
      try { await animacao.finished; } catch { return; }
      animacao.cancel();
      animacao = tela.animate({opacity:[0,1]}, {duration:240});
    }
    selecionar();
  };
  nivel.onchange = () => { q.nivel = nivel.checked; atualizar(); };
  grade.onchange = () => { el('guias').hidden = !grade.checked; };
  function ocultar() {
    painel.hidden = !painel.hidden;
    el('guias').hidden = painel.hidden || !grade.checked;
  }
  el('ocultar').onclick = ocultar;
  tela.addEventListener('click', () => { if (q) ocultar(); });
  function sair() {
    if (!q) return;
    animacao?.cancel();
    q = null;
    painel.hidden = el('guias').hidden = true;
    document.body.classList.remove('fotografando');
    mudar(false);
    tela.focus();
  }
  el('voltar').onclick = sair;
  el('png').onclick = () => {
    const lado = +el('tamanho').value, curto = Math.round(lado * 9/16);
    const [w,h] = innerWidth < innerHeight ? [curto,lado] : [lado,curto];
    try {
      if (!iluminada()) throw Error('Aguarde a iluminação da vista carregar.');
      const a = document.createElement('a');
      a.download = 'foto-' + w + 'x' + h + '.png';
      a.href = capturar(render(),st,camera(q,w/h),w,h);
      a.click();
      aviso.textContent = a.download;
    } catch (e) { aviso.textContent = e.message; }
  };
  addEventListener('resize', () => { if (q) atualizar(); });
  function abrir(salvas) {
    if (q) return;
    vistas = [{nome:'Posição atual',em:[cam.p[0],cam.p[2]],giro:((180-cam.yaw*180/Math.PI)%360+360)%360,
      inclina:Math.max(-25,Math.min(25,cam.pitch*180/Math.PI))}, ...salvas];
    pose.replaceChildren(...vistas.map(v => new Option(v.nome)));
    pose.selectedIndex = 0;
    selecionar();
    mudar(true);
    document.body.classList.add('fotografando');
    painel.hidden = false;
    grade.onchange();
    pose.focus();
  }
  return { abrir, sair, get ativa() { return !!q; }, camera: aspecto => camera(q,aspecto) };
}
