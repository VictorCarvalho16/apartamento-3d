import { Renderer, openGL } from './renderer.js';
import { buildScene, COLLIDERS, HOTSPOTS } from './scene.js';
import { ZONES, Z, zoneAt } from './layout.js';
import { NUM_GROUPS, G } from './materials.js';
import { LEVELS, ORDER, below, choice, setChoice, rememberAuto, guess } from './quality.js';
import { LightLoader } from './loader.js';
import { unpackCodes } from './luz.js';

const $ = (s) => document.querySelector(s), canvas = $('#c'), status = $('#status');
const MODES = ['Dia', 'Entardecer', 'Noite'];
// todas as luzes da casa; os botões e as teclas de número mostram as do cômodo onde você está
const LIGHTS = { ceil: 'Teto', bed: 'Abajures', desk: 'Mesa', tv: 'TV', liv: 'Sala', lamp: 'Luminária', din: 'Jantar', kit: 'Cozinha', tv2: 'TV', bath: 'Banheiro' }, LIGHT_KEYS = Object.keys(LIGHTS);
const BAR = { [Z.BED]: ['ceil', 'bed', 'desk', 'tv'], [Z.SOC]: ['liv', 'lamp', 'din', 'kit', 'tv2'], [Z.BATH]: ['bath'], [Z.BALC]: ['liv', 'lamp', 'din', 'kit', 'tv2'] };
const off = () => Object.fromEntries(LIGHT_KEYS.map((k) => [k, 0]));
const target = { time: 0, ...off(), bath: 1 }, cur = { mode: [1, 0, 0], ...off() };
const cam = { p: [-1.45, 1.62, 6.5], yaw: 0.62, pitch: -0.1, fov: 1.15, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const st = { G: new Float32Array(NUM_GROUPS * 3), E: new Float32Array(NUM_GROUPS * 3), mode: cur.mode, skyK: 1, time: 0, key: '' };
let R, Q = LEVELS.alta, playing = false, eyeH = 1.62, bob = 0; const vel = [0, 0], keys = new Set();

// ---------------------------------------------------------------- luz
function updateLights(dt) {
  const k = 1 - Math.exp(-dt * 3.2); let moving = false;
  for (let i = 0; i < 3; i++) { const d = (target.time === i ? 1 : 0) - cur.mode[i]; cur.mode[i] += Math.abs(d) < 0.002 ? d : d * k; moving ||= Math.abs(d) > 0.002; }
  for (const n of LIGHT_KEYS) { const d = target[n] - cur[n]; cur[n] += Math.abs(d) < 0.004 ? d : d * Math.min(1, k * 4); moving ||= Math.abs(d) > 0.004; }
  const [d, e, n] = cur.mode, set = (a, g, c, s) => { for (let i = 0; i < 3; i++) a[g * 3 + i] = c[i] * s; };
  const mix = (a, b, c) => [0, 1, 2].map((i) => a[i] * d + b[i] * e + c[i] * n);
  set(st.G, G.SKY, mix([1.62, 1.7, 1.8], [0.95, 0.66, 0.62], [0.011, 0.014, 0.024]), 1);
  set(st.G, G.SUN, mix([7.5, 6.9, 6.0], [6.2, 2.7, 0.95], [0.02, 0.028, 0.045]), 1);
  set(st.G, G.CEIL, [1, 0.86, 0.68], 30 * cur.ceil); set(st.E, G.CEIL, [1, 0.88, 0.72], 3.2 * cur.ceil);
  set(st.G, G.BED, [1, 0.67, 0.36], 0.42 * cur.bed); set(st.E, G.BED, [1, 0.66, 0.34], 1.15 * cur.bed);
  set(st.G, G.DESK, [1, 0.8, 0.55], 26 * cur.desk); set(st.E, G.DESK, [1, 0.82, 0.6], 7 * cur.desk);
  set(st.G, G.LIV, [1, 0.85, 0.66], 125 * cur.liv); set(st.E, G.LIV, [1, 0.88, 0.72], 7 * cur.liv);
  set(st.G, G.LAMP, [1, 0.67, 0.36], 1.05 * cur.lamp); set(st.E, G.LAMP, [1, 0.66, 0.34], 1.15 * cur.lamp);
  set(st.G, G.DIN, [1, 0.72, 0.42], 0.75 * cur.din); set(st.E, G.DIN, [1, 0.74, 0.45], 9 * cur.din);
  set(st.G, G.KIT, [1, 0.88, 0.72], 62 * cur.kit); set(st.E, G.KIT, [1, 0.9, 0.76], 7 * cur.kit);
  set(st.G, G.BATH, [1, 0.91, 0.78], 24 * cur.bath); set(st.E, G.BATH, [1, 0.92, 0.8], 4 * cur.bath);
  // cor média da imagem das TVs ilumina o cômodo
  const w = 0.5 + 0.5 * Math.sin(st.time * 0.07), fl = 1 + 0.05 * Math.sin(st.time * 1.7) + 0.03 * Math.sin(st.time * 4.1), eTV = Math.max(0.12, 0.8 / Math.pow(R.exposure, 0.85));
  for (const [g, k] of [[G.TV, cur.tv], [G.TV2, cur.tv2]]) { set(st.G, g, [0.55 + 0.04 * w, 0.4 - 0.04 * w, 0.37], 0.75 * k * fl); set(st.E, g, [1, 1, 1], eTV * k); }
  set(st.E, G.SKY, [0.8, 0.88, 1], 0.42);
  if (moving || !st.key) { st.key = String((st.rev = (st.rev ?? 0) + 1)); R.envDirty.fill(2); }
  else for (const [z, k] of [[Z.BED, cur.tv], [Z.SOC, cur.tv2]]) if (k > 0 && R.seen?.includes(z)) R.envDirty[z] = Math.max(1, R.envDirty[z]);
}
function toggle(id) {
  if (id === 'time') { target.time = (target.time + 1) % 3; if (target.time === 2 && !LIGHT_KEYS.some((k) => k !== 'bath' && target[k])) target.bed = target.lamp = target.din = 1; } else if (id in target) target[id] = target[id] ? 0 : 1;
  syncUI();
}
let room = -1;
function buildBar() { // refaz os botões ao trocar de cômodo
  const bar = $('#bar'); $('#room').textContent = ZONES[room].name; for (const b of bar.querySelectorAll('[data-light]')) b.remove();
  BAR[room].forEach((id, i) => { const b = document.createElement('button'), k = document.createElement('kbd'); b.dataset.act = b.dataset.light = id; k.textContent = i + 1; b.append(k, LIGHTS[id]); b.onclick = () => press(id); bar.append(b); }); syncUI();
}
const press = (id) => { toggle(id); label(); canvas.focus(); };
function syncUI() { $('#timeLabel').textContent = MODES[target.time]; for (const b of document.querySelectorAll('[data-light]')) { b.classList.toggle('on', !!target[b.dataset.light]); b.setAttribute('aria-pressed', !!target[b.dataset.light]); } }

// ---------------------------------------------------------------- movimento e colisão
const RAD = 0.2;
export function collide(p) {
  for (let it = 0; it < 3; it++) for (const [x0, z0, x1, z1] of COLLIDERS) {
    const cx = Math.min(x1, Math.max(x0, p[0])), cz = Math.min(z1, Math.max(z0, p[2])), dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(dx, dz); if (d >= RAD) continue;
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
function move(dt) {
  const on = (...c) => (c.some((x) => keys.has(x)) ? 1 : 0); let f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - joy[1], s = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + joy[0];
  const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } const crouch = keys.has('KeyC'), sp = crouch ? 0.8 : on('ShiftLeft', 'ShiftRight') ? 2.6 : 1.5, sn = Math.sin(cam.yaw), cs = Math.cos(cam.yaw), k = 1 - Math.exp(-dt * 11);
  vel[0] += ((sn * f + cs * s) * sp - vel[0]) * k; vel[1] += ((-cs * f + sn * s) * sp - vel[1]) * k;
  const n = Math.max(1, Math.ceil(Math.hypot(...vel) * dt / 0.05)), o = [cam.p[0], cam.p[2]]; for (let i = 0; i < n; i++) { cam.p[0] += vel[0] * dt / n; cam.p[2] += vel[1] * dt / n; collide(cam.p); }
  bob += Math.hypot(cam.p[0] - o[0], cam.p[2] - o[1]) * 7.2; eyeH += ((crouch ? 0.95 : 1.62) - eyeH) * (1 - Math.exp(-dt * 9)); cam.p[1] = eyeH + Math.sin(bob) * 0.008 / zoom * Math.min(1, Math.hypot(...vel));
}
function orient() { const { yaw: a, pitch: b } = cam, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); cam.x = [ca, 0, sa]; cam.z = [-sa * cb, -sb, ca * cb]; cam.y = [-sa * sb, cb, ca * sb]; }
const look = (dx, dy, s = 0.0021) => { s /= zoom; cam.yaw += dx * s; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch - dy * s)); };

