// Abre uma planta em um navegador sem janela, para fotografar. Usado por foto.mjs e fotos-pecas.mjs.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const programas = process.env.CHROME ? [process.env.CHROME] : process.platform === 'darwin' ? ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].map((n) => `/Applications/${n}.app/Contents/MacOS/${n}`) : process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((p) => [join(p, 'Google/Chrome/Application/chrome.exe'), join(p, 'Microsoft/Edge/Application/msedge.exe')]) : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap((n) => [`/usr/bin/${n}`, `/usr/local/bin/${n}`, `/snap/bin/${n}`]);
const achar = (canal, re, o) => new Promise((ok, erro) => { let t = ''; const fim = setTimeout(() => erro(new Error(`${o} não respondeu`)), 20000); canal.on('data', (d) => { t += d; const m = re.exec(t); if (m) { clearTimeout(fim); ok(m[0]); } }); });

// raiz: pasta do projeto. Devolve js (roda um texto na página), pedir (comando direto ao navegador), ouvir (eventos do navegador), falhas (erros dela) e fechar
export async function abrirNavegador(raiz, id, qualidade) {
  const programa = programas.find((p) => existsSync(p)); if (!programa) throw new Error('não encontrei o Chrome. Instale-o ou diga onde está com a variável CHROME=/caminho/do/chrome');
  // porta livre dada pelo sistema, para várias fotos ao mesmo tempo não disputarem a mesma
  const porta = await new Promise((ok) => { const t = createServer().listen(0, '127.0.0.1', () => { const { port } = t.address(); t.close(() => ok(port)); }); }), perfil = mkdtempSync(join(tmpdir(), 'foto-'));
  const servidor = spawn(process.execPath, [join(raiz, 'server.mjs')], { env: { ...process.env, PORT: String(porta) }, stdio: ['ignore', 'pipe', 'ignore'] });
  const chrome = spawn(programa, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), `--user-data-dir=${perfil}`, '--window-size=1280,800', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const fechar = async () => { servidor.kill(); const fim = new Promise((ok) => chrome.once('exit', ok)); chrome.kill(); await Promise.race([fim, espera(4000)]);
    // Um subprocesso do Chrome pode herdar o canal de diagnóstico e manter o teste aberto.
    chrome.stderr.destroy();
    servidor.stdout.destroy();
    try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* o sistema limpa depois */ } };
  try {
    const [base, ws] = await Promise.all([achar(servidor.stdout, /http:\/\/localhost:\d+/, 'O servidor'), achar(chrome.stderr, /ws:\/\/\S+/, 'O Chrome')]);
    // O canal de diagnóstico pode abrir antes da primeira aba.
    let aba;
    for (let i = 0; i < 100 && !aba; i++) {
      aba = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find(t => t.type === 'page');
      if (!aba) await espera(50);
    }
    if (!aba) throw Error('O Chrome não abriu uma aba');
    const s = new WebSocket(aba.webSocketDebuggerUrl); await new Promise((ok, erro) => { s.onopen = ok; s.onerror = erro; });
    let n = 0; const pend = new Map(), falhas = [], ouvintes = []; s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method) for (const f of ouvintes) f(m); if (m.id) { const [ok, erro] = pend.get(m.id); pend.delete(m.id); m.error ? erro(new Error(m.error.message)) : ok(m.result); } else if (m.method === 'Runtime.exceptionThrown') falhas.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
    const pedir = (method, params = {}) => new Promise((ok, erro) => { pend.set(++n, [ok, erro]); s.send(JSON.stringify({ id: n, method, params })); });
    const js = async (expression) => { const q = await pedir('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (q.exceptionDetails) throw new Error(q.exceptionDetails.exception?.description ?? q.exceptionDetails.text); return q.result.value; };
    await pedir('Runtime.enable');
    // Para gerar texturas sem iniciar a visita, basta uma página na origem do servidor.
    if (id === null) {
      await pedir('Page.navigate', { url: base + '/README.md' });
      for (let i = 0; i < 100; i++) {
        if (await js("location.pathname === '/README.md' && document.readyState === 'complete'").catch(() => false))
          return { js, pedir, falhas, fechar };
        await espera(50);
      }
      throw Error('Não foi possível abrir a origem das texturas');
    }
    // o nível já vale na primeira carga: assim as texturas são baixadas no tamanho dele, como na visita de quem o escolheu
    if (qualidade) { await pedir('Page.enable'); await pedir('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.protocol==='http:')localStorage.setItem('qualidade',JSON.stringify('${qualidade}'))` }); }
    const carregar = () => pedir('Page.navigate', { url: `${base}/?planta=${id}` }); await carregar();
    const pronto = async () => { for (let i = 0; i < 400; i++) { try { if (await js('!!window.casa?.ready')) return; } catch { /* a página ainda está abrindo */ } if (falhas.length || await js(`/WebGL2/.test(document.querySelector('#status')?.textContent)`).catch(() => false)) break; await espera(100); } throw new Error(falhas[0] ?? await js(`document.querySelector('#status')?.textContent ?? 'a página não abriu'`)); };
    for (let vez = 1; ; vez++) try { await pronto(); break; } catch (e) { if (vez > 3 || !/WebGL2/.test(e.message)) throw e; falhas.length = 0; await espera(1500); await carregar(); } // com vários navegadores abertos, a placa de vídeo pode demorar
    if (qualidade) { await js(`casa.level !== '${qualidade}' && casa.change('${qualidade}'), 1`); await espera(200); await pronto(); }
    await js(`document.querySelector('#start').classList.add('off'),1`); // sem isto a câmera da tela inicial balança durante a foto
    return { js, pedir, falhas, fechar, ouvir: (f) => ouvintes.push(f) };
  } catch (e) { await fechar(); throw e; }
}

// enquadra e espera a luz e os reflexos do que está à vista; a imagem fica em #c
export const fotografar = (js, { de, yaw, pitch, optica = null }, luzes) => js(`(async()=>{const foto=()=>casa.shot(${JSON.stringify(de)},${yaw},${pitch},${JSON.stringify(luzes)},${JSON.stringify(optica)});await foto();for(let i=0;casa.loader&&i<40&&!casa.loader.ready(casa.R.need);i++){await new Promise(r=>setTimeout(r,80));if(casa.loader.ready(casa.R.need))await foto();}for(let i=0;i<600&&casa.R.need.some((z)=>casa.R.envDirty[z]>1);i++){if(i%8===0)await new Promise(requestAnimationFrame);casa.R.render(casa.st,casa.cam);}casa.R.render(casa.st,casa.cam)})()`);
