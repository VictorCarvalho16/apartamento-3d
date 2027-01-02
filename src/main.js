import { montarFotografia, capturarPNG } from './fotografia.js';
import { criarPanoramas, selecionarPanorama } from './panoramas.js';
import { Renderer, openGL } from './renderer.js';
import { buildScene, countPatches, caixas, repintar } from './scene.js';
import { montarCasa, assinatura, trocar } from './planta.js';
import { G } from './materials.js';
import { LEVELS, ORDER, below, choice, setChoice, rememberAuto, guess } from './quality.js';
import { LightLoader } from './loader.js';
import { unpackCodes } from './luz.js';
import { luzProvisoria } from './provisoria.js';
import { carregarFotos, carregarExtras, carregarTexturasDosModelos } from './textures.js';
import { extrasDe } from './materials.js';
import { carregarModelos } from './modelos.js';
import { modelosDe } from './catalogo.js';

const $ = (s) => document.querySelector(s), canvas = $('#c'), status = $('#status');
// casa: tudo o que vem da planta (planta.js). Os botões e as teclas de número mostram os circuitos do cômodo onde você está
let casa = null, velha = false, piso = null; /* altura do piso acima da rua */ const target = { time: 0 }, cur = { mode: [1, 0, 0] };
let foto, cam = { p: [0, 1.62, 0], yaw: 0, pitch: 0, fov: 1.15, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
const permitirBrisa = new URLSearchParams(location.search).get('brisa') !== '0';
const st = { G: null, E: null, sunC: null, mode: cur.mode, skyK: 1, time: 0, key: '' };
const off = () => Object.fromEntries(casa.circuitos.map((k) => [k.id, 0])), initial = () => ({ ...off(), ...Object.fromEntries(casa.acesas.map((id) => [id, 1])) });
let R, Q = LEVELS.alta, playing = false, eyeH = 1.62, bob = 0; const vel = [0, 0], keys = new Set();

// O cadastro sobrevive à troca de qualidade. A textura pertence ao renderer atual.
let registros = [], andar = null, momento = -1;
const panoramas = criarPanoramas((foto, dados) => R.panorama(foto, dados));
function atualizarVista() {
  if (momento === target.time) return;
  momento = target.time;
  panoramas.selecionar(selecionarPanorama(registros, andar, piso, casa.momentos[momento]?.nome));
}
function vista(metros, cadastro = [], numero = null) {
  piso = metros ?? casa.piso;
  registros = cadastro;
  andar = numero;
  R?.vista(piso);
  momento = -1;
  atualizarVista();
}

// ---------------------------------------------------------------- luz
function updateLights(dt) {
  atualizarVista();
  const k = 1 - Math.exp(-dt * 3.2); let moving = false;
  for (let i = 0; i < casa.momentos.length; i++) { const d = (target.time === i ? 1 : 0) - cur.mode[i]; cur.mode[i] += Math.abs(d) < 0.002 ? d : d * k; moving ||= Math.abs(d) > 0.002; }
  for (const { id: n } of casa.circuitos) { const d = target[n] - cur[n]; cur[n] += Math.abs(d) < 0.004 ? d : d * Math.min(1, k * 4); moving ||= Math.abs(d) > 0.004; }
  const [d, e, n] = [0, 1, 2].map((p) => casa.momentos.reduce((a, m, i) => a + cur.mode[i] * m.peso[p], 0)), set = (a, g, c, s) => { for (let i = 0; i < 3; i++) a[g * 3 + i] = c[i] * s; };
  const mix = (a, b, c) => [0, 1, 2].map((i) => a[i] * d + b[i] * e + c[i] * n);
  set(st.G, G.SKY, mix([1.62, 1.7, 1.8], [0.95, 0.66, 0.62], [0.011, 0.014, 0.024]), 1);
  sol();
  for (const k of casa.circuitos) if (!k.tv && k.cor) { set(st.G, k.grupo, k.cor, k.forca * cur[k.id]); set(st.E, k.grupo, k.brilho.cor, k.brilho.forca * cur[k.id]); }
  // cor média da imagem das TVs ilumina o cômodo
  const w = 0.5 + 0.5 * Math.sin(st.time * 0.07), fl = 1 + 0.05 * Math.sin(st.time * 1.7) + 0.03 * Math.sin(st.time * 4.1), eTV = Math.max(0.12, 0.8 / Math.pow(R.exposure, 0.85));
  for (const t of casa.circuitos) if (t.tv) { const g = t.grupo, k = cur[t.id]; set(st.G, g, [0.55 + 0.04 * w, 0.4 - 0.04 * w, 0.37], 0.75 * k * fl); set(st.E, g, [1, 1, 1], eTV * k); }
  set(st.E, G.SKY, [0.8, 0.88, 1], 0.42);
  if (moving || !st.key) { st.key = String((st.rev = (st.rev ?? 0) + 1)); R.envDirty.fill(2); }
  else for (const t of casa.circuitos) if (t.tv && cur[t.id] > 0) for (const z of t.comodos) if (R.seen?.includes(z)) R.envDirty[z] = Math.max(1, R.envDirty[z]);
}
// Cada sol calculado acende com os momentos que o usam. O direto, com sombra, é de um só por vez: apaga, troca de lado e volta
// cores por horário: dia, tarde e noite. De dia, no piso da varanda do apartamento, o sol direto soma 3,6 vezes a luz que já chega à sombra
function sol() {
  const cor = [[22.5, 20.7, 18], [18.6, 8.1, 2.85], [0.02, 0.028, 0.045]], pesos = casa.sois.map(() => 0);
  for (const [j, s] of casa.sois.entries()) { const c = [0, 0, 0]; for (const [i, m] of casa.momentos.entries()) if (m.sol === j) { pesos[j] += cur.mode[i]; for (let p = 0; p < 3; p++) for (let k = 0; k < 3; k++) c[k] += cor[p][k] * m.peso[p] * cur.mode[i]; } st.G.set(c, s.grupo * 3); }
  const j = pesos.indexOf(Math.max(...pesos)), g = casa.sois[j].grupo * 3; R.usarSol(j); st.sunC = st.G.subarray(g, g + 3); if (casa.sois.length > 1) st.sunC = st.sunC.map((v) => v * Math.max(0, 2 * pesos[j] - 1) / pesos[j]);
}
const dataDoSol = () => { const [a, m, d] = casa.solReal.data.split('-').map(Number); return `${d}/${m}/${a}`; };
// cena: quais luzes ficam acesas na casa toda. As TVs e a hora do dia não mudam
const luzesDaCasa = () => casa.circuitos.filter((k) => !k.tv), cenaAtual = () => casa.cenas.findIndex((c) => luzesDaCasa().every((k) => !!target[k.id] === c.acesas.includes(k.id)));
function trocarCena() { if (!casa.cenas.length) return; const c = casa.cenas[(cenaAtual() + 1) % casa.cenas.length]; for (const k of luzesDaCasa()) target[k.id] = c.acesas.includes(k.id) ? 1 : 0; toast(`Cena: ${c.nome}`); }
function toggle(id) {
  if (id === 'cena') { trocarCena(); syncUI(); return; }
  if (id === 'time') { target.time = (target.time + 1) % casa.momentos.length; const m = casa.momentos[target.time], noite = m.peso[2] === 1; if (casa.solReal) toast(noite ? 'Noite' : `Sol de ${dataDoSol()} às ${m.nome}. Prédios vizinhos não entram na conta.`); if (noite && !casa.circuitos.some(({ id: k }) => target[k] && !casa.acesas.includes(k))) for (const k of casa.noite) target[k] = 1; } else if (id in target) target[id] = target[id] ? 0 : 1;
  syncUI();
}
let room = -1;
const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`), feminino = (t) => /(a|gem|ção|suíte)$/i.test(t);
function buildBar() { // refaz os botões e a ajuda ao trocar de cômodo
  const bar = $('#bar'), aqui = casa.zones[room], lista = aqui.botoes.map((id) => casa.circuitos.find((c) => c.id === id)), luzes = lista.filter((c) => !c.tv), tvs = lista.length - luzes.length; $('#room').textContent = aqui.name; for (const b of bar.querySelectorAll('[data-light]')) b.remove();
  // na varanda valem as luzes do cômodo que se abre para ela: diz de onde são
  const fora = lista.some((c) => !c.comodos.includes(room)), donos = fora ? [...new Set(lista.flatMap((c) => c.comodos))].map((z) => casa.zones[z].name) : [aqui.name], de = ` ${juntar(donos.map((n) => `${feminino(n) ? 'da' : 'do'} ${n.toLowerCase()}`))}`;
  const oque = [luzes.length && 'luzes', tvs && 'TV'].filter(Boolean).join(' e '); $('#origem').hidden = !fora; $('#origem').textContent = `${oque[0]?.toUpperCase() ?? ''}${oque.slice(1)}${de}`;
  lista.forEach((c, i) => {
    const b = document.createElement('button'), k = document.createElement('kbd'); b.dataset.act = b.dataset.light = c.id; b.dataset.tipo = c.tv ? 'tv' : 'luz'; k.textContent = i + 1; b.append(k, c.nome); b.onclick = () => press(c.id); bar.append(b);
    b.setAttribute('aria-label', `${c.tv ? (/tv/i.test(c.nome) ? c.nome : `TV ${c.nome}`) : `Luz: ${c.nome}`}${fora ? `, ${juntar(c.comodos.map((z) => casa.zones[z].name))}` : ''}`);
  });
  for (const e of document.querySelectorAll('[data-ajuda=luzes]')) e.hidden = !lista.length; $('#teclas').textContent = lista.length > 1 ? `1 ${lista.length > 2 ? 'a' : 'e'} ${lista.length}` : '1'; $('#teclas').nextElementSibling.textContent = `${oque}${de}: ${juntar(lista.map((c) => c.nome))}`;
  $('#botoes').textContent = `${[...(luzes.length ? [`luzes${de}`] : []), ...(tvs ? ['TV'] : []), 'hora do dia'].join(', ').replace(/, ([^,]*)$/, ' e $1')}`; syncUI(); arrumar();
}
// Zoom e analógico ficam entre o que há no alto da tela e as luzes, que podem ocupar mais de uma linha. Faltou altura: o zoom vira um botão e o analógico só aparece sob o dedo.
const alto = { esquerda: 0, direita: 0 }; // quanto quem mostra a página em um iframe cobre no alto de cada lado
function arrumar() {
  const bar = $('#bar'), todos = [...bar.querySelectorAll('button')], n = todos.length; bar.classList.remove('grade'); if (!bar.offsetHeight) return; // interface escondida
  if (todos.at(-1).offsetTop > todos[0].offsetTop + 4) { bar.style.setProperty('--colunas', n < 5 ? 2 : n < 7 ? 3 : 4); bar.classList.add('grade'); } // linhas parelhas, sem botão sozinho
  const b = bar.getBoundingClientRect(), pe = Math.max(innerHeight > 480 ? innerHeight - b.bottom + 94 : 0, innerHeight - b.top + 12), menu = $('#menu').getBoundingClientRect().bottom, livre = (topo) => innerHeight - pe - topo - 8, zoomLivre = livre(Math.max(alto.direita, menu));
  $('#hud').style.setProperty('--pe', `${pe}px`); $('#hud').style.setProperty('--zoom', `${Math.min(190, zoomLivre - 32)}px`); $('#zoombox').classList.toggle('curto', zoomLivre < 128); $('#zoombox').classList.toggle('sem', zoomLivre < 44); $('#stick').classList.toggle('curto', livre(Math.max(alto.esquerda, menu && 40)) < 116);
}
const press = (id) => { toggle(id); label(); canvas.focus(); };
function syncUI() { $('#cena').hidden = !casa.cenas.length; $('#cenaLabel').textContent = `Cena${casa.cenas[cenaAtual()] ? `: ${casa.cenas[cenaAtual()].nome}` : ''}`; $('#timeLabel').textContent = casa.momentos[target.time].nome; for (const b of document.querySelectorAll('[data-light]')) { b.classList.toggle('on', !!target[b.dataset.light]); b.setAttribute('aria-pressed', !!target[b.dataset.light]); } }

// ---------------------------------------------------------------- movimento e colisão
const RAD = 0.2;
function turned(p, [x0, z0, x1, z1, ox, oz, c, s]) { // peça torta: testa no sistema dela e volta
  const dx = p[0] - ox, dz = p[2] - oz, x = c * dx - s * dz, z = s * dx + c * dz, cx = Math.min(x1, Math.max(x0, x)), cz = Math.min(z1, Math.max(z0, z)), d = Math.hypot(x - cx, z - cz); if (d >= RAD) return;
  let nx, nz; if (d > 1e-6) { nx = cx + (x - cx) / d * RAD; nz = cz + (z - cz) / d * RAD; } else { nx = x; nz = z; const o = [[x - x0, 0, x0 - RAD], [x1 - x, 0, x1 + RAD], [z - z0, 1, z0 - RAD], [z1 - z, 1, z1 + RAD]].sort((a, b) => a[0] - b[0])[0]; if (o[1]) nz = o[2]; else nx = o[2]; }
  p[0] = ox + c * nx + s * nz; p[2] = oz - s * nx + c * nz;
}
function collide(p) {
  for (let it = 0; it < 3; it++) for (const c of casa.colliders) {
    if (c.length > 4) { turned(p, c); continue; } const [x0, z0, x1, z1] = c, cx = Math.min(x1, Math.max(x0, p[0])), cz = Math.min(z1, Math.max(z0, p[2])), dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(dx, dz); if (d >= RAD) continue;
    if (d > 1e-6) { p[0] = cx + dx / d * RAD; p[2] = cz + dz / d * RAD; }
    else { const o = [[p[0] - x0, 0, x0 - RAD], [x1 - p[0], 0, x1 + RAD], [p[2] - z0, 2, z0 - RAD], [z1 - p[2], 2, z1 + RAD]].sort((a, b) => a[0] - b[0])[0]; p[o[1]] = o[2]; }
  }
}
const joy = [0, 0], coarse = matchMedia('(pointer: coarse)').matches;
// analógico do toque: a base vai para onde o dedo encosta, o botão segue o dedo e a velocidade cresce com a distância
const STICK = 52, stick = $('#stick'), knob = $('#knob');
function stickMove(p) {
  const dx = p.x - p.x0, dy = p.y - p.y0, d = Math.hypot(dx, dy), k = d > STICK ? STICK / d : 1, v = Math.max(0, Math.min(1, d / STICK) - 0.12) / 0.88; // miolo parado: o dedo nunca fica totalmente imóvel
  joy[0] = d ? dx / d * v : 0; joy[1] = d ? dy / d * v : 0; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; stick.classList.toggle('full', d >= STICK);
}
function stickStart(p) { const r = stick.getBoundingClientRect(); stick.style.transform = `translate(${p.x0 - r.left - r.width / 2}px,${p.y0 - r.top - r.height / 2}px)`; stick.classList.add('on'); stickMove(p); }
function stickEnd() { joy[0] = joy[1] = 0; stick.style.transform = knob.style.transform = ''; stick.classList.remove('on', 'full'); }
const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
let alturaOlhos = 1.62, campo = cam.fov, passeio = false;
function configurarPasseio(altura, graus) {
  passeio = true;
  alturaOlhos = eyeH = altura;
  campo = graus * Math.PI / 180;
  setZoom(1);
  zoom = 1;
  cam.fov = campo;
}
function move(dt) {
  const on = (...c) => (c.some((x) => keys.has(x)) ? 1 : 0); let f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - joy[1], s = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + joy[0];
  const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } const crouch = keys.has('KeyC'), sp = crouch ? 0.8 : on('ShiftLeft', 'ShiftRight') ? 2.6 : 1.5, sn = Math.sin(cam.yaw), cs = Math.cos(cam.yaw), k = reduzir.matches ? 1 : 1 - Math.exp(-dt * (passeio ? (l ? 8 : 14) : 11));
  vel[0] += ((sn * f + cs * s) * sp - vel[0]) * k; vel[1] += ((-cs * f + sn * s) * sp - vel[1]) * k;
  const n = Math.max(1, Math.ceil(Math.hypot(...vel) * dt / 0.05)), o = [cam.p[0], cam.p[2]]; for (let i = 0; i < n; i++) { cam.p[0] += vel[0] * dt / n; cam.p[2] += vel[1] * dt / n; collide(cam.p); }
  bob += Math.hypot(cam.p[0] - o[0], cam.p[2] - o[1]) * 7.2; eyeH += ((crouch ? 0.95 : alturaOlhos) - eyeH) * (reduzir.matches ? 1 : 1 - Math.exp(-dt * 9)); cam.p[1] = eyeH + (reduzir.matches ? 0 : Math.sin(bob)) * 0.008 / zoom * Math.min(1, Math.hypot(...vel));
}
function orient(c = cam) { const { yaw: a, pitch: b } = c, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); c.x = [ca, 0, sa]; c.z = [-sa * cb, -sb, ca * cb]; c.y = [-sa * sb, cb, ca * sb]; }
const look = (dx, dy, s = 0.0021) => { s /= zoom; cam.yaw += dx * s; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch - dy * s)); };

// ---------------------------------------------------------------- zoom: barra na tela, teclas + e −, roda do mouse
const ZMAX = 3, zoomBar = $('#zoom'); let zoom = 1, zoomTo = 1, zoomKey = 0, zoomHeld = 0, zoomCode = '';
function setZoom(z) {
  if (foto?.ativa) return;
  zoomTo = Math.max(1, Math.min(ZMAX, z)); if (zoomTo < 1.02) zoomTo = 1; const t = `${zoomTo.toFixed(1).replace('.0', '').replace('.', ',')}×`; $('#zlevel').textContent = t;
  zoomBar.style.setProperty('--z', Math.log(zoomTo) / Math.log(ZMAX)); zoomBar.setAttribute('aria-valuenow', zoomTo.toFixed(1)); zoomBar.setAttribute('aria-valuetext', t); zoomBar.classList.toggle('on', zoomTo > 1);
}
function stepZoom(dt) { // toque curto na tecla: um degrau; segurando: contínuo
  if (zoomKey && (zoomHeld += dt) > 0.25) setZoom(zoomTo * Math.exp(zoomKey * dt * 1.1)); zoom = reduzir.matches || Math.abs(zoomTo - zoom) < 0.002 ? zoomTo : zoom * Math.pow(zoomTo / zoom, 1 - Math.exp(-dt * 12)); cam.fov = 2 * Math.atan(Math.tan(campo / 2) / zoom);
}
function setupZoom() {
  const pad = 26, at = (e) => { const r = zoomBar.getBoundingClientRect(); setZoom(ZMAX ** ((r.bottom - pad - e.clientY) / (r.height - 2 * pad))); }; let id = null;
  zoomBar.addEventListener('pointerdown', (e) => { if (id !== null) return; if (zoomBar.parentNode.classList.contains('curto')) return setZoom(zoomTo >= ZMAX - 0.01 ? 1 : Math.floor(zoomTo + 1.01)); id = e.pointerId; zoomBar.setPointerCapture(id); at(e); }); zoomBar.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zoomBar.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; canvas.focus(); } });
  canvas.addEventListener('wheel', (e) => { if (!playing) return; e.preventDefault(); setZoom(zoomTo * Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
}

let aim = null;
function pick() {
  const d = cam.z.map((x) => -x); let best = null, bt = 9;
  for (const h of casa.hotspots) { if (!h.zones.includes(room)) continue; const o = h.p.map((x, i) => x - cam.p[i]), t = o[0] * d[0] + o[1] * d[1] + o[2] * d[2]; if (t < 0.1 || t > 4.6) continue; const m = Math.hypot(...o.map((x, i) => x - d[i] * t)); if (m < h.r && t < bt) { bt = t; best = h; } }
  if (best === aim) return; aim = best; $('#dot').classList.toggle('on', !!aim); label();
}
const KEY = coarse ? 'Toque' : 'E', label = () => { $('#prompt').textContent = !aim ? '' : aim.id === 'time' ? `${KEY}: mudar a hora do dia` : `${KEY}: ${target[aim.id] ? 'apagar' : 'acender'} ${aim.name}`.replace('acender TV', 'ligar TV').replace('apagar TV', 'desligar TV'); };
const use = () => { if (aim) { toggle(aim.id); label(); } };

// só um dos dois recebe foco e leitor de tela: o menu ou o 3D. O estilo tira o menu da página quando ele termina de sumir
const menu = (aberto) => { $('#start').classList.toggle('off', !aberto); $('#start').inert = !aberto; canvas.inert = aberto; };
let pararPasseio;
function setupInput() {
  const pt = new Map(); // dedos na tela
  pararPasseio = () => {
    keys.clear();
    zoomKey = 0;
    vel.fill(0);
    pt.clear();
    stickEnd();
  };
  for (const evento of ['blur', 'resize', 'pagehide']) addEventListener(evento, pararPasseio);
  document.addEventListener('visibilitychange', pararPasseio);
  const enter = () => { playing = true; menu(false); $('#hud').hidden = false; canvas.focus(); try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sem captura: arrastar para olhar */ } };
  const leave = () => { playing = false; keys.clear(); zoomKey = 0; pt.clear(); stickEnd(); $('#hud').hidden = true; $('#enter').textContent = 'Continuar'; if (need === 'ok' && !/continuar para/i.test(status.textContent)) status.textContent = convite(); menu(true); $('#enter').focus(); };
  // Durante a foto, a câmera original fica intacta, inclusive o zoom em transição.
  let visita;
  foto = montarFotografia({
    canvas, casa,
    iniciar() {
      if (!playing || !ready) return null;
      visita = { cam, luz: { ...target }, atual: { ...cur, mode: cur.mode.slice() }, hud: $('#hud').hidden, exp: R.exposure, wb: R.wb, lum: R.avgLum };
      playing = false;
      keys.clear(); pt.clear(); stickEnd(); zoomKey = 0; vel.fill(0);
      if (document.pointerLockElement) document.exitPointerLock();
      $('#hud').hidden = true;
      return { ...cam, time: target.time };
    },
    navegar(c) { cam = c; orient(); },
    horario(i) {
      Object.assign(target, visita.luz, { time: i });
      if (casa.momentos[i].peso[2] === 1) for (const id of casa.noite) target[id] = 1;
    },
    async salvar(c) {
      atualizarVista(); await panoramas.esperar();
      orient(c);
      // O download termina antes da transição para a luz final e da atualização dos reflexos.
      const pronta = () => (!loader || loader.ready(R.need)) &&
        R.need.every(z => R.light[z].k === 1 && R.envDirty[z] < 2) &&
        cur.mode[target.time] === 1 && casa.circuitos.every(({ id }) => cur[id] === target[id]);
      return capturarPNG(R, st, c, 3840, 2160, pronta);
    },
    encerrar() {
      cam = visita.cam;
      Object.assign(target, visita.luz);
      Object.assign(cur, visita.atual);
      st.mode = cur.mode;
      st.key = '';
      R.exposure = visita.exp; R.wb = visita.wb; R.avgLum = visita.lum;
      playing = true;
      $('#hud').hidden = visita.hud;
      room = casa.zoneAt(cam.p); buildBar(); canvas.focus();
      visita = null;
    },
  });
  $('#enter').onclick = enter; $('#menu').onclick = leave;
  addEventListener('keydown', (e) => {
    if (foto.ativa) {
      if (e.code === 'Escape' || (e.code === 'KeyF' && !e.repeat)) foto.sair();
      return;
    }
    if (playing && e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey) return foto.entrar();
    if (e.code === 'Escape' && playing && !document.pointerLockElement) return leave(); if (!playing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(Arrow|Space)/.test(e.code) && !(e.code === 'Space' && e.target.closest?.('button'))) e.preventDefault(); keys.add(e.code); if (e.repeat) return;
    const zk = /^[+=]$/.test(e.key) || e.code === 'NumpadAdd' ? 1 : /^[-_−]$/.test(e.key) || e.code === 'NumpadSubtract' ? -1 : 0; if (zk) { zoomKey = zk; zoomCode = e.code; zoomHeld = 0; setZoom(zoomTo * 1.2 ** zk); return; }
    if (e.code === 'KeyE') use(); if (e.code === 'KeyT') toggle('time'); if (e.code === 'KeyL') toggle('cena'); if (e.code === 'KeyH') { $('#hud').hidden = !$('#hud').hidden; if ($('#hud').hidden) canvas.focus(); else arrumar(); } const n = /^Digit([1-9])$/.exec(e.code); const id = n && casa.zones[room].botoes[n[1] - 1]; if (id) toggle(id); label();
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === zoomCode) zoomKey = 0; }); setupZoom(); addEventListener('resize', arrumar); new ResizeObserver(arrumar).observe($('#bar'));
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing) leave(); });
  document.addEventListener('mousemove', (e) => { if (playing && document.pointerLockElement === canvas) look(e.movementX, e.movementY); });
  // sem captura do mouse, ou no toque: arrastar olha; metade esquerda do toque anda
  canvas.addEventListener('pointerdown', (e) => { if (!playing) return; if (document.pointerLockElement === canvas) return use(); canvas.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mv: 0, walk: e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && ![...pt.values()].some((q) => q.walk) }; pt.set(e.pointerId, p); if (p.walk) stickStart(p); });
  canvas.addEventListener('pointermove', (e) => { const p = pt.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.mv += Math.abs(dx) + Math.abs(dy); if (p.walk) stickMove(p); else look(-dx, -dy, 0.0042); });
  const end = (e) => { const p = pt.get(e.pointerId); if (!p) return; pt.delete(e.pointerId); if (p.walk) stickEnd(); else if (e.type === 'pointerup' && p.mv < 6) use(); }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
  $('#bar [data-act=time]').onclick = () => press('time'); $('#cena').onclick = () => press('cena');
}

// ---------------------------------------------------------------- resolução adaptativa: a meta é nunca cair de 60 quadros/s
let step = 0, slow = 0, fast = 0, hold = 0, avgMs = 16, baseMs = 0, capMs = 0; // capMs: ritmo imposto pela tela ou pela economia de bateria (33 ms, por exemplo)
const scaleNow = () => Q.steps[step];
const dims = () => {
  if (foto?.ativa && document.body.classList.contains('quadro')) {
    // a prévia serve para conferir o quadro: usa o teto do nível ativo em qualquer tela, inclusive na do celular
    const k = Math.floor(Math.sqrt(Q.pixels / 144));
    return [16 * k, 9 * k];
  }
  const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(Q.pixels / (innerWidth * innerHeight))); return [Math.round(innerWidth * d), Math.round(innerHeight * d)]; };
const setStep = (n, wait) => { step = n; slow = fast = 0; hold = wait; avgMs = 0; };
function adapt(ms) {
  if (document.hidden || ms > 1500 || st.time < warm) return; hold = Math.max(0, hold - 1); const g = R.timer ? R.gpuMs : 0, last = Q.steps.length - 1; avgMs = avgMs ? avgMs + (ms - avgMs) * 0.08 : ms; if (avgMs < capMs * 0.7) capMs = 0;
  // sobe de volta quando a conta mostra que a próxima resolução ainda cabe em 16,7 ms
  const next = step > 0 ? g * (Q.steps[step - 1] / Q.steps[step]) ** 2 : 0;
  slow = ms > Math.max(18.9, capMs * 1.25) || g > 15.8 ? slow + 1 : Math.max(0, slow - 0.5); fast = ms < Math.max(18.5, capMs * 1.1) && next < 14 ? fast + 1 : Math.max(0, fast - 4);
  if (slow > 18 && step < last) { if (step === 0) baseMs = avgMs; setStep(step + 1, 300); }
  else if (slow > 90 && step === last) {
    // desenhar bem menos não ajudou: o limite não é a placa de vídeo (tela de 30 Hz, economia de bateria), então volta à nitidez máxima e aceita esse ritmo
    if (avgMs > baseMs * 0.85) { capMs = avgMs; setStep(0, 0); } else if (picked === 'auto' && level !== ORDER.at(-1)) lower();
  } else if (!hold && fast > (R.timer ? 180 : 1200) && step > 0) setStep(step - 1, 180);
}

// ---------------------------------------------------------------- nível de qualidade
let measured = 0, index = null, picked = choice(), level = '', autoLevel = '', loader = null, ready = false, entered = false, turn = 0, warm = 2, need = [], toastT = 0;
const session = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };
const toast = (t) => { $('#toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').textContent = ''; }, 5000); };
const megabytes = (id) => index.niveis && Math.round(index.niveis[LEVELS[id].light].comodos.reduce((a, c) => a + c.bytes, index.niveis[LEVELS[id].light].direcoes?.bytes ?? 0) / 1e6);
function showQuality() {
  for (const r of document.querySelectorAll('#quality input')) r.checked = r.value === picked;
  if (!level || !index) return; const L = LEVELS[level], w = Math.round(Math.sqrt(L.pixels * 16 / 9));
  $('#qinfo').textContent = `${picked === 'auto' ? `Usando ${L.name} neste aparelho` : `Para ${L.hint}`}. Imagem de até ${w} × ${Math.round(w * 9 / 16)}${index.niveis ? `, ${megabytes(level)} MB para a casa toda` : ''}.`;
}
function build(id) { // monta tudo para um nível; o que havia na placa de vídeo é solto antes
  panoramas.selecionar(null); momento = -1;
  const light = index.niveis?.[LEVELS[id].light], old = R && { e: R.exposure, l: R.avgLum, wb: R.wb }; loader?.dispose(); loader = null; R?.dispose();
  level = id; Q = LEVELS[id]; session.set('montando', id); let scene; if (light) { const codes = unpackCodes(light.medidas); if (codes.length === countPatches(casa)) scene = buildScene(casa, { width: light.largura, codes }); if (scene?.hash !== light.hash) { index = {}; return build(id); } } else scene = buildScene(casa); // a planta mudou depois do cálculo: usa a luz provisória
  R = new Renderer(canvas, Q, casa, piso); R.setScene(scene, light ? light.comodos.map((c) => c.media) : luzProvisoria(casa)); if (old) { R.exposure = old.e; R.avgLum = old.l; R.wb = old.wb; } setStep(0, 0); warm = st.time + 2; orient(); updateLights(0); R.resize(...dims(), scaleNow());
}
// tempo por quadro com a GPU sincronizada
function bench(n = 30, scale = scaleNow()) { const g = R.gl, b = new Uint8Array(4), fin = () => { g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); }; R.resize(R.W, R.H, scale); R.render(st, cam); fin(); const t = performance.now(); let k = 0; while (k < n && (k < 2 || performance.now() - t < 1500)) { R.render(st, cam); fin(); k++; } return +((performance.now() - t) / k).toFixed(2); }
const FITS = 18; // ms na posição inicial; um pouco acima de 16,7 ainda serve, porque a resolução automática cobre a diferença
async function apply(quality) {
  const me = ++turn, pause = async (t) => { status.textContent = t; await new Promise((r) => setTimeout(r, 30)); return me === turn; }; picked = quality; ready = false; showQuality();
  if (!(await pause('Montando os móveis…'))) return; let id = picked === 'auto' ? autoLevel || guess(openGL(canvas)) : picked;
  await carregarFotos(LEVELS[id].tex); if (me !== turn) return;
  for (;;) {
    await Promise.all([carregarTexturasDosModelos(casa.camadas, LEVELS[id].mod), carregarExtras(extrasDe(casa.planta), LEVELS[id].tex)]); if (me !== turn) return;
    build(id); showQuality(); if (picked !== 'auto' || autoLevel) break; if (!(await pause('Medindo este aparelho…'))) return;
    while (!R.cabe) { await new Promise((r) => setTimeout(r, 100)); if (me !== turn) return; R.resize(...dims(), scaleNow()); } // sem desenhar, a medida sairia zero e escolheria a Alta
    bench(3); const ms = measured = Math.min(bench(5), bench(5), bench(5)); if (ms <= FITS || id === ORDER.at(-1)) break; id = below(id, ms > 45 ? 2 : 1); // só depois baixa a luz, já no nível certo
  }
  const atlas = index.niveis?.[Q.light]?.direcoes;
  if (atlas) {
    status.textContent = 'Carregando a luz direcional…';
    try {
      const url = new URL(`../assets/luz/${casa.id}/${atlas.arquivo}`, import.meta.url);
      const resposta = await fetch(url);
      if (!resposta.ok) throw Error('HTTP ' + resposta.status);
      const fluxo = resposta.body.pipeThrough(new DecompressionStream('gzip'));
      const dados = new Uint8Array(await new Response(fluxo).arrayBuffer());
      if (me !== turn) return;
      R.direcoes(dados);
      R.contato60 = R.natural60 = true;
    } catch (erro) {
      if (me !== turn) return;
      console.warn('Luz direcional indisponível. Mantida a iluminação difusa.', erro);
    }
  }
  if (picked === 'auto') autoLevel = id; loader = index.niveis ? new LightLoader(R, index.niveis[Q.light], Q.memory) : null; need = null; ready = true; showQuality();
}
const fail = (e) => { console.error(e); ready = false; status.textContent = e.message; };
const change = (quality) => { setChoice(quality); apply(quality).catch(fail); };
function lower() { autoLevel = below(level); rememberAuto(autoLevel); toast(`Qualidade ${LEVELS[autoLevel].name}, para manter o movimento fluido`); apply('auto').catch(fail); }
// faltou memória de vídeo ou a página caiu enquanto montava: na volta, um nível abaixo
function crashed(id) { const low = below(id); rememberAuto(low); setChoice('auto'); picked = 'auto'; session.set('aviso', `A qualidade ${LEVELS[id].name} não coube neste aparelho, então voltei para a automática.`); }
function lost(e) {
  e.preventDefault(); ready = false; turn++; const n = Number(session.get('quedas') ?? 0) + 1; session.set('quedas', String(n)); session.set('montando', null); crashed(level);
  if (n <= 3) location.reload(); else { menu(true); status.textContent = 'A placa de vídeo parou de responder. Feche outras abas e recarregue a página.'; }
}

let paused = false, last = 0, acc = 0, cnt = 0, first = true;
// exposição que o olho busca para o brilho médio do quadro
function alvoExposicao() {
  const noite = casa.momentos.reduce((s, m, i) => s + cur.mode[i] * m.peso[2], 0); // à noite a imagem fica mais escura de propósito
  const want = Math.max(0.8, 0.6 * (1 - 0.25 * noite) * Math.pow(R.avgLum, -0.74));
  return want > 16 ? Math.min(36, 4 * Math.sqrt(want)) : want; // no escuro o olho se adapta só em parte
}
function advance(dt, tempoLuz = dt) {
  st.brisa = permitirBrisa && !movimentoReduzido.matches && !foto?.ativa;
  st.time += dt; if (!foto?.ativa) stepZoom(dt); if (playing) move(dt); else if (!$('#start').classList.contains('off') && first) cam.yaw += Math.sin(st.time * 0.22) * dt * 0.02; orient(); updateLights(tempoLuz);
  R.semVinheta = !!foto?.ativa;
  if (foto?.fixa) return;
  if (R.avgLum) { R.exposure *= Math.pow(alvoExposicao() / R.exposure, 1 - Math.exp(-tempoLuz * 2.2)); }
  const branco = R.alvoBranco(), k = 1 - Math.exp(-tempoLuz * 2.2); if (branco) R.wb = R.wb ? R.wb.map((v, i) => v + (branco[i] - v) * k) : branco; // a cor acompanha como a exposição, sem pular entre cômodos
}
function lightStatus(dt) { // na tela inicial: espera só os cômodos à vista; os outros continuam chegando depois
  if (!loader) { if (need !== 'ok') entrar('Luz provisória: rode "npm run bake" para calcular a definitiva. '); return; }
  const here = casa.zoneAt(cam.p), part = (z) => (z === here ? 2 : R.share.get(z) ?? 0), seen = [here, ...R.need.filter((z) => z !== here)].sort((a, b) => part(b) - part(a)); need ??= seen.filter((z) => part(z) > 0.15);
  loader.update(seen, here, dt, { all: !playing, only: need === 'ok' ? null : need }); if (loader.error) status.textContent = loader.error;
  if (need === 'ok') return; if (!loader.ready(need)) { if (!loader.error) status.textContent = `Carregando a iluminação… ${Math.round(100 * loader.progress(need))}%`; return; }
  entrar();
}
const convite = () => `${matchMedia('(pointer: coarse)').matches ? 'Toque' : 'Clique'} em ${entered ? 'Continuar' : 'Entrar'} para explorar ${feminino(casa.tipo) ? 'a' : 'o'} ${casa.tipo}.`;
function entrar(extra = velha ? 'A luz é de antes da última mudança na planta: rode "npm run bake" para atualizar. ' : '') {
  need = 'ok'; session.set('montando', null); if (!entered) { R.skipFade(); const t = performance.now(); for (let i = 0; i < 96 && performance.now() - t < 400; i++) R.stepEnv(st); }
  const note = session.get('aviso'); session.set('aviso', null); status.textContent = `${note ? `${note} ` : ''}${extra}${convite()}`; $('#enter').hidden = false;
}
function frame(t) {
  requestAnimationFrame(frame); if (paused || !ready) { last = t; return; } R.resize(...dims(), scaleNow()); if (!R.cabe) { last = t; return; }
  const ms = Math.max(1, t - last), dt = Math.min(0.05, ms / 1000); last = t; if (!foto.ativa) adapt(ms); if (!ready) return; R.resize(...dims(), scaleNow());
  // Em quadros demorados o limite de deslocamento protege a colisão.
  // A exposição e a transição de horário acompanham o tempo efetivamente decorrido.
  R.quadroLento = R.natural60 && !foto.ativa && ms > 200;
  advance(dt, R.natural60 ? Math.min(.8, ms / 1000) : dt); const z = casa.zoneAt(cam.p); if (z !== room) { room = z; buildBar(); } if (playing) pick(); R.render(st, cam); lightStatus(dt);
  acc += ms; if (++cnt && acc > 500) { $('#fps').textContent = `${Math.round(1000 * cnt / acc)} FPS`; acc = cnt = 0; }
}

// abre uma planta e a luz calculada para ela. Sem luz, ou se a planta mudou depois do cálculo, a casa abre com uma luz média por cômodo
async function abrir(id) {
  const get = async (path) => { const r = await fetch(new URL(`../${path}`, import.meta.url)); return r.ok ? r.json() : null; };
  const [planta, luz] = await Promise.all([get(`plantas/${id}.json`), get(`assets/luz/${id}/indice.json`)]); if (!planta) throw new Error(`Não encontrei a planta "${id}" em plantas/.`);
  await carregarModelos(modelosDe(planta)); casa = montarCasa(planta); index = luz ?? {}; velha = !!luz && luz.assinatura !== assinatura(planta);
  const altura = new URLSearchParams(location.search).get('altura'); piso = /^\d+(\.\d+)?$/.test(altura ?? '') ? Number(altura) : casa.piso; // ?altura=41 abre com a vista de um piso a 41 m da rua
  Object.assign(target, initial()); Object.assign(cur, off()); st.G = new Float32Array(casa.grupos * 3); st.E = new Float32Array(casa.grupos * 3);
  const s = casa.inicio; cam.p = [s.em[0], eyeH, s.em[1]]; cam.yaw = Math.PI - (s.giro ?? 180) * Math.PI / 180; cam.pitch = (s.inclina ?? -6) * Math.PI / 180;
  cur.mode = st.mode = casa.momentos.map((_, i) => +(i === 0)); $('#horas').textContent = casa.momentos.map((m) => m.nome.toLowerCase()).join(', '); $('#sol').hidden = !casa.solReal;
  if (casa.solReal) $('#sol').textContent = `Sol calculado para ${dataDoSol()}, às ${juntar(casa.sois.map((s) => s.nome))}, no lugar do imóvel. Prédios vizinhos, relevo e nuvens não entram na conta.`;
  document.title = `${casa.nome} 3D`; canvas.setAttribute('aria-label', `${casa.nome}, 3D navegável`); $('#start h1').textContent = casa.nome;
}
async function boot() {
  if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador é antigo demais. Atualize-o para abrir esta página.');
  if (!openGL(canvas)) throw new Error('Este navegador não oferece WebGL2.');
  const was = session.get('montando'); if (LEVELS[was] && was !== ORDER.at(-1)) crashed(was); session.set('montando', null);
  carregarFotos(LEVELS[picked === 'auto' ? guess(openGL(canvas)) : picked].tex); // começam a baixar já, junto com a planta, no tamanho do nível
  addEventListener('pagehide', () => session.set('montando', null)); canvas.addEventListener('webglcontextlost', lost);
  for (const r of document.querySelectorAll('#quality input')) r.onchange = () => { if (index) change(r.value); else { picked = r.value; setChoice(picked); } }; showQuality();
  menu(true); await abrir(/^[a-z0-9-]+$/.exec(new URLSearchParams(location.search).get('planta') ?? '')?.[0] ?? 'apartamento');
  setupInput(); $('#enter').addEventListener('click', () => { first = false; entered = true; }); await apply(picked);
  // utilitários de teste usados pelo console
  window.casa = { configurarPasseio, pararPasseio, get dados() { return casa; }, caixas: () => caixas(casa), get cam() { return cam; }, foto, setZoom, get zoom() { return zoom; }, get zoomAlvo() { return zoomTo; }, target, cur, st, collide, keys, syncUI, bench, change, get R() { return R; }, get loader() { return loader; }, get level() { return level; }, get ready() { return need === 'ok'; }, get measured() { return measured; }, get step() { return step; }, set step(v) { setStep(v, 1e9); }, set playing(v) { playing = v; }, set paused(v) { paused = v; }, vista,
    get origemVista() { atualizarVista(); return panoramas.origem; },
    esperarVista() { atualizarVista(); return panoramas.esperar(); },
    // outras cores, a partir das da planta (formato em planta.js, em trocar); {} volta às originais. A luz não é recalculada
    pintar(trocas) { const mudou = repintar(casa, montarCasa(trocar(casa.planta, trocas))); if (mudou.length) R?.repintar(mudou, casa.malha.patches); },
    // leva exposição e branco direto ao alvo da última leitura, sem a adaptação gradual; para fotos em sequência, chame a cada quadro até pararem
    assentar() { if (foto.fixa) return; if (R.avgLum) R.exposure = alvoExposicao(); const branco = R.alvoBranco(); if (branco) R.wb = [...branco]; },
    reservar(esquerda, direita) { Object.assign(alto, { esquerda, direita }); arrumar(); },
    // foto: posição, direção e luzes
    async shot(p, yaw, pitch, o = {}, optica = null) { paused = true; $('#start').style.display = 'none'; cam.p = p.slice(); cam.yaw = yaw; cam.pitch = pitch; Object.assign(target, { time: 0, ...initial() }, o); step = 0; R.resize(...dims(), scaleNow()); for (let i = 0; i < 60; i++) { await new Promise((r) => requestAnimationFrame(r)); advance(0.08); if (optica) Object.assign(cam, optica); R.render(st, cam); lightStatus(0.08); } },
  };
  requestAnimationFrame(frame);
}
boot().catch(fail);