// ---------------------------------------------------------------- zoom: barra na tela, teclas + e −, roda do mouse
const FOV = cam.fov, ZMAX = 3, zoomBar = $('#zoom'); let zoom = 1, zoomTo = 1, zoomKey = 0, zoomHeld = 0, zoomCode = '';
function setZoom(z) {
  zoomTo = Math.max(1, Math.min(ZMAX, z)); if (zoomTo < 1.02) zoomTo = 1; const t = `${zoomTo.toFixed(1).replace('.0', '').replace('.', ',')}×`; $('#zlevel').textContent = t;
  zoomBar.style.setProperty('--z', Math.log(zoomTo) / Math.log(ZMAX)); zoomBar.setAttribute('aria-valuenow', zoomTo.toFixed(1)); zoomBar.setAttribute('aria-valuetext', t); zoomBar.classList.toggle('on', zoomTo > 1);
}
function stepZoom(dt) { // toque curto na tecla: um degrau; segurando: contínuo
  if (zoomKey && (zoomHeld += dt) > 0.25) setZoom(zoomTo * Math.exp(zoomKey * dt * 1.1)); zoom = Math.abs(zoomTo - zoom) < 0.002 ? zoomTo : zoom * Math.pow(zoomTo / zoom, 1 - Math.exp(-dt * 12)); cam.fov = 2 * Math.atan(Math.tan(FOV / 2) / zoom);
}
function setupZoom() {
  const pad = 26, at = (e) => { const r = zoomBar.getBoundingClientRect(); setZoom(ZMAX ** ((r.bottom - pad - e.clientY) / (r.height - 2 * pad))); }; let id = null;
  zoomBar.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; zoomBar.setPointerCapture(id); at(e); }); zoomBar.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); });
  for (const n of ['pointerup', 'pointercancel']) zoomBar.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; canvas.focus(); } });
  canvas.addEventListener('wheel', (e) => { if (!playing) return; e.preventDefault(); setZoom(zoomTo * Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
}

let aim = null;
function pick() {
  const d = cam.z.map((x) => -x); let best = null, bt = 9;
  for (const h of HOTSPOTS) { if (!h.zones.includes(room)) continue; const o = h.p.map((x, i) => x - cam.p[i]), t = o[0] * d[0] + o[1] * d[1] + o[2] * d[2]; if (t < 0.1 || t > 4.6) continue; const m = Math.hypot(...o.map((x, i) => x - d[i] * t)); if (m < h.r && t < bt) { bt = t; best = h; } }
  if (best === aim) return; aim = best; $('#dot').classList.toggle('on', !!aim); label();
}
const KEY = coarse ? 'Toque' : 'E', label = () => { $('#prompt').textContent = !aim ? '' : aim.id === 'time' ? `${KEY}: mudar a hora do dia` : `${KEY}: ${target[aim.id] ? 'apagar' : 'acender'} ${aim.name}`.replace('acender TV', 'ligar TV').replace('apagar TV', 'desligar TV'); };
const use = () => { if (aim) { toggle(aim.id); label(); } };

function setupInput() {
  const pt = new Map(); // dedos na tela
  const enter = () => { playing = true; $('#start').classList.add('off'); $('#hud').hidden = false; canvas.focus(); try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sem captura: arrastar para olhar */ } };
  const leave = () => { playing = false; keys.clear(); zoomKey = 0; pt.clear(); stickEnd(); $('#hud').hidden = true; $('#start').classList.remove('off'); $('#enter').textContent = 'Continuar'; };
  $('#enter').onclick = enter; $('#menu').onclick = leave;
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && playing && !document.pointerLockElement) return leave(); if (!playing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys.add(e.code); if (e.repeat) return;
    const zk = /^[+=]$/.test(e.key) || e.code === 'NumpadAdd' ? 1 : /^[-_−]$/.test(e.key) || e.code === 'NumpadSubtract' ? -1 : 0; if (zk) { zoomKey = zk; zoomCode = e.code; zoomHeld = 0; setZoom(zoomTo * 1.2 ** zk); return; }
    if (e.code === 'KeyE') use(); if (e.code === 'KeyT') toggle('time'); if (e.code === 'KeyH') $('#hud').hidden = !$('#hud').hidden; const n = /^Digit([1-9])$/.exec(e.code); if (n && BAR[room][n[1] - 1]) toggle(BAR[room][n[1] - 1]); label();
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === zoomCode) zoomKey = 0; }); addEventListener('blur', () => { keys.clear(); zoomKey = 0; }); setupZoom();
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing) leave(); });
  document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) look(e.movementX, e.movementY); });
  // sem captura do mouse, ou no toque: arrastar olha; metade esquerda do toque anda
  canvas.addEventListener('pointerdown', (e) => { if (!playing) return; if (document.pointerLockElement === canvas) return use(); canvas.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mv: 0, walk: e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && ![...pt.values()].some((q) => q.walk) }; pt.set(e.pointerId, p); if (p.walk) stickStart(p); });
  canvas.addEventListener('pointermove', (e) => { const p = pt.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.mv += Math.abs(dx) + Math.abs(dy); if (p.walk) stickMove(p); else look(-dx, -dy, 0.0042); });
  const end = (e) => { const p = pt.get(e.pointerId); if (!p) return; pt.delete(e.pointerId); if (p.walk) stickEnd(); else if (p.mv < 6) use(); }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  $('#bar [data-act=time]').onclick = () => press('time');
}

