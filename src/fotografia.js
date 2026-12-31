// Sensor 36 × 24 mm girado em retrato. Recorte central para preencher o formato.
// dx e dy em mm no sensor, positivos para a direita e para cima.
export function cameraFoto(v, aspecto, nivel = true) {
  const h = aspecto >= 1 ? Math.min(24, 36 / aspecto) : Math.min(36, 24 / aspecto);
  const w = h * aspecto;
  const yaw = Math.PI - v.giro * Math.PI / 180;
  // Sem correção, girar e inclinar para preservar o raio que passa pelo centro do quadro.
  return {
    p: [v.em[0], v.altura, v.em[1]],
    yaw: nivel ? yaw : yaw + Math.atan2(v.dx, v.mm),
    pitch: nivel ? 0 : Math.atan2(v.dy, Math.hypot(v.mm, v.dx)),
    fov: 2 * Math.atan(h / (2 * v.mm)), sx: nivel ? v.dx / w : 0, sy: nivel ? v.dy / h : 0,
  };
}

export function enquadramento(v, aspecto, opcao = 'B') {
  const vista = aspecto < 1 && v.retrato ? v.retrato : v;
  return opcao === 'A' ? { ...vista, altura: 1.4, mm: 28, dx: 0, dy: -2.5 } : { ...vista };
}

// Só grava o buffer nativo. Falha explicitamente se o dispositivo limitar a resolução.
export function capturarPNG(R, st, camera, largura = 3840, altura = 2160, pronta = () => true) {
  const anterior = [R.W, R.H, R.scale], gl = R.gl;
  try {
    if (!pronta()) throw Error('Aguarde a iluminação do enquadramento e tente novamente.');
    R.resize(largura, altura, 1);
    R.render(st, camera);
    if (!pronta()) throw Error('Aguarde a iluminação do enquadramento e tente novamente.');
    if (R.hdr.w !== largura || R.hdr.h !== altura || gl.drawingBufferWidth !== largura ||
        gl.drawingBufferHeight !== altura || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
      throw Error('O dispositivo não conseguiu renderizar na resolução nativa.');
    return new Promise((ok, erro) => R.canvas.toBlob(b => b?.type === 'image/png'
      ? ok(b) : erro(Error('Falha ao gravar o PNG.')), 'image/png'));
  } finally {
    R.resize(...anterior);
  }
}

export function montarFotografia({ canvas, casa, navegar, iniciar, encerrar, horario, salvar }) {
  const $ = id => document.getElementById(id);
  const painel = $('painelFoto'), lista = $('vistaFoto'), hora = $('horaFoto');
  const campos = ['mm', 'altura', 'dx', 'dy'];
  let vistas = [], v = null, toque = null, revisao = 0;
  const aspecto = () => $('quadroFoto').checked ? 16 / 9 : innerWidth / innerHeight;
  const atualizar = () => {
    for (const id of campos) {
      $(id).value = v[id];
      if (id !== 'mm') $(id).previousElementSibling.value = Number(v[id].toFixed(2)).toLocaleString('pt-BR') + (id === 'altura' ? ' m' : ' mm');
    }
    $('avisoFoto').textContent = '';
    navegar(cameraFoto(v, aspecto(), $('nivel').checked));
  };
  const escolher = () => {
    v = enquadramento(vistas[lista.selectedIndex], aspecto());
    atualizar();
  };
  lista.onchange = escolher;
  for (const id of campos) $(id).oninput = () => { v[id] = Number($(id).value); atualizar(); };
  $('nivel').onchange = atualizar;
  $('quadroFoto').onchange = () => {
    document.body.classList.toggle('quadro', $('quadroFoto').checked);
    atualizar();
  };
  $('gradeFoto').onchange = () => { $('guias').hidden = !$('gradeFoto').checked; };
  $('ajustesFoto').onclick = () => {
    $('ajustes').hidden = !$('ajustes').hidden;
    $('ajustesFoto').setAttribute('aria-expanded', String(!$('ajustes').hidden));
  };
  $('limpaFoto').onclick = () => { painel.hidden = true; canvas.focus(); };
  hora.onchange = () => horario(hora.selectedIndex);
  $('salvarFoto').onclick = async () => {
    if (!$('quadroFoto').checked && Math.abs(aspecto() - 16 / 9) > .002) {
      $('quadroFoto').click();
      $('avisoFoto').textContent = 'Prévia da exportação 16∶9. Confira o quadro e toque em PNG 4K para baixar.';
      return;
    }
    const n = revisao;
    const nome = [casa.planta.id, vistas[lista.selectedIndex].id, hora.value, '3840x2160'].join('-') + '.png';
    $('salvarFoto').disabled = true;
    try {
      const blob = await salvar(cameraFoto(v, 16 / 9, $('nivel').checked));
      if (n !== revisao) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = nome;
      $('avisoFoto').textContent = 'PNG 3840 × 2160 pronto.';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (erro) { if (n === revisao) $('avisoFoto').textContent = erro.message; }
    finally { $('salvarFoto').disabled = false; }
  };
  function sair() {
    if (!v) return;
    revisao++;
    v = toque = null;
    $('foto').hidden = true;
    document.body.classList.remove('quadro');
    encerrar();
  }
  $('sairFoto').onclick = sair;
  async function entrar() {
    if (v) return;
    const origem = iniciar();
    if (!origem) return;
    const n = ++revisao;
    painel.hidden = $('foto').hidden = $('quadroFoto').checked = $('travarFoto').checked = false;
    $('nivel').checked = true;
    const { p, yaw, pitch, time } = origem;
    vistas = [{ id: 'livre', nome: 'Vista atual', em: [p[0], p[2]], altura: 1.4,
      giro: 180 - yaw * 180 / Math.PI, mm: 28, dx: 0, dy: Math.max(-10, Math.min(10, 28 * Math.tan(pitch))) }];
    lista.replaceChildren(new Option(vistas[0].nome, vistas[0].id));
    hora.replaceChildren(...casa.momentos.map((m, i) => new Option(m.nome, i)));
    hora.selectedIndex = time;
    escolher();
    lista.focus();
    try {
      const r = await fetch(new URL('../plantas/fotografias/vistas.json', import.meta.url));
      if (!r.ok) throw Error();
      const itens = (await r.json())[casa.planta.id] ?? [];
      if (n !== revisao) return;
      for (const item of itens) {
        vistas.push(item);
        lista.add(new Option(item.nome, item.id));
      }
    } catch { if (n === revisao) $('avisoFoto').textContent = 'Presets indisponíveis. Use a vista atual.'; }
  }
  $('fotografar').onclick = entrar;
  addEventListener('resize', () => { if (v) atualizar(); });
  canvas.addEventListener('pointerdown', e => {
    if (!v) return;
    if (painel.hidden) { painel.hidden = false; return; }
    canvas.setPointerCapture(e.pointerId);
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, giro: v.giro, dy: v.dy };
  });
  canvas.addEventListener('pointermove', e => {
    if (!v || toque?.id !== e.pointerId) return;
    v.giro = toque.giro + (e.clientX - toque.x) * .12;
    v.dy = Math.max(-10, Math.min(10, toque.dy + (e.clientY - toque.y) * .025));
    atualizar();
  });
  canvas.addEventListener('lostpointercapture', () => { toque = null; });
  return { entrar, sair, get ativa() { return !!v; }, get fixa() { return !!v && $('travarFoto').checked; } };
}
