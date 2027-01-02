// Mede o desempenho neste computador, em 1080p: o que a Automática escolhe, a espera até o botão Entrar e um passeio no nível escolhido.
// Uso: node tools/medir.mjs [planta ...] [--qualidade alta|media|baixa|minima] [--sombras webgl|webgpu] [--segundos 40] [--saida resultado.json]
//   Rode com o computador livre e na tomada: outro programa pesado muda o resultado.
//   a espera é medida duas vezes: sem limite de rede (só o trabalho do aparelho) e a 10 Mbps
//   passeio: todas as luzes acesas, andando por todos os cômodos a 1,5 m/s enquanto gira, a partir do botão Entrar
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { cpus, loadavg } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { LEVELS } from '../src/quality.js';
import { revisar, livre } from './conferir.mjs';
import { abrirNavegador } from './navegador.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), comprimir = promisify(gzip);
const opt = { segundos: '40', qualidade: 'alta', sombras: 'webgl' }, plantas = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = process.argv[++i]; else plantas.push(a); }
if (Object.keys(opt).some((k) => !['segundos', 'saida', 'qualidade', 'sombras'].includes(k)) || !['webgl', 'webgpu'].includes(opt.sombras) || !Object.hasOwn(LEVELS, opt.qualidade) || !(Number(opt.segundos) > 0)) { console.error('Uso: node tools/medir.mjs [planta ...] [--qualidade alta|media|baixa|minima] [--sombras webgl|webgpu] [--segundos 40] [--saida resultado.json]'); process.exit(1); }
if (!plantas.length) plantas.push('apartamento', 'estudio', 'academia', 'garagem', 'lazer');

// ---------- servidor que comprime texto como o GitHub Pages, conta os bytes e, se pedido, limita a rede (um só cano para todos os pedidos)
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
let mbps = 0, enviados = 0, livreEm = 0; const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const servidor = createServer(async (q, res) => {
  const caminho = normalize(join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/[/\\]$/, '')), arquivo = caminho === normalize(RAIZ).replace(/[/\\]$/, '') ? join(RAIZ, 'index.html') : caminho;
  try {
    if (!arquivo.startsWith(join(RAIZ, sep))) throw new Error('fora');
    const tipo = TIPOS[extname(arquivo)] ?? 'application/octet-stream', texto = /text|json|svg/.test(tipo); let corpo = await readFile(arquivo); if (texto) corpo = await comprimir(corpo);
    res.writeHead(200, { 'content-type': tipo, 'content-length': corpo.length, 'cache-control': 'no-store', ...(texto ? { 'content-encoding': 'gzip' } : {}) });
    if (!mbps) { enviados += corpo.length; return res.end(corpo); }
    await espera(20); // ida e volta
    for (let i = 0; i < corpo.length && !res.destroyed; i += 16384) { const p = corpo.subarray(i, i + 16384); livreEm = Math.max(livreEm, Date.now()) + (p.length * 8) / (mbps * 1000); await espera(livreEm - Date.now()); res.write(p); enviados += p.length; } // conta só o que já saiu: o resto da luz começa a baixar junto com o botão
    res.end();
  } catch { res.writeHead(404).end(); }
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${servidor.address().port}/`;

// abre a planta do zero (sem cache) e devolve os segundos até o botão Entrar aparecer
let script = null;
async function abrir(nav, id, qualidade, rede) {
  if (script) await nav.pedir('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
  await nav.pedir('Page.navigate', { url: 'about:blank' });
  ({ identifier: script } = await nav.pedir('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.protocol==='http:'){localStorage.clear();sessionStorage.clear();localStorage.setItem('qualidade',JSON.stringify('${qualidade}'));
    new MutationObserver((_,o)=>{const e=document.querySelector('#enter');if(e&&!e.hidden){window.entrouEm=performance.now();o.disconnect();}}).observe(document,{subtree:true,childList:true,attributes:true});}` }));
  mbps = rede; enviados = 0; livreEm = 0; await nav.pedir('Page.navigate', { url: `${base}?planta=${id}&sombras=${opt.sombras}` });
  for (let i = 0; i < 1200; i++) { const t = await nav.js('window.entrouEm ?? 0').catch(() => 0); if (t) return { s: t / 1000, mb: enviados / 1e6 }; if (nav.falhas.length) break; await espera(100); }
  throw new Error(nav.falhas[0] ?? `${id}: o botão Entrar não apareceu em 2 minutos`);
}

// pontos livres perto dos quatro cantos de cada cômodo, na ordem da planta
function trajeto(casa) {
  return casa.zones.flatMap((z) => {
    const m = 0.35, cantos = [[z.lo[0], z.lo[2]], [z.hi[0], z.lo[2]], [z.hi[0], z.hi[2]], [z.lo[0], z.hi[2]]];
    return cantos.map(([x, y]) => { let melhor = null, d = Infinity; for (let a = z.lo[0] + m; a <= z.hi[0] - m; a += 0.1) for (let b = z.lo[2] + m; b <= z.hi[2] - m; b += 0.1) { const e = Math.hypot(a - x, b - y); if (e < d && livre(casa, a, b, 0.25)) { d = e; melhor = [a, b]; } } return melhor; }).filter(Boolean);
  });
}