// ---------------------------------------------------------------- resolução adaptativa: a meta é nunca cair de 60 quadros/s
let step = 0, slow = 0, fast = 0, hold = 0, avgMs = 16, baseMs = 0, capMs = 0; // capMs: ritmo imposto pela tela ou pela economia de bateria (33 ms, por exemplo)
const scaleNow = () => Q.steps[step];
const dims = () => { const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(Q.pixels / (innerWidth * innerHeight))); return [Math.round(innerWidth * d), Math.round(innerHeight * d)]; };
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
const megabytes = (id) => Math.round(index.niveis[LEVELS[id].light].comodos.reduce((a, c) => a + c.bytes, 0) / 1e6);
function showQuality() {
  for (const r of document.querySelectorAll('#quality input')) r.checked = r.value === picked;
  if (!level || !index) return; const L = LEVELS[level], w = Math.round(Math.sqrt(L.pixels * 16 / 9));
  $('#qinfo').textContent = `${picked === 'auto' ? `Usando ${L.name} neste aparelho` : `Para ${L.hint}`}. Imagem de até ${w} × ${Math.round(w * 9 / 16)}, ${megabytes(level)} MB para a casa toda.`;
}
function build(id) { // monta tudo para um nível; o que havia na placa de vídeo é solto antes
  const light = index.niveis[LEVELS[id].light], old = R && { e: R.exposure, l: R.avgLum }; loader?.dispose(); loader = null; R?.dispose();
  level = id; Q = LEVELS[id]; session.set('montando', id); const scene = buildScene({ width: light.largura, codes: unpackCodes(light.medidas) });
  if (scene.hash !== light.hash) throw new Error('A cena mudou depois do pré-cálculo da luz. Rode "npm run bake".');
  R = new Renderer(canvas, Q); R.setScene(scene, light.comodos.map((c) => c.media)); if (old) { R.exposure = old.e; R.avgLum = old.l; } setStep(0, 0); warm = st.time + 2; orient(); updateLights(0); R.resize(...dims(), scaleNow());
}
// tempo por quadro com a GPU sincronizada
function bench(n = 30, scale = scaleNow()) { const g = R.gl, b = new Uint8Array(4), fin = () => { g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); }; R.resize(R.W, R.H, scale); R.render(st, cam); fin(); const t = performance.now(); let k = 0; while (k < n && (k < 2 || performance.now() - t < 1500)) { R.render(st, cam); fin(); k++; } return +((performance.now() - t) / k).toFixed(2); }
const FITS = 18; // ms na posição inicial; um pouco acima de 16,7 ainda serve, porque a resolução automática cobre a diferença
async function apply(quality) {
  const me = ++turn, pause = async (t) => { status.textContent = t; await new Promise((r) => setTimeout(r, 30)); return me === turn; }; picked = quality; ready = false; showQuality();
  if (!(await pause('Montando os móveis…'))) return; let id = picked === 'auto' ? autoLevel || guess(openGL(canvas)) : picked;
  for (;;) {
    build(id); showQuality(); if (picked !== 'auto' || autoLevel) break; if (!(await pause('Medindo este aparelho…'))) return;
    bench(3); const ms = measured = Math.min(bench(5), bench(5), bench(5)); if (ms <= FITS || id === ORDER.at(-1)) break; id = below(id, ms > 45 ? 2 : 1); // só depois baixa a luz, já no nível certo
  }
  if (picked === 'auto') autoLevel = id; loader = new LightLoader(R, index.niveis[Q.light], Q.memory); need = null; ready = true; showQuality();
}
const fail = (e) => { console.error(e); ready = false; status.textContent = e.message; };
const change = (quality) => { setChoice(quality); apply(quality).catch(fail); };
function lower() { autoLevel = below(level); rememberAuto(autoLevel); toast(`Qualidade ${LEVELS[autoLevel].name}, para manter o movimento fluido`); apply('auto').catch(fail); }
// faltou memória de vídeo ou a página caiu enquanto montava: na volta, um nível abaixo
function crashed(id) { const low = below(id); rememberAuto(low); setChoice('auto'); picked = 'auto'; session.set('aviso', `A qualidade ${LEVELS[id].name} não coube neste aparelho, então voltei para a automática.`); }
function lost(e) {
  e.preventDefault(); ready = false; turn++; const n = Number(session.get('quedas') ?? 0) + 1; session.set('quedas', String(n)); session.set('montando', null); crashed(level);
  if (n <= 3) location.reload(); else { $('#start').classList.remove('off'); status.textContent = 'A placa de vídeo parou de responder. Feche outras abas e recarregue a página.'; }
}

