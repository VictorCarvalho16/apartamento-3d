// Confere as metas automáticas da visita (docs/visita.md) em um navegador de verdade, sem janela.
// Uso: node tools/conferir-visita.mjs [imóvel] [--fotos]     sai com código 1 se alguma meta falhar; --fotos grava fotos/visita-*.jpg
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrir, listar, livre, piso, revisar } from './conferir.mjs';
import { conferir } from '../src/conferir.js';
import { montarCasa, trocar } from '../src/planta.js';
import { buildScene, repintar } from '../src/scene.js';
import './modelos.mjs';
import { abrirNavegador } from './navegador.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), fotos = args.includes('--fotos'), id = args.find((a) => !a.startsWith('--')) ?? 'apartamento';
const ler = (n) => JSON.parse(readFileSync(join(RAIZ, 'visita', `${n}.json`), 'utf8')), espera = (ms) => new Promise((r) => setTimeout(r, ms));
const metas = []; let atual;
const meta = async (nome, fn) => { atual = { nome, falhas: [], provas: 0 }; metas.push(atual); try { await fn(); } catch (e) { atual.falhas.push(`parou: ${e.message.split('\n')[0]}`); } if (!atual.provas && !atual.falhas.length) atual.falhas.push('nada foi testado'); console.log(`${atual.falhas.length ? 'FALHOU' : 'passou'}  ${nome} (${atual.provas} provas)`); for (const f of atual.falhas) console.log(`        ${f}`); };
const exige = (ok, falha) => { atual.provas++; if (!ok) atual.falhas.push(falha); return ok; };

let imovel, predio, bairro; try { [imovel, predio, bairro] = [ler(id), ler(`${id}-predio`), ler(`${id}-bairro`)]; } catch (e) { console.error(`Faltam dados da visita: ${e.message}`); process.exit(1); }
const LONGE = 25, comprimento = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);

await meta('V4 Dados do bairro', () => {
  exige(bairro.lugares.length > 0, 'nenhum lugar'); exige(new Set(bairro.lugares.map((l) => l.id)).size === bairro.lugares.length, 'há lugares com o mesmo id');
  const pares = bairro.ruas.flatMap((r) => r.l.slice(1).map((p, i) => [r.l[i], p])), daRua = ([x, z]) => Math.min(...pares.map(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); }));
  for (const l of bairro.lugares) {
    const fim = l.rota.at(-1), c = comprimento(l.rota); exige(l.rota[0][0] === 0 && l.rota[0][1] === 0, `${l.nome}: a rota não sai do endereço`); exige(fim[0] === l.em[0] && fim[1] === l.em[1], `${l.nome}: a rota não chega ao lugar`);
    exige(Math.abs(c - l.metros) <= Math.max(15, l.metros * 0.03), `${l.nome}: mostra ${l.metros} m, mas a rota mede ${Math.round(c)} m`); exige(l.metros + 15 >= Math.hypot(...l.em), `${l.nome}: a rota é menor que a linha reta`);
const pontos = l.rota.slice(1).flatMap((p, i) => { const a = l.rota[i], n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 5); return Array.from({ length: n }, (_, k) => [a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); }), miolo = pontos.filter((p) => Math.hypot(...p) > 40 && Math.hypot(p[0] - fim[0], p[1] - fim[1]) > 40), longe = miolo.filter((p) => daRua(p) > LONGE).length;
    exige(longe <= miolo.length * 0.1, `${l.nome}: ${Math.round(100 * longe / miolo.length)}% da rota fica a mais de ${LONGE} m de qualquer rua`);
    const dx = (l.lon - bairro.centro[1]) * 111320 * Math.cos(bairro.centro[0] * Math.PI / 180), dz = (bairro.centro[0] - l.lat) * 110574; exige(Math.hypot(dx - l.em[0], dz - l.em[1]) < 3, `${l.nome}: a coordenada do Google fica a ${Math.round(Math.hypot(dx - l.em[0], dz - l.em[1]))} m do fim da rota`);
  }
});

await meta('V10 Sem regressão', () => { for (const p of listar()) { const r = revisar(p); exige(!r.erros.length, `planta ${p}: ${r.erros.join('; ')}`); if (p === 'apartamento') exige(r.luz === 'em dia', `luz do apartamento: ${r.luz}`); } });

