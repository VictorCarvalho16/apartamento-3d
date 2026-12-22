// Tira fotos de uma planta para ver o resultado sem abrir a janela. Precisa do Chrome, Edge ou Chromium instalado.
// Uso: node tools/foto.mjs <planta> [cômodo ...]              duas fotos por cômodo, de cantos opostos
//      node tools/foto.mjs <planta> --de x,z --para x,z       da posição "de", olhando para "para" (as duas aceitam x,y,z)
// Opções: --hora dia|tarde|noite   --luzes id,id (ou nenhuma)   --saida arquivo.jpg   --qualidade alta|media|baixa|minima
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { revisar, livre } from './conferir.mjs';

const OLHO = 1.6, RAIZ = fileURLToPath(new URL('..', import.meta.url)), W = 960, H = 600, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const sair = (texto) => { console.error(texto); process.exit(1); };
const opt = {}, livres = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = process.argv[++i]; else livres.push(a); }
const conhecidas = ['de', 'para', 'hora', 'luzes', 'saida', 'qualidade']; for (const k of Object.keys(opt)) if (!conhecidas.includes(k) || opt[k] === undefined) sair(`Opção --${k} inválida ou sem valor. Opções: ${conhecidas.map((c) => `--${c}`).join(' ')}`);
const [id, ...comodos] = livres; if (!id) sair('Diga qual planta: node tools/foto.mjs estudio');
let r; try { r = revisar(id); } catch (e) { sair(e.message); } if (r.erros.length) sair(`A planta tem erros:\n- ${r.erros.join('\n- ')}`); const { casa } = r;
const hora = { dia: 0, tarde: 1, noite: 2 }[opt.hora ?? 'dia']; if (hora === undefined) sair('--hora aceita dia, tarde ou noite');
if (opt.qualidade && !['alta', 'media', 'baixa', 'minima'].includes(opt.qualidade)) sair('--qualidade aceita alta, media, baixa ou minima');
const ids = casa.circuitos.map((k) => k.id), acesas = opt.luzes === undefined ? (hora === 2 ? [...new Set([...casa.acesas, ...casa.noite])] : casa.acesas) : opt.luzes === 'nenhuma' ? [] : opt.luzes.split(',');
for (const k of acesas) if (!ids.includes(k)) sair(`Não existe o circuito "${k}". Tem: ${ids.join(', ')}`);