let paused = false, last = 0, acc = 0, cnt = 0, first = true;
function advance(dt) {
  st.time += dt; stepZoom(dt); if (playing) move(dt); else if (!$('#start').classList.contains('off') && first) cam.yaw += Math.sin(st.time * 0.22) * dt * 0.02; orient(); updateLights(dt);
  if (R.avgLum) { const want = Math.min(14, Math.max(0.8, 0.38 * Math.pow(R.avgLum, -0.74))); R.exposure *= Math.pow(want / R.exposure, 1 - Math.exp(-dt * 2.2)); }
}
function lightStatus(dt) { // na tela inicial: espera só os cômodos à vista; os outros continuam chegando depois
  const here = zoneAt(cam.p), part = (z) => (z === here ? 2 : R.share.get(z) ?? 0), seen = [here, ...R.need.filter((z) => z !== here)].sort((a, b) => part(b) - part(a)); need ??= seen.filter((z) => part(z) > 0.15);
  loader.update(seen, here, dt, { all: !playing, only: need === 'ok' ? null : need }); if (loader.error) status.textContent = loader.error;
  if (need === 'ok') return; if (!loader.ready(need)) { if (!loader.error) status.textContent = `Carregando a iluminação… ${Math.round(100 * loader.progress(need))}%`; return; }
  need = 'ok'; session.set('montando', null); if (!entered) { R.skipFade(); const t = performance.now(); for (let i = 0; i < 96 && performance.now() - t < 400; i++) R.stepEnv(st); }
  const note = session.get('aviso'); session.set('aviso', null); status.textContent = `${note ? `${note} ` : ''}${matchMedia('(pointer: coarse)').matches ? 'Toque' : 'Clique'} em ${entered ? 'Continuar' : 'Entrar'} para andar pelo apartamento.`; $('#enter').hidden = false;
}
function frame(t) {
  requestAnimationFrame(frame); if (paused || !ready) { last = t; return; } const ms = Math.max(1, t - last), dt = Math.min(0.05, ms / 1000); last = t; adapt(ms); if (!ready) return; R.resize(...dims(), scaleNow());
  advance(dt); const z = zoneAt(cam.p); if (z !== room) { room = z; buildBar(); } if (playing) pick(); R.render(st, cam); lightStatus(dt);
  acc += ms; if (++cnt && acc > 500) { $('#fps').textContent = `${Math.round(1000 * cnt / acc)} FPS`; acc = cnt = 0; }
}