const pag = await abrirNavegador(RAIZ, imovel.planta, 'baixa'), { js, pedir, falhas } = pag;
const ate = async (expr, o, ms = 30000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await js(expr).catch(() => false)) return true; await espera(100); } throw new Error(`esperei ${ms / 1000} s e não aconteceu: ${o}`); };
// a página pode estar rolando sozinha até uma ficha: clicar só mira depois de o botão ficar 6 quadros parado
const q = (s) => `document.querySelector(${JSON.stringify(s)})`, clicar = async (s) => { // clique de mouse no meio do elemento: algo por cima dele faz a prova falhar, como faria com a pessoa
  const r = await js(`(async()=>{const e=${q(s)};if(!e)return'não existe';const quadro=()=>new Promise(r=>requestAnimationFrame(r)),lugar=()=>{const b=e.getBoundingClientRect();return b.x+','+b.y};for(let i=0,k=0,l='';i<120&&k<6;i++){e.scrollIntoView({block:'nearest',inline:'nearest'});await quadro();const m=lugar();k=m===l?k+1:0;l=m}const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,t=document.elementFromPoint(x,y);return t&&(e===t||e.contains(t))?[x,y]:'está coberto ou fora da tela:'})()`); if (typeof r === 'string') throw new Error(`${r} ${s}`);
  for (const type of ['mousePressed', 'mouseReleased']) await pedir('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 }); await espera(120);
};
const tela = (w, h, movel) => pedir('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: movel });
const foto = async (nome) => { if (!fotos) return; await espera(900); const { data } = await pedir('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); mkdirSync(join(RAIZ, 'fotos'), { recursive: true }); writeFileSync(join(RAIZ, 'fotos', `visita-${nome}.jpg`), Buffer.from(data, 'base64')); };
const abrirVisita = async (limpar) => { if (limpar) await js(`localStorage.removeItem('visita-${id}'),1`); await js(`location.href='/visita/?imovel=${id}',1`); await espera(400); await ate(`document.querySelectorAll('[data-comodo]').length>0`, 'a aba do apartamento montar'); };
const pronto3d = (painel) => ate(`!!document.querySelector('[data-painel=${painel}] iframe')?.contentWindow?.casa?.ready && document.querySelector('[data-painel=${painel}] .veu').classList.contains('fora')`, `o 3D de ${painel} abrir`, 60000);
const visivel = `const visivel=(e)=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&!!e.offsetParent&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})};`;

const fora = [], avisos = []; pag.ouvir((m) => {
  if (m.method === 'Network.requestWillBeSent') { const u = new URL(m.params.request.url); if (/^(http|ws)/.test(u.protocol) && u.hostname !== 'localhost') fora.push(u.href); }
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && !/\/assets\/luz\/[\w-]+\/indice\.json$/.test(m.params.response.url)) // planta sem luz calculada abre com a provisória
    avisos.push(`${m.params.response.status} em ${m.params.response.url}`);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') avisos.push(`console: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
}); await pedir('Network.enable');
try {
  await tela(1280, 800, false); await abrirVisita(true);
  await meta('V2 Apartamento', async () => {
    await pronto3d('apartamento'); await foto('apartamento'); const { casa } = revisar(imovel.planta);
    for (const c of imovel.comodos) {
      exige(livre(casa, ...c.em), `${c.nome}: a câmera para em cima de um móvel`); if (c.retrato) exige(livre(casa, ...c.retrato.em) && casa.zones[casa.zoneAt([c.retrato.em[0], 1.6, c.retrato.em[1]])]?.id === c.comodo, `${c.nome}: a câmera em pé para em cima de um móvel ou fora do cômodo`); await clicar(`[data-comodo=${c.id}]`); await espera(700); await pronto3d('apartamento');
      const onde = await js(`(()=>{const c=document.querySelector('[data-painel=apartamento] iframe').contentWindow.casa,p=c.cam.p;return{id:c.dados.zones[c.dados.zoneAt(p)]?.id,p:[p[0],p[2]]}})()`); exige(onde.id === c.comodo && Math.hypot(onde.p[0] - c.em[0], onde.p[1] - c.em[1]) < 0.3, `${c.nome}: a câmera foi para ${onde.id} em ${onde.p}`); await foto(`comodo-${c.id}`);
    }
    // Os atalhos mudam de vista com a tela coberta. Verifique também se é
    // possível chegar andando desde a entrada sem cruzar obstáculos.
    const {g,w,x0,z0,passo} = piso(casa);
    for (const c of imovel.comodos) for (const vista of [c,c.retrato].filter(Boolean)) {
      const [x,z] = vista.em;
      exige(g[Math.round((z-z0)/passo)*w + Math.round((x-x0)/passo)] === 1, c.nome+' sem caminho livre desde a entrada');
    }
    await pedir('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    try {
      for (const [i,c] of imovel.comodos.entries()) {
        await clicar('.ap-mini');
        await clicar(`.ap-lista button:nth-child(${i+1})`);
        const r = await js(`(()=>{const {cam}=document.querySelector('[data-painel=apartamento] iframe').contentWindow.casa;
          return {p:cam.p,yaw:cam.yaw,pitch:cam.pitch,fechado:!document.querySelector('.ap-mapa').open}})()`);
        exige(r.fechado && Math.hypot(r.p[0]-c.em[0],r.p[1]-1.60,r.p[2]-c.em[1]) < .01, c.nome+' não chegou imediatamente pela planta');
        exige(Math.abs(r.yaw-Math.PI+(c.giro??180)*Math.PI/180)<.001 && Math.abs(r.pitch-(c.inclina??-6)*Math.PI/180)<.001, c.nome+' com orientação incorreta');
      }
    } finally { await pedir('Emulation.setEmulatedMedia',{features:[]}); }
  });
  await meta('V8 Desempenho', async () => {
    const cont = `(()=>{const c=document.querySelector('[data-painel=apartamento] iframe').contentWindow.casa;if(!c.R.__n){const f=c.R.render.bind(c.R);c.R.__n=1;c.R.render=(...a)=>{c.R.__n++;return f(...a)}}return c.R.__n})()`;
    await js(cont); await espera(500); const a = await js(cont); await espera(500); exige(await js(cont) > a, 'o 3D não desenha nem com a aba aberta'); await clicar('[data-aba=bairro]'); await espera(300); const b = await js(cont); await espera(700); exige(await js(cont) === b, 'o 3D continua desenhando com a aba do bairro aberta');
    await clicar('[data-aba=apartamento]'); await espera(700); exige(await js(cont) > b, 'o 3D não voltou a desenhar');
    const a3 = predio.areas.find((a) => a.planta); if (a3) { await clicar('[data-aba=predio]'); await clicar(`button[data-area=${a3.id}]`); await clicar(`[data-tres-d=${a3.id}]`); await pronto3d('predio'); await clicar('[data-aba=bairro]'); await espera(300); exige(!await js(`!!${q('[data-painel=predio] iframe')}`), 'o 3D do prédio continua aberto em outra aba'); }
    let mudou = ''; try { mudou = execFileSync('git', ['status', '--porcelain', '--', 'src', ':!src/moveis', ':!src/catalogo.js'], { cwd: RAIZ, encoding: 'utf8' }).trim(); } catch { mudou = 'não consegui ler o git'; } exige(!mudou, `o motor mudou: ${mudou}`);
  });
  await meta('V5 Bairro', async () => {
    await clicar('[data-aba=bairro]'); await foto('bairro'); const tipos = [...new Set(bairro.lugares.map((l) => l.tipo))];
    for (const t of tipos) {
      await clicar(`[data-tipo=${t}]`); exige(await js(`${q(`[data-tipo=${t}]`)}.getAttribute('aria-pressed')`) === 'true', `filtro ${t}: não ficou marcado`); const lista = await js(`(()=>{${visivel}return[...new Set([...document.querySelectorAll('.lateral [data-lugar]')].filter(visivel).map(e=>e.dataset.lugar))]})()`), certos = bairro.lugares.filter((l) => l.tipo === t).map((l) => l.id);
      exige(certos.every((x) => lista.includes(x)) && lista.length === certos.length, `filtro ${t}: lista ${lista.length} lugares, deveria ${certos.length}`);
      for (const l of bairro.lugares.filter((x) => x.tipo === t)) {
      await clicar(`.lateral [data-lugar="${l.id}"]`); await ate(`${q('[data-painel=bairro] canvas')}?.dataset.rota===${JSON.stringify(l.id)}`, 'a rota', 1500).catch(() => {}); // a rota se desenha em animação
      const f = await js(`(()=>{const p=${q('[data-painel=bairro]')},f=p.querySelector('[data-ficha]');return{t:f?.innerText??'',rota:p.querySelector('a[data-google=rota]')?.href,rua:p.querySelector('a[data-google=rua]')?.href,des:p.querySelector('canvas')?.dataset.rota}})()`), min = Math.max(1, Math.round(l.metros / 80));
      exige(f.t.includes(l.nome), `${l.nome}: a ficha não tem o nome`); exige(new RegExp(`\\b${min}\\s*min`).test(f.t), `${l.nome}: a ficha não mostra ${min} min`); exige(f.t.replace(/[.\s]/g, '').includes(`${l.metros}m`) || f.t.includes(`${(l.metros / 1000).toFixed(1).replace('.', ',')} km`), `${l.nome}: a ficha não mostra ${l.metros} m`); exige(f.des === l.id, `${l.nome}: a rota não foi desenhada`);
      const u = f.rota ? new URL(f.rota) : null, v = f.rua ? new URL(f.rua) : null; exige(u?.hostname === 'www.google.com' && u.searchParams.get('api') === '1' && u.searchParams.get('origin') === bairro.centro.join(',') && u.searchParams.get('destination') === `${l.lat},${l.lon}` && u.searchParams.get('travelmode') === 'walking', `${l.nome}: link de rota errado: ${f.rota}`); exige(v?.hostname === 'www.google.com' && v.searchParams.get('viewpoint') === `${l.lat},${l.lon}`, `${l.nome}: link da rua errado: ${f.rua}`);
      exige(new RegExp(`\\b${min}\\s*min`).test(await js(`${q(`.lateral [data-lugar="${l.id}"]`)}.innerText`)), `${l.nome}: a lista não mostra ${min} min`);
      }
    }
    await foto('bairro-rota');
  });
  const area = predio.areas.find((a) => a.planta) ?? predio.areas[0], [l1, l2] = [bairro.lugares.find((l) => l.tipo === 'escola') ?? bairro.lugares[0], bairro.lugares.find((l) => l.tipo === 'mercado') ?? bairro.lugares[1]];
  await meta('V3 Prédio', async () => {
    await clicar('[data-aba=predio]'); await foto('predio');
    for (const a of predio.areas) { exige(a.entrega?.length && a.ilustrativo?.length, `${a.nome}: falta dizer o que é entregue ou o que é ilustrativo`); await clicar(`button[data-area=${a.id}]`); const t = await js(`${q('[data-painel=predio] [data-ficha]')}?.innerText??''`); for (const x of [a.nome, ...a.entrega, ...a.ilustrativo]) exige(t.includes(x), `${a.nome}: a ficha não mostra "${x}"`); }
    exige(!!predio.areas.some((a) => a.planta), 'nenhuma área abre em 3D'); for (const area of predio.areas.filter((a) => a.planta)) {
    await clicar(`button[data-area=${area.id}]`); await clicar(`[data-tres-d=${area.id}]`); await pronto3d('predio'); await espera(800); await foto(`predio-3d-${area.id}`);
    if (area === predio.areas.find((a) => a.planta)) { const largura = () => js(`${q('[data-painel=predio] iframe')}.getBoundingClientRect().width`), antes = await largura(); await clicar('[data-ampliar]'); exige(await largura() > antes && await js(`${q('.predio .lateral')}.inert`), 'ampliar o 3D não cobre a ficha'); await clicar('[data-ampliar]'); exige(await largura() === antes && !await js(`${q('.predio .lateral')}.inert`), 'reduzir o 3D não devolve a ficha'); }
    const { casa } = revisar(area.planta), p = await js(`(()=>{const p=document.querySelector('[data-painel=predio] iframe').contentWindow.casa.cam.p;return[p[0],p[2]]})()`); exige(livre(casa, ...p), `${area.nome}: a visita 3D começa em cima de um móvel`); await clicar('[data-fechar-3d]'); await espera(300); exige(!await js(`!!${q('[data-painel=predio] iframe')}`), `${area.nome}: o 3D continua aberto depois de fechar`);
    }
    // andar: sem escolha, cada botão dá um passo a partir do meio da barra, e limpar volta a ela
    const meio = Math.ceil(predio.andares / 2), limpar = '.predio .limpar', andar = () => js(`({v:+${q('[data-andar]')}.value,t:${q('.predio .andar output')}.innerText,a:document.querySelector('.predio .piso.aceso')?.dataset.piso??null})`);
    for (const [rotulo, n] of [['Um andar acima', meio + 1], ['Um andar abaixo', meio - 1]]) { await clicar(`[aria-label="${rotulo}"]`); let e = await andar(); exige(e.v === n && e.a === String(n) && e.t.startsWith(`${n}º andar`), `${rotulo}, sem andar escolhido: foi para ${JSON.stringify(e)}, deveria ${n}`); await clicar(limpar); e = await andar(); exige(e.v === meio && e.a === null && /Nenhum andar/.test(e.t), `limpar o andar deixou ${JSON.stringify(e)}`); }
    // a paisagem do apartamento acompanha o andar, também depois de o 3D já estar aberto, e diz que é ilustrativa
    const painel = q('[data-painel=apartamento]'), vista = () => js(`(()=>{const c=${painel}.querySelector('iframe').contentWindow.casa,R=c.R,g=R.gl,f=g.createFramebuffer(),[w,h]=R.Q.pano,s=[];g.bindFramebuffer(g.FRAMEBUFFER,f);for(let i=0;i<3;i++){g.framebufferTextureLayer(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,R.pano,0,i);const p=new Float32Array(4*w);g.readPixels(0,Math.round(h*.46),w,1,g.RGBA,g.FLOAT,p);s.push(Array.from({length:64},(_,k)=>p[4*Math.floor(k*w/64)+1]))}g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteFramebuffer(f);return{piso:R.piso,s,t:[...${painel}.querySelectorAll('.ap-recado p')].filter(e=>e.offsetParent).map(e=>e.innerText).join(' ')}})()`);
    const verDo = async (n) => { await clicar('[data-aba=predio]'); if (n) await js(`(()=>{const e=${q('[data-andar]')};e.value=${n};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); else await clicar(limpar); await clicar('[data-aba=apartamento]'); await clicar('[data-comodo=varanda]'); await espera(500); await pronto3d('apartamento'); return vista(); };
    const vistas = {}; for (const n of [...new Set([1, meio, predio.andares])]) { const v = vistas[n] = await verDo(n); exige(v.piso === 8 + 3 * (n - 1), `${n}º andar: a paisagem está a ${v.piso} m`); exige(v.t.includes(`ilustrativa do ${n}º andar`), `${n}º andar: a varanda não diz que a vista é ilustrativa: ${v.t}`); await foto(`vista-${n}`); }
    const difere = (a, b) => ['dia', 'entardecer', 'noite'].filter((_, i) => { const media = a.s[i].reduce((x, y) => x + y, 0) / 64; return a.s[i].reduce((x, y, k) => x + Math.abs(y - b.s[i][k]), 0) / 64 < 0.1 * media; });
    const andares = Object.keys(vistas); andares.slice(1).forEach((n, i) => { const iguais = difere(vistas[andares[i]], vistas[n]); exige(!iguais.length, `a vista do ${andares[i]}º e a do ${n}º andar são quase iguais: ${iguais.join(', ')}`); });
    const sem = await verDo(null); exige(sem.piso === (revisar(imovel.planta).casa.piso ?? null) && /vista é ilustrativa/.test(sem.t), `sem andar, a paisagem ficou a ${sem.piso} m`); await clicar('[data-aba=predio]');
    await js(`(()=>{const e=${q('[data-andar]')};e.value=7;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  });
  await meta('V6 Contato', async () => {
    for (const a of predio.areas) { const marcado = () => js(`${q(`[data-interesse=${a.id}]`)}.getAttribute('aria-pressed')`); await clicar(`button[data-area=${a.id}]`); await clicar(`[data-interesse=${a.id}]`); exige(await marcado() === 'true', `${a.nome}: não marca o interesse`); await clicar(`[data-interesse=${a.id}]`); exige(await marcado() === 'false', `${a.nome}: não desmarca o interesse`); }
    await clicar(`button[data-area=${area.id}]`); await clicar(`[data-interesse=${area.id}]`); exige(await js(`${q(`[data-interesse=${area.id}]`)}.getAttribute('aria-pressed')`) === 'true', 'o interesse não ficou marcado');
    await clicar('[data-aba=bairro]'); for (const l of [l1, l2]) { await clicar(`[data-tipo=${l.tipo}]`); await clicar(`.lateral [data-lugar="${l.id}"]`); await clicar(`[data-rotina="${l.id}"]`); }
    await js(`window.__abriu=0,window.open=()=>{window.__abriu++},1`); await clicar('header [data-contato]'); await foto('contato'); const m = await js(`({t:${q('#mensagem')}.value,h:${q('#enviar')}.href,open:window.__abriu})`);
    for (const x of [area.nome, l1.nome, l2.nome, imovel.nome]) exige(m.t.toLowerCase().includes(x.toLowerCase()), `a mensagem não cita ${x}`); exige(/\b7[ºo°]?/.test(m.t), 'a mensagem não cita o andar 7'); const u = new URL(m.h); exige(u.hostname === 'wa.me' && u.searchParams.get('text') === m.t, 'o link do WhatsApp não leva o texto da mensagem'); exige(m.open === 0, 'algo foi aberto sozinho'); if (!imovel.telefone) exige(await js(`(()=>{const a=${q('#sem-numero')},b=${q('#enviar')};return !a.hidden&&a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top})()`), 'sem telefone, o aviso de escolher o contato não vem antes do botão');
    await js(`(()=>{const e=${q('#mensagem')};e.value='Olá & até já? 100% #1\\nfim';e.dispatchEvent(new Event('input',{bubbles:true}))})()`); exige(new URL(await js(`${q('#enviar')}.href`)).searchParams.get('text') === 'Olá & até já? 100% #1\nfim', 'editar a mensagem não muda o link'); await js(`${q('#contato')}.close(),1`);
    await abrirVisita(false); await clicar('header [data-contato]'); const t = await js(`${q('#mensagem')}.value`); exige(t.includes(l1.nome), 'recarregar a página perdeu o que estava marcado'); await js(`${q('#contato')}.close(),1`);
  });
  if (imovel.acabamentos) await meta('V14 Cores', async () => {
    const planta = abrir(imovel.planta), original = Buffer.from(buildScene(montarCasa(planta)).vertices), janela3d = `${q('[data-painel=apartamento] iframe')}.contentWindow`;
    // média de cada cor em 64 blocos da imagem do 3D, desenhada na hora, com a câmera e as luzes paradas
    const imagem = () => js(`(()=>{const c=${janela3d}.casa,g=c.R.gl;c.R.render(c.st,c.cam);const w=g.drawingBufferWidth,h=g.drawingBufferHeight,p=new Uint8Array(w*h*4),s=new Array(192).fill(0),n=new Array(64).fill(0);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,p);for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const b=Math.floor(y*8/h)*8+Math.floor(x*8/w),o=(y*w+x)*4;n[b]++;for(let k=0;k<3;k++)s[b*3+k]+=p[o+k]}return s.map((v,i)=>v/n[Math.floor(i/3)])})()`), difere = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
    const onde = () => js(`(()=>{const c=${janela3d}.casa.cam;return JSON.stringify([[...c.p],c.yaw,c.pitch])})()`), painel = '.ap-cores';
    await clicar('[data-aba=apartamento]'); await clicar('[data-comodo=sala]'); await espera(700); await pronto3d('apartamento'); await js(`${janela3d}.__mesma=1`); if (!await js(`${q(painel)}.open`)) await clicar(`${painel} summary`); await espera(2500); const antes = await onde(), base = await imagem();
    for (const g of imovel.acabamentos) {
      exige(!g.opcoes[0].trocas, `${g.nome}: a primeira opção precisa ser a da planta, sem trocas`);
      for (const o of [...g.opcoes.slice(1), g.opcoes[0]]) {
        const nome = `${g.nome}, ${o.nome}`, nova = trocar(planta, o.trocas ?? {}), erros = conferir(nova); exige(!erros.length, `${nome}: ${erros.join('; ')}`); const casa = montarCasa(planta); repintar(casa, montarCasa(nova)); const pintada = Buffer.from(buildScene(casa).vertices); // com material ou medida diferente, repintar para com erro
        exige(pintada.equals(Buffer.from(buildScene(montarCasa(nova)).vertices)), `${nome}: repintar não dá o mesmo que montar de novo`); exige(pintada.equals(original) === !o.trocas, `${nome}: as cores ${o.trocas ? 'não mudam' : 'não voltam às da planta'}`);
        await clicar(`[data-acabamento=${g.id}-${o.id}]`); exige(await js(`[...document.querySelectorAll('[data-acabamento^=${g.id}-][aria-pressed=true]')].map(e=>e.dataset.acabamento).join()`) === `${g.id}-${o.id}`, `${nome}: não ficou marcada sozinha`); await espera(2500); const d = difere(base, await imagem());
        // 1,2: com a soma de quadros (TAA) o piso muda uns 1,4; voltar à cor da planta fica perto de 0,1
        exige(o.trocas ? d > 1.2 : d < 1, `${nome}: a imagem da sala mudou ${d.toFixed(2)} de 255`); exige(await js(`${janela3d}.__mesma===1`) && await onde() === antes, `${nome}: a troca recarregou o 3D ou moveu a câmera`); await foto(`cores-${g.id}-${o.id}`);
      }
    }
    // a escolha volta depois de recarregar e chega à mensagem
    const fim = imovel.acabamentos.map((g) => [g, g.opcoes.at(-1)]); for (const [g, o] of fim) await clicar(`[data-acabamento=${g.id}-${o.id}]`); await espera(2500); const escolhida = await imagem();
    await abrirVisita(false); await pronto3d('apartamento'); await espera(4000); const d = difere(escolhida, await imagem()); exige(d < 1.5, `ao recarregar, a imagem não voltou com as cores escolhidas (diferença de ${d.toFixed(2)})`);
    await clicar('header [data-contato]'); const m = await js(`${q('#mensagem')}.value`); for (const [g, o] of fim) exige(m.toLowerCase().includes(`${g.nome} ${o.nome}`.toLowerCase()), `a mensagem não cita ${g.nome} ${o.nome}`); await js(`${q('#contato')}.close(),1`);
  });
  await meta('V9 Honestidade', async () => {
    await clicar('[data-aba=bairro]'); const ve = (re, sel) => js(`(()=>{${visivel}return[...document.querySelectorAll('[data-painel=bairro] ${sel}')].some(e=>visivel(e)&&${re}.test(e.innerText))})()`);
    exige(await ve('/OpenStreetMap/', 'a[href*="openstreetmap.org/copyright"]'), 'o crédito do OpenStreetMap, com o link da licença, não está visível'); exige(await ve('/aproximad/i', 'p'), 'não está visível que o tempo é aproximado');
    exige(await js(`(()=>{${visivel}const e=${q('#aviso')};return visivel(e)&&/demonstra/i.test(e.innerText)})()`), 'falta o aviso de demonstração');
  });
  await meta('V7 Celular', async () => {
    await tela(375, 812, true); await abrirVisita(false); await pronto3d('apartamento');
    for (const aba of ['apartamento', ...(imovel.acabamentos ? ['cores'] : []), 'predio', 'predio-ficha', 'predio-3d', 'bairro', 'bairro-ficha', 'contato']) {
      if (aba === 'contato') await clicar('header [data-contato]'); else if (aba === 'cores') await clicar('.ap-cores summary'); else if (aba === 'predio-ficha') await clicar(`button[data-area=${area.id}]`); else if (aba === 'predio-3d') { await clicar(`[data-tres-d=${area.id}]`); await pronto3d('predio'); } else if (aba === 'bairro-ficha') await clicar(`.lateral [data-lugar="${l1.id}"]`); else await clicar(`[data-aba=${aba}]`); await espera(400); await foto(`celular-${aba}`);
      const r = await js(`(()=>{${visivel}const raiz=document.scrollingElement,docs=[document,...[...document.querySelectorAll('iframe')].filter(visivel).map(f=>f.contentDocument)],ruins=docs.flatMap(d=>[...d.querySelectorAll('button,a.botao,a.principal')]).filter(visivel).filter(e=>e.getBoundingClientRect().height<39.5).map(e=>(e.innerText||e.getAttribute('aria-label')||e.className).trim().slice(0,30)+' '+Math.round(e.getBoundingClientRect().height)+'px');const largo=[...document.querySelectorAll('.lateral,dialog[open],header,footer')].filter(visivel).filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName);return{w:raiz.scrollWidth,ruins,largo}})()`);
      exige(r.w <= 375, `${aba}: a página tem ${r.w} px de largura`); exige(!r.ruins.length, `${aba}: botões baixos: ${r.ruins.slice(0, 6).join(', ')}`); exige(!r.largo.length, `${aba}: conteúdo passa da largura em ${r.largo.join(', ')}`);
    }
  });
  await meta('V13 Chegada', async () => {
    const { casa } = revisar(imovel.planta), sala = imovel.comodos[0], camera = () => js(`(()=>{const c=document.querySelector('[data-painel=apartamento] iframe').contentWindow.casa.cam;return{p:[...c.p],yaw:c.yaw}})()`);
    const andou = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]), virou = (a, b) => Math.abs(a.yaw - b.yaw) * 180 / Math.PI;
    for (const [w, h] of [[320, 568], [360, 640], [390, 844], [844, 390], [1366, 768]]) {
      const movel = w < 1000, em = `${w} × ${h}`; await tela(w, h, movel); await pedir('Emulation.setTouchEmulationEnabled', { enabled: movel }); await abrirVisita(false); await pronto3d('apartamento'); await espera(400); await foto(`chegada-${w}`);
      const a = await camera(), [x, , z] = a.p, folga = Math.min(...casa.colliders.map(([x0, z0, x1, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))));
      exige(casa.zones[casa.zoneAt(a.p)]?.id === sala.comodo && livre(casa, x, z), `${em}: a chegada fica fora do cômodo ou em cima de um móvel`); exige(folga > 0.2, `${em}: a câmera chega a ${folga.toFixed(2)} m de um móvel ou parede, perto demais`);
      const dedo = (tipo, px) => (movel ? pedir('Input.dispatchTouchEvent', { type: ['touchStart', 'touchMove', 'touchEnd'][tipo], touchPoints: tipo === 2 ? [] : [{ x: px, y: h * 0.6 }] }) : pedir('Input.dispatchMouseEvent', { type: ['mousePressed', 'mouseMoved', 'mouseReleased'][tipo], x: px, y: h * 0.6, button: 'left', buttons: tipo === 2 ? 0 : 1, clickCount: 1 }));
      await dedo(0, w * 0.75); for (let i = 1; i <= 8; i++) { await dedo(1, w * 0.75 - i * 8); await espera(40); } await dedo(2, w * 0.75 - 64); await espera(600);
      const b = await camera(); exige(virou(a, b) > 3 && andou(a, b) < 0.01, `${em}: arrastar virou ${virou(a, b).toFixed(1)}° e andou ${andou(a, b).toFixed(2)} m; deveria só virar`);
      await tela(h, w, movel); await espera(600); const c = await camera(); exige(virou(b, c) < 0.1 && andou(b, c) < 0.01, `${em}: girar o aparelho reenquadrou a câmera`);
    }
    await pedir('Emulation.setTouchEmulationEnabled', { enabled: false });
  });
  await meta('V1 Abre', async () => {
    await tela(1280, 800, false); await js(`localStorage.setItem('visita-${id}',JSON.stringify({andar:99,interesses:['${area.id}','${area.id}','nada'],rotina:7})),1`); await abrirVisita(false); await clicar('header [data-contato]'); const m = await js(`${q('#mensagem')}.value`); exige(!/99/.test(m) && m.toLowerCase().split(area.nome.toLowerCase()).length === 2, 'dados guardados inválidos chegam à mensagem'); await js(`${q('#contato')}.close(),1`);
    await js(`location.hash='constructor',1`); await espera(300); exige(await js(`${q('#erro')}.hidden&&!${q('[data-painel=apartamento]')}.hidden`), 'um endereço com aba inexistente derruba a página');
    const r = await js(`({abas:document.querySelectorAll('[data-aba]').length,erro:!document.querySelector('#erro').hidden})`); exige(r.abas === 3, `${r.abas} abas`); exige(!r.erro, 'a página mostra um erro'); exige(!fora.length, `pedidos a outros sites: ${fora.slice(0, 5).join(', ')}`); exige(!avisos.length, `erros no console ou na rede: ${avisos.slice(0, 5).join(' | ')}`); exige(!falhas.length, `erros na página: ${falhas.map((f) => f.split('\n')[0]).join(' | ')}`);
  });
} finally { await pag.fechar(); }
const ruins = metas.filter((m) => m.falhas.length); console.log(`\n${metas.length - ruins.length} de ${metas.length} metas automáticas passaram.${fotos ? ' Fotos em fotos/visita-*.jpg.' : ''} V11 e V12 dependem de olhar e usar.`); process.exit(ruins.length ? 1 : 0);