const passeio = (pontos, segundos) => `new Promise((fim)=>{
  const P=${JSON.stringify(pontos)},T=P.map((a,i)=>Math.hypot(P[(i+1)%P.length][0]-a[0],P[(i+1)%P.length][1]-a[1])),volta=T.reduce((s,v)=>s+v,0),dt=[],gpu=[],passos=[],c=casa;let t0=0,antes=0;
  for(const k of c.dados.circuitos)c.target[k.id]=1;
  requestAnimationFrame(function f(t){
    if(!t0)t0=t;else{dt.push(t-antes);passos.push(c.step);if(c.R.gpuMs)gpu.push(c.R.gpuMs);}antes=t;
    let d=((t-t0)/1000*1.5)%volta,i=0;while(d>T[i]){d-=T[i];i++;}
    const a=P[i],b=P[(i+1)%P.length],k=T[i]?d/T[i]:0;c.cam.p[0]=a[0]+(b[0]-a[0])*k;c.cam.p[2]=a[1]+(b[1]-a[1])*k;c.cam.yaw=(t-t0)/1000*.8;c.cam.pitch=-.12;
    if(t-t0<${segundos * 1000})return requestAnimationFrame(f);
    const o=[...dt].sort((x,y)=>x-y),q=(p)=>o[Math.min(o.length-1,Math.floor(p*o.length))];
    fim({quadros:dt.length,fps:dt.length/(dt.reduce((s,v)=>s+v,0)/1000),atrasados:dt.filter((v)=>v>25).length,p99:q(.99),pior:o.at(-1),
      cheia:passos.filter((p)=>!p).length/passos.length,menor:c.R.Q.steps[Math.max(...passos)],gpu:gpu.sort((x,y)=>x-y)[gpu.length>>1]??null,imagem:c.R.hdr.w+'×'+c.R.hdr.h});
  });
})`;

const sistema = (c, a) => { try { return execFileSync(c, a, { encoding: 'utf8' }).trim(); } catch { return ''; } };
const aparelho = { processador: cpus()[0].model, carga: +loadavg()[0].toFixed(1), tomada: /AC Power/.test(sistema('pmset', ['-g', 'batt'])), poupanca: /lowpowermode\s+1/.test(sistema('pmset', ['-g'])), sistema: sistema('sw_vers', ['-productVersion']), data: new Date().toLocaleDateString('pt-BR') };
if (aparelho.carga > cpus().length / 2 || !aparelho.tomada || aparelho.poupanca) console.log(`Atenção: carga ${aparelho.carga}, ${aparelho.tomada ? 'na tomada' : 'na bateria'}${aparelho.poupanca ? ', com economia de energia' : ''}. O resultado pode sair pior do que o do computador livre.`);

const resultado = { aparelho, qualidade: opt.qualidade, sombras: opt.sombras, plantas: {} };
let nav; try {
  nav = await abrirNavegador(RAIZ, 'modelo'); const { js, pedir } = nav;
  await pedir('Page.enable'); await pedir('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  aparelho.navegador = (await pedir('Browser.getVersion')).product;
  for (const id of plantas) {
    const r = resultado.plantas[id] = {}, { casa } = revisar(id);
    const auto = await abrir(nav, id, 'auto', 0); r.automatica = await js('casa.level');
    const local = await abrir(nav, id, opt.qualidade, 0), lenta = await abrir(nav, id, opt.qualidade, 10);
    r.entrar = { automatica: auto.s, semRede: local.s, dezMbps: lenta.s, mb: lenta.mb };
    // o passeio começa como na visita: botão Entrar, com o resto da luz ainda chegando a 10 Mbps
    await js(`(()=>{const c=document.querySelector('#c');c.requestPointerLock=null;document.querySelector('#enter').click();return 1})()`);
    r.passeio = await js(passeio(trajeto(casa), Number(opt.segundos)));
    if (opt.sombras === 'webgpu') {
      r.sombrasAtivas = await js('casa.R.limitesSol ? "webgpu" : "webgl"');
      console.log(id + ' · sombras ao fim do passeio em ' + r.sombrasAtivas);
    }
    const p = r.passeio; console.log(`${id}: Automática ${r.automatica} · Entrar ${local.s.toFixed(1)} s (${lenta.s.toFixed(1)} s a 10 Mbps, ${lenta.mb.toFixed(1)} MB) · ${LEVELS[opt.qualidade].name} ${p.imagem}: ${p.fps.toFixed(1)} FPS, ${p.atrasados} de ${p.quadros} quadros atrasados, pior ${p.pior.toFixed(0)} ms, ${(p.cheia * 100).toFixed(0)}% na resolução cheia (mínimo ${p.menor * 100}%), GPU ${p.gpu?.toFixed(1) ?? "?"} ms`);
  }
  if (nav.falhas.length) throw new Error(nav.falhas.join('\n'));
  aparelho.cargaNoFim = +loadavg()[0].toFixed(1); console.log(JSON.stringify(aparelho));
  if (opt.saida) await writeFile(opt.saida, JSON.stringify(resultado, null, 2));
} catch (e) { console.error(`Não consegui medir: ${e.message}`); process.exitCode = 1; } finally { await nav?.fechar(); servidor.close(); servidor.closeAllConnections(); }
process.exit();