async function boot() {
  if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador é antigo demais. Atualize-o para abrir o apartamento.');
  if (!openGL(canvas)) throw new Error('Este navegador não oferece WebGL2.');
  const was = session.get('montando'); if (LEVELS[was] && was !== ORDER.at(-1)) crashed(was); session.set('montando', null);
  addEventListener('pagehide', () => session.set('montando', null)); canvas.addEventListener('webglcontextlost', lost);
  for (const r of document.querySelectorAll('#quality input')) r.onchange = () => { if (index) change(r.value); else { picked = r.value; setChoice(picked); } }; showQuality();
  const res = await fetch(new URL('../assets/luz/indice.json', import.meta.url)); if (!res.ok) throw new Error('Falta a iluminação em assets/luz. Rode "npm run luz" ou "npm run bake".'); index = await res.json();
  setupInput(); $('#enter').addEventListener('click', () => { first = false; entered = true; }); await apply(picked);
  // utilitários de teste usados pelo console
  window.casa = { cam, setZoom, get zoom() { return zoom; }, target, cur, st, collide, keys, syncUI, bench, change, get R() { return R; }, get loader() { return loader; }, get level() { return level; }, get ready() { return need === 'ok'; }, get measured() { return measured; }, get step() { return step; }, set step(v) { setStep(v, 1e9); }, set playing(v) { playing = v; }, set paused(v) { paused = v; },
    // foto: posição, direção e luzes
    async shot(p, yaw, pitch, o = {}) { paused = true; $('#start').style.display = 'none'; cam.p = p.slice(); cam.yaw = yaw; cam.pitch = pitch; Object.assign(target, { time: 0, ...off(), bath: 1 }, o); step = 0; R.resize(...dims(), scaleNow()); for (let i = 0; i < 60; i++) { await new Promise((r) => requestAnimationFrame(r)); advance(0.08); R.render(st, cam); lightStatus(0.08); } },
  };
  requestAnimationFrame(frame);
}
boot().catch(fail);