// ---------- de onde fotografar
const ponto = (t, nome) => { const v = (t ?? '').split(',').map(Number); if (![2, 3].includes(v.length) || !v.every(Number.isFinite)) sair(`--${nome} precisa de x,z ou x,y,z`); return v.length === 2 ? [v[0], null, v[1]] : v; };
const mirar = (nome, de, para) => { const d = [para[0] - de[0], para[1] - de[1], para[2] - de[2]]; return { nome, de, yaw: Math.atan2(d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; };
function cantos(q) {
  const m = 0.35, centro = [(q.lo[0] + q.hi[0]) / 2, 1.05, (q.lo[2] + q.hi[2]) / 2], perto = (x, z) => { // ponto livre mais próximo do canto
    let best = null, d = Infinity; for (let a = q.lo[0] + m; a <= q.hi[0] - m + 1e-9; a += 0.1) for (let b = q.lo[2] + m; b <= q.hi[2] - m + 1e-9; b += 0.1) { const e = Math.hypot(a - x, b - z); if (e < d && livre(casa, a, b, 0.25)) { d = e; best = [a, OLHO, b]; } } return best;
  };
  const c = [[q.lo[0], q.lo[2]], [q.hi[0], q.hi[2]], [q.hi[0], q.lo[2]], [q.lo[0], q.hi[2]]].map(([x, z]) => perto(x, z)); if (!c[0]) return [mirar(q.id, [centro[0], OLHO, centro[2]], [centro[0], 1.05, q.lo[2]])];
  const longe = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), par = longe(c[0], c[1]) >= longe(c[2], c[3]) ? [c[0], c[1]] : [c[2], c[3]]; return par.map((p, i) => mirar(`${q.id} ${i + 1}`, p, longe(p, centro) > 0.3 ? centro : [centro[0], 1.05, q.lo[2]]));
}
let vistas; if (opt.de || opt.para) { const de = ponto(opt.de, 'de'), para = ponto(opt.para, 'para'); de[1] ??= OLHO; para[1] ??= 1.05; vistas = [mirar('vista', de, para)]; } else {
  for (const c of comodos) if (!casa.zones.some((q) => q.id === c)) sair(`Não existe o cômodo "${c}". Tem: ${casa.zones.map((q) => q.id).join(', ')}`);
  vistas = casa.zones.filter((q) => !comodos.length || comodos.includes(q.id)).flatMap(cantos);
}

// ---------- navegador sem janela, controlado pelo protocolo de depuração
const programas = process.env.CHROME ? [process.env.CHROME] : process.platform === 'darwin' ? ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].map((n) => `/Applications/${n}.app/Contents/MacOS/${n}`) : process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((p) => [join(p, 'Google/Chrome/Application/chrome.exe'), join(p, 'Microsoft/Edge/Application/msedge.exe')]) : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap((n) => [`/usr/bin/${n}`, `/usr/local/bin/${n}`, `/snap/bin/${n}`]);
const programa = programas.find((p) => existsSync(p)); if (!programa) sair('Não encontrei o Chrome. Instale-o ou diga onde está: CHROME=/caminho/do/chrome node tools/foto.mjs …');
const saida = resolve(opt.saida ?? join(RAIZ, 'fotos', `${id}${comodos.length ? `-${comodos.join('-')}` : ''}${opt.hora && opt.hora !== 'dia' ? `-${opt.hora}` : ''}.jpg`)), perfil = mkdtempSync(join(tmpdir(), 'foto-'));
// porta livre dada pelo sistema, para várias fotos ao mesmo tempo não disputarem a mesma
const porta = await new Promise((ok) => { const t = createServer().listen(0, '127.0.0.1', () => { const { port } = t.address(); t.close(() => ok(port)); }); });
const servidor = spawn(process.execPath, [join(RAIZ, 'server.mjs')], { env: { ...process.env, PORT: String(porta) }, stdio: ['ignore', 'pipe', 'ignore'] });
const chrome = spawn(programa, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), `--user-data-dir=${perfil}`, '--window-size=1280,800', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const achar = (canal, re, o) => new Promise((ok, erro) => { let t = ''; const fim = setTimeout(() => erro(new Error(`${o} não respondeu`)), 20000); canal.on('data', (d) => { t += d; const m = re.exec(t); if (m) { clearTimeout(fim); ok(m[0]); } }); });
let codigo = 0; try {
  const [base, ws] = await Promise.all([achar(servidor.stdout, /http:\/\/localhost:\d+/, 'O servidor'), achar(chrome.stderr, /ws:\/\/\S+/, 'O Chrome')]);
  const aba = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find((t) => t.type === 'page'), s = new WebSocket(aba.webSocketDebuggerUrl); await new Promise((ok, erro) => { s.onopen = ok; s.onerror = erro; });
  let n = 0; const pend = new Map(), falhas = []; s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const [ok, erro] = pend.get(m.id); pend.delete(m.id); m.error ? erro(new Error(m.error.message)) : ok(m.result); } else if (m.method === 'Runtime.exceptionThrown') falhas.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const pedir = (method, params = {}) => new Promise((ok, erro) => { pend.set(++n, [ok, erro]); s.send(JSON.stringify({ id: n, method, params })); });
  const js = async (expression) => { const q = await pedir('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (q.exceptionDetails) throw new Error(q.exceptionDetails.exception?.description ?? q.exceptionDetails.text); return q.result.value; };
  await pedir('Runtime.enable'); const carregar = () => pedir('Page.navigate', { url: `${base}/?planta=${id}` }); await carregar();
  const pronto = async () => { for (let i = 0; i < 400; i++) { try { if (await js('!!window.casa?.ready')) return; } catch { /* a página ainda está abrindo */ } if (falhas.length || await js(`/WebGL2/.test(document.querySelector('#status')?.textContent)`).catch(() => false)) break; await espera(100); } throw new Error(falhas[0] ?? await js(`document.querySelector('#status')?.textContent ?? 'a página não abriu'`)); };
  for (let vez = 1; ; vez++) try { await pronto(); break; } catch (e) { if (vez > 3 || !/WebGL2/.test(e.message)) throw e; falhas.length = 0; await espera(1500); await carregar(); } // com vários navegadores abertos, a placa de vídeo pode demorar
  if (opt.qualidade) { await js(`casa.level !== '${opt.qualidade}' && casa.change('${opt.qualidade}'), 1`); await espera(200); await pronto(); }
  // cômodo sem janela sairia preto de dia: sem --luzes, as luzes dele acendem para a foto
  const luzes = (v) => { const q = casa.zones[casa.zoneAt(v.de)], fechado = opt.luzes === undefined && !q.externo && !casa.aberturas.some((o) => o.exterior && o.a === q.z), dele = fechado ? casa.circuitos.filter((k) => !k.tv && k.comodos.includes(q.z)).map((k) => k.id) : []; return JSON.stringify({ time: hora, ...Object.fromEntries(ids.map((k) => [k, acesas.includes(k) || dele.includes(k) ? 1 : 0])) }); };
  // uma imagem só, com todas as fotos lado a lado e o nome de cada uma
  const colunas = vistas.length > 1 ? 2 : 1, k = vistas.length > 1 ? 0.8 : 1.35, w = Math.round(W * k), h = Math.round(H * k); await js(`(()=>{const f=window.folha=document.createElement('canvas');f.width=${colunas * w};f.height=${Math.ceil(vistas.length / colunas) * h};window.lapis=f.getContext('2d');lapis.font='600 20px sans-serif';})()`);
  for (const [i, v] of vistas.entries()) {
    const x = (i % colunas) * w, y = Math.floor(i / colunas) * h, legenda = vistas.length > 1 ? `${v.nome}  (${v.de[0].toFixed(1)}, ${v.de[2].toFixed(1)})` : '';
    await js(`(async()=>{const foto=()=>casa.shot(${JSON.stringify(v.de)},${v.yaw},${v.pitch},${luzes(v)});await foto();for(let i=0;casa.loader&&i<40&&!casa.loader.ready(casa.R.need);i++){await new Promise(r=>setTimeout(r,80));if(casa.loader.ready(casa.R.need))await foto();}
      casa.R.render(casa.st,casa.cam);const c=document.querySelector('#c'),r=Math.min(c.width/${w},c.height/${h}),cw=${w}*r,ch=${h}*r;lapis.drawImage(c,(c.width-cw)/2,(c.height-ch)/2,cw,ch,${x},${y},${w},${h});
      const t=${JSON.stringify(legenda)};if(t){lapis.fillStyle='rgba(0,0,0,.6)';lapis.fillRect(${x},${y},lapis.measureText(t).width+20,32);lapis.fillStyle='#fff';lapis.fillText(t,${x + 10},${y + 22});}})()`);
  }
  const jpg = await js(`folha.toDataURL('image/jpeg',.88)`); mkdirSync(dirname(saida), { recursive: true }); writeFileSync(saida, Buffer.from(jpg.split(',')[1], 'base64'));
  console.log(`${saida}\n${vistas.length} foto(s); luz: ${r.luz}`); for (const a of r.avisos) console.log(`aviso: ${a}`); if (falhas.length) { console.error(`Erros na página:\n${falhas.join('\n')}`); codigo = 1; }
} catch (e) { console.error(`Não consegui fotografar: ${e.message}`); codigo = 1; } finally {
  servidor.kill(); const fim = new Promise((ok) => chrome.once('exit', ok)); chrome.kill(); await Promise.race([fim, espera(4000)]); try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* o sistema limpa depois */ }
}
process.exit(codigo);
