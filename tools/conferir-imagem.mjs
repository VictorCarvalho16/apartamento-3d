// Testa as metas automáticas de docs/fotorrealismo.md em um navegador de verdade e tira as fotos das metas de olhar.
// Uso: node tools/conferir-imagem.mjs                    todas as metas; sai com código 1 se alguma falhar
//      node tools/conferir-imagem.mjs --so F1,F3         só algumas
//      node tools/conferir-imagem.mjs --base ../antes    compara com outra cópia do projeto (F4 e F5 precisam dela)
//      node tools/conferir-imagem.mjs --fotos pasta      só as fotos, nas poses fixas; --planta e --qualidade restringem
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), PLANTAS = ['apartamento', 'estudio', 'academia', 'garagem', 'lazer', 'modelo', 'sol-real'];
const opt = {}; for (let i = 2; i < process.argv.length; i += 2) { const k = process.argv[i]; if (!/^--(so|base|fotos|planta|qualidade)$/.test(k) || !process.argv[i + 1]) { console.error('Opções: --so F1,F2  --base pasta  --fotos pasta  --planta id,id  --qualidade alta|media|baixa|minima'); process.exit(1); } opt[k.slice(2)] = process.argv[i + 1]; }
const base = opt.base && resolve(opt.base), ids = opt.planta?.split(',') ?? PLANTAS, espera = (ms) => new Promise((r) => setTimeout(r, ms));

// poses fixas: [nome, de, para]. As mesmas antes e depois, para a comparação valer. Alturas em metros
export const POSES = {
  apartamento: [
    ['cama', [1.9, 1.6, 1.9], [-0.3, 0.6, -1.2]], ['cama-perto', [1.2, 1.35, -0.2], [-0.2, 0.62, -1.4]], ['sala', [-1.45, 1.6, 6.5], [1.2, 0.9, 4.2]], ['sala-varanda', [-1.6, 1.6, 4.9], [3.6, 1.2, 4.9]], ['sofa', [0.2, 1.4, 4.9], [0.9, 0.5, 6.7]],
    ['cozinha', [-2.3, 1.6, 3.4], [-4.8, 1.0, 5.4]], ['jantar', [-0.9, 1.5, 3.9], [-2.6, 0.7, 5.3]], ['estante', [-0.8, 1.55, 4.3], [-0.8, 1.2, 2.6]], ['varanda', [2.9, 1.6, 4.8], [9, 1.3, 4.6]], ['varanda-lado', [2.8, 1.6, 6.7], [6, 1.3, 2.6]],
    ['box', [-3.1, 1.6, 2.1], [-3.9, 1.1, 0.3]], ['box-lado', [-4.4, 1.6, 1.0], [-3.2, 1.1, 0.4]], ['pia', [-3.6, 1.5, 1.9], [-4.85, 0.95, 1.7]],
  ],
  estudio: [['chegada', null, null], ['cama', [2.6, 1.6, 2.7], [0.8, 0.6, 3.6]], ['cozinha', [4.3, 1.6, 2.0], [5.0, 1.0, 4.3]], ['varanda', [3.7, 1.6, -0.5], [3.4, 1.3, -6]]],
  academia: [['chegada', null, null], ['pesos', [6.2, 1.6, 2.6], [4.1, 0.8, 0.2]], ['estacao', [7.2, 1.6, 4.4], [9.7, 1.1, 2.2]], ['espelho', [3.2, 1.6, 3.0], [1.6, 1.3, 0.1]]],
  garagem: [['chegada', null, null], ['carro-frente', [2.2, 1.5, 8.4], [1.8, 0.7, 3.4]], ['carro-lado', [6.4, 1.4, 6.0], [4.0, 0.7, 3.0]], ['pilar', [10.4, 1.6, 7.6], [8, 1.6, 4.3]], ['pilar-lado', [12.6, 1.6, 6.4], [8, 2.2, 4.3]]],
  lazer: [['chegada', null, null], ['mesa', [3.6, 1.6, 1.3], [6.6, 0.9, 4.0]], ['estar', [5.0, 1.6, 5.2], [1.6, 0.9, 1.4]]],
  'sol-real': [['sala', [3.9, 1.6, 3.1], [0.5, 1.25, 1.3]], ['varanda', [2.2, 1.6, 2.9], [2.2, 1.4, -3]]],
  modelo: [['chegada', null, null], ['sala', [3.9, 1.6, 0.7], [0.8, 0.9, 2.6]]],
};
export const HORAS = { dia: 0, tarde: 1, noite: 2 };

const abrir = async (raiz, id, q) => { const { abrirNavegador } = await import(pathToFileURL(join(raiz, 'tools/navegador.mjs')).href); const p = await abrirNavegador(raiz, id, q);
  await p.js(`(()=>{const c=casa,i=c.dados.inicio;window.poseDe=(de,para)=>{if(!de)return[[i.em[0],1.62,i.em[1]],Math.PI-(i.giro??180)*Math.PI/180,(i.inclina??-6)*Math.PI/180];const d=para.map((v,k)=>v-de[k]);return[de,Math.atan2(d[0],-d[2]),Math.atan2(d[1],Math.hypot(d[0],d[2]))]};
  window.luzesDe=(h)=>{const L=new Set((c.dados.momentos?c.dados.momentos[h].peso[2]:h===2)?[...c.dados.acesas,...c.dados.noite]:c.dados.acesas);return{time:h,...Object.fromEntries(c.dados.circuitos.map(k=>[k.id,L.has(k.id)?1:0]))}};
  window.posar=async(de,para,h,extra={})=>{const[p,y,t]=poseDe(de,para),o={...luzesDe(h),...extra};await c.shot(p,y,t,o);for(let i=0;c.loader&&i<60&&!c.loader.ready(c.R.need);i++){await new Promise(r=>setTimeout(r,80));if(c.loader.ready(c.R.need))await c.shot(p,y,t,o)}c.R.render(c.st,c.cam)};return 1})()`); return p; };
const tela = (p, w, h) => p.pedir('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });

// ---------- metas de olhar: uma folha por planta e horário, com todas as poses
if (opt.fotos) {
  const pasta = resolve(opt.fotos), W = 800, H = 500; mkdirSync(pasta, { recursive: true });
  for (const id of ids) {
    const p = await abrir(RAIZ, id, opt.qualidade ?? 'alta'); try {
      await tela(p, 1280, 800); await espera(300);
      // No sol real, a terceira posição ainda é dia. Use os horários da planta.
      const horarios = await p.js('casa.dados.solReal ? casa.dados.momentos.map((m,i)=>[m.nome.toLowerCase(),i]) : null');
      for (const [nome, h] of horarios ?? Object.entries(HORAS)) {
        const l = POSES[id]; await p.js(`(()=>{const f=window.folha=document.createElement('canvas');f.width=${W * 2};f.height=${Math.ceil(l.length / 2) * H};window.lapis=f.getContext('2d');lapis.font='600 18px sans-serif';return 1})()`);
        for (const [i, [t, de, para]] of l.entries()) await p.js(`(async()=>{await posar(${JSON.stringify(de)},${JSON.stringify(para)},${h});const c=document.querySelector('#c'),x=${(i % 2) * W},y=${Math.floor(i / 2) * H};lapis.drawImage(c,x,y,${W},${H});lapis.fillStyle='rgba(0,0,0,.6)';lapis.fillRect(x,y,150,28);lapis.fillStyle='#fff';lapis.fillText('${t}',x+8,y+20);return 1})()`);
        const jpg = await p.js(`folha.toDataURL('image/jpeg',.9)`), arq = join(pasta, `${id}-${nome}.jpg`); writeFileSync(arq, Buffer.from(jpg.split(',')[1], 'base64')); console.log(arq);
      }
      if (p.falhas.length) { console.error(`${id}: erros na página\n${p.falhas.join('\n')}`); process.exitCode = 1; }
    } finally { await p.fechar(); }
  }
  process.exit();
}

// ---------- metas automáticas
const metas = [], meta = (id, nome, fn, precisa = false) => metas.push({ id, nome, fn, precisa });
const cena = async (raiz, id) => { const { abrirPlanta } = await import(pathToFileURL(join(raiz, 'tools/luz.mjs')).href), { buildScene, caixas } = await import(pathToFileURL(join(raiz, 'src/scene.js')).href), casa = abrirPlanta(id), s = buildScene(casa); return { casa, hash: s.hash, caixas: caixas(casa), tris: s.numTris, pontos: s.atlasH }; };
const comLuz = (raiz) => PLANTAS.filter((id) => existsSync(join(raiz, 'assets/luz', id, 'indice.json')));
const indice = (raiz, id) => JSON.parse(readFileSync(join(raiz, 'assets/luz', id, 'indice.json')));

meta('F1', 'Abre: todas as plantas, na Alta e na Mínima, sem erro na página', async () => {
  const ruim = []; for (const id of ids) for (const q of ['alta', 'minima']) { let p; try { p = await abrir(RAIZ, id, q); await tela(p, 480, 300);
    if (q === 'alta' && existsSync(join(RAIZ, 'assets/luz', id, 'indice.json')) && indice(RAIZ,id).niveis.alta.direcoes) {
      if (!await p.js('!!(casa.R.momentos && casa.R.contato60 && casa.R.natural60)')) ruim.push(id + ': atlas direcional não foi ativado');
    }
     for (let h = await p.js('casa.dados.momentos.length'); h--;) await p.js(`posar(null,null,${h})`); if (p.falhas.length) ruim.push(`${id}/${q}: ${p.falhas[0].split('\n')[0]}`); } catch (e) { ruim.push(`${id}/${q}: ${e.message}`); } finally { await p?.fechar(); } }
  return [ruim, `${ids.length} plantas × 2 níveis × todos os horários`];
});
meta('F2', 'Brancos: ao sol o tecido mantém dobras e quase nada estoura', async () => {
  // estourado: os três canais em 250 ou mais. dobras: diferença média entre pontos a 4 pixels, só onde a imagem é clara. A região é da tela, de 0 a 1
  const ruim = [], nota = []; for (const q of ['alta', 'minima']) { const p = await abrir(RAIZ, 'apartamento', q); try {
    await tela(p, 1280, 800); await espera(300); for (const [t, reg, h] of [['cama', [0.1, 0.45, 0.75, 0.95], 0], ['cama-perto', [0, 0.35, 0.9, 1], 0], ['sala-varanda', [0, 0.45, 1, 1], 0], ['sofa', [0, 0.3, 1, 1], 0]]) {
      const [, de, para] = POSES.apartamento.find((v) => v[0] === t), r = await p.js(`(async()=>{await posar(${JSON.stringify(de)},${JSON.stringify(para)},${h});const c=document.querySelector('#c'),k=document.createElement('canvas');k.width=960;k.height=600;const x=k.getContext('2d');x.drawImage(c,0,0,960,600);const[a,b,d,e]=${JSON.stringify(reg)},X=a*960|0,Y=b*600|0,W=(d-a)*960|0,H=(e-b)*600|0,D=x.getImageData(X,Y,W,H).data;let n=0,s=0,m=0,q=0;const L=(i)=>.3*D[i]+.59*D[i+1]+.11*D[i+2];for(let v=0;v<H-4;v++)for(let u=0;u<W-4;u++){const i=(v*W+u)*4;n++;if(D[i]>=250&&D[i+1]>=250&&D[i+2]>=250)s++;const l=L(i);if(l>175){m++;q+=Math.abs(l-L(i+16))+Math.abs(l-L(i+16*W))}}return{estouro:s/n*100,claro:m/n*100,dobras:m?q/m:0}})()`);
      nota.push(`${q}/${t} ${r.estouro.toFixed(2)}% estourado, ${r.claro.toFixed(0)}% claro, dobras ${r.dobras.toFixed(1)}`); if (r.estouro > 0.5) ruim.push(`${q}/${t}: ${r.estouro.toFixed(2)}% da região estourada (até 0,5%)`);
    } } finally { await p.fechar(); } }
  return [ruim, nota.join('; ')];
});
meta('F3', 'Exposição: converge sem pulsar e volta ao mesmo valor', async () => {
  const ruim = [], nota = []; for (const q of ['alta', 'minima']) { const p = await abrir(RAIZ, 'apartamento', q); try {
    await tela(p, 1280, 800); await espera(300); const V = (n) => { const [, de, para] = POSES.apartamento.find((v) => v[0] === n); return `poseDe(${JSON.stringify(de)},${JSON.stringify(para)})`; };
    // anda em tempo de máquina: 0,016 s por quadro, para o resultado não depender da pressa do navegador
    await p.js(`window.ir=([p,y,t],o)=>{casa.cam.p=p.slice();casa.cam.yaw=y;casa.cam.pitch=t;Object.assign(casa.target,o)};window.passar=async(s)=>{const l=[];casa.paused=false;const f=performance.now()+s*1000;while(performance.now()<f){await new Promise(r=>requestAnimationFrame(r));l.push(casa.R.exposure)}return l};1`);
    const osc = (l) => Math.max(...l) / Math.min(...l) - 1;
    for (const [n, h, extra] of [['sala', 0, {}], ['sala', 1, {}], ['sala', 2, {}], ['sala', 2, { 'tv-sala': 1 }], ['cama', 0, {}], ['sala-varanda', 0, {}]]) { const l = await p.js(`(async()=>{await posar(null,null,0);ir(${V(n)},{...luzesDe(${h}),...${JSON.stringify(extra)}});await passar(7);return passar(3)})()`), o = osc(l); nota.push(`${q}/${n}${['', ' tarde', ' noite'][h]}${extra['tv-sala'] ? ' com TV' : ''} ${(o * 100).toFixed(1)}%`); if (o > 0.02) ruim.push(`${q}/${n} hora ${h}${extra['tv-sala'] ? ' com TV' : ''}: varia ${(o * 100).toFixed(1)}% parada (até 2%)`); }
    const [a, b, c] = await p.js(`(async()=>{const o=[];for(const v of [${V('sala-varanda')},${V('cozinha')},${V('sala-varanda')}]){ir(v,luzesDe(0));await passar(7);o.push(casa.R.exposure)}return o})()`); nota.push(`${q}: varanda ${a.toFixed(2)}, cozinha ${b.toFixed(2)}, varanda ${c.toFixed(2)}`); if (Math.abs(c / a - 1) > 0.02) ruim.push(`${q}: voltou à varanda em ${c.toFixed(2)}, era ${a.toFixed(2)}`);
    const dif = await p.js(`(async()=>{const o=[];for(const h of [0,1,2]){await posar(...[${JSON.stringify(POSES.apartamento.find((v) => v[0] === 'sala').slice(1))}][0],h);const k=document.createElement('canvas');k.width=64;k.height=40;const x=k.getContext('2d');x.drawImage(document.querySelector('#c'),0,0,64,40);const D=x.getImageData(0,0,64,40).data;let r=0,b=0,g=0;for(let i=0;i<D.length;i+=4){r+=D[i];g+=D[i+1];b+=D[i+2]}o.push([r,g,b].map(v=>Math.round(v/2560)))}return o})()`); nota.push(`${q}: cor média dia/tarde/noite ${dif.map((v) => v.join(',')).join(' | ')}`);
    if (Math.max(...dif[0].map((v, i) => Math.abs(v - dif[1][i]))) < 8 || Math.max(...dif[1].map((v, i) => Math.abs(v - dif[2][i]))) < 8) ruim.push(`${q}: os horários ficaram parecidos`);
  } finally { await p.fechar(); } }
  return [ruim, nota.join('; ')];
});
meta('F4', 'Medidas: colisão igual e tamanho dos móveis até 3 cm do original', async () => {
  const ruim = []; let n = 0; for (const id of ['apartamento', 'estudio', 'modelo']) { const a = await cena(base, id), b = await cena(RAIZ, id); if (JSON.stringify(a.casa.colliders) !== JSON.stringify(b.casa.colliders)) ruim.push(`${id}: a colisão mudou`);
    for (const [k, c] of a.caixas) { const d = b.caixas.get(k); n++; if (!d) { ruim.push(`${id}/${k}: sumiu`); continue; } const t = b.casa.partes.find((q) => q.item.id === k), folga = t.def.grupo === 'Plantas' ? 0.12 : 0.03, m = Math.max(...c.flatMap((v, i) => v.map((x, j) => Math.abs(x - d[i][j])))); if (m > folga) ruim.push(`${id}/${k}: mudou ${(m * 100).toFixed(1)} cm`); } }
  return [ruim, `${n} peças`];
}, true);
meta('F5', 'Peso: triângulos, pontos de luz e download até 15% acima do original', async () => {
  const ruim = [], nota = []; for (const id of comLuz(base)) { const a = await cena(base, id), b = await cena(RAIZ, id), mb = (r) => indice(r, id).niveis.alta.comodos.reduce((s, c) => s + c.bytes, 0) / 1e6, v = [['triângulos', a.tris, b.tris, id === 'garagem' || id === 'academia' ? 1.6 : 1.15], ['altura do atlas', a.pontos, b.pontos, 1.15], ['MB na Alta', mb(base), mb(RAIZ), 1.15]];
    for (const [t, x, y, lim] of v) if (y > x * lim) ruim.push(`${id}: ${t} foi de ${+x.toFixed(1)} para ${+y.toFixed(1)}`); nota.push(`${id} ${v.map(([t, x, y]) => `${t} ${((y / x - 1) * 100).toFixed(0)}%`).join(', ')}`); }
  return [ruim, nota.join('; ')];
}, true);
meta('F6', 'Desempenho: no mínimo 30 FPS na Média, em janela de 1920×1080', async () => {
  // Apple M1, sem mais nada pesado aberto. Vale a menor de duas medidas de cada pose. Com --base, mede o original só para comparar
  const ruim = [], nota = [], casos = ['apartamento', 'estudio', 'academia', 'garagem', 'lazer'].filter((k) => ids.includes(k)), ordem = base ? [['a', base], ['b', RAIZ], ['b', RAIZ], ['a', base]] : [['b', RAIZ], ['b', RAIZ]]; let feitas = 0; for (const id of casos) {
    const poses = POSES[id].slice(0, 5), t = { a: poses.map(() => Infinity), b: poses.map(() => Infinity) }, res = {}; for (const [k, raiz] of ordem) { console.log(`     ${++feitas}/${casos.length * ordem.length} ${id}/media, código ${k === 'a' ? 'anterior' : 'atual'}`); const p = await abrir(raiz, id, 'media'); try { await tela(p, 1920, 1080); await espera(500); for (const [i, [, de, para]] of poses.entries()) { const [ms, w] = await p.js(`(async()=>{await posar(${JSON.stringify(de)},${JSON.stringify(para)},0);casa.bench(10,1);return [Math.min(casa.bench(40,1),casa.bench(40,1)),casa.R.hdr.w+'×'+casa.R.hdr.h]})()`); t[k][i] = Math.min(t[k][i], ms); res[k] = w; } } finally { await p.fechar(); } }
    nota.push(`${id}/media ${res.b}: ${poses.map(([n], i) => `${n} ${base ? `${t.a[i]}→` : ''}${t.b[i]} ms`).join(', ')}`); for (const [i, ms] of t.b.entries()) if (ms > 1000 / 30) ruim.push(`${id}/${poses[i][0]}: ${ms} ms (${(1000 / ms).toFixed(0)} FPS)`);
  }
  return [ruim, nota.join('; ')];
});
meta('F7', 'Luz: a calculada é desta geometria e está na qualidade final', async () => {
  const ruim = []; for (const id of comLuz(RAIZ)) { const c = await cena(RAIZ, id), { assinatura } = await import('../src/planta.js'), i = indice(RAIZ, id); if (i.cena !== c.hash) ruim.push(`${id}: a geometria mudou depois do cálculo`); if (i.assinatura !== assinatura(c.casa.planta)) ruim.push(`${id}: a planta mudou depois do cálculo`); const m = join(RAIZ, 'tools/luz', `${id}.json`); if (existsSync(m)) { const j = JSON.parse(readFileSync(m)); if (j.cena !== i.cena) ruim.push(`${id}: o mestre não é o desta luz`); if ((j.qualidade ?? 1) < 1) ruim.push(`${id}: é rascunho`); } }
  return [ruim, comLuz(RAIZ).join(', ')];
});
meta('F8', 'Chegada: o modelo abre com o sofá e a janela à vista', async () => {
  const p = await abrir(RAIZ, 'modelo', 'media'); try { await tela(p, 1280, 800); await espera(300); const r = await p.js(`(async()=>{await posar(null,null,0);const c=casa.cam,W=1280/800,f=1/Math.tan(c.fov/2),ver=(q)=>{const d=q.map((v,i)=>v-c.p[i]),D=(a)=>a[0]*d[0]+a[1]*d[1]+a[2]*d[2],z=-D(c.z);return z>0&&Math.abs(D(c.x)*f/W/z)<.95&&Math.abs(D(c.y)*f/z)<.95};const meio=([a,b])=>a.map((v,i)=>(v+b[i])/2),k=casa.caixas(),s=casa.dados.zones.flatMap(z=>z.itens).find(i=>i.item.tipo==='sofa'),j=casa.dados.aberturas.find(o=>o.tipo==='janela');return{sofa:ver(meio(k.get(s.item.id))),janela:ver(meio(j.box))}})()`); return [Object.entries(r).filter(([, v]) => !v).map(([k]) => `${k} fora do quadro`), '1280 × 800']; } finally { await p.fechar(); }
});

// altura e azimute de referência em São Paulo (-23.588, -46.635), calculados com outro programa (PyEphem 4), sem refração
const SOL_REF = [['2026-03-20', 9, 37.42, 70.55], ['2026-03-20', 13, 63.88, 333.03], ['2026-03-20', 17, 16.84, 277.69], ['2026-06-21', 9, 24.41, 47.56], ['2026-06-21', 13, 41.33, 344.17], ['2026-06-21', 17, 5.06, 298.32], ['2026-12-21', 9, 47.87, 99.45], ['2026-12-21', 13, 77.32, 267.91], ['2026-12-21', 17, 23.18, 253.43]];
meta('F9', 'Sol real: a posição bate com a referência e cada hora usa o seu sol', async () => {
  const { soisDe } = await import('../src/sol.js'), ruim = []; for (const [data, h, altura, azimute] of SOL_REF) { const [s] = soisDe({ latitude: -23.588, longitude: -46.635, fuso: -3, data, horas: [h] }), giro = Math.abs(s.azimute - azimute) * Math.cos(altura * Math.PI / 180); if (Math.abs(s.altura - altura) > 0.05 || giro > 0.05) ruim.push(`${data} ${h}h: ${s.altura.toFixed(2)} e ${s.azimute.toFixed(2)}, deveria ${altura} e ${azimute}`); }
  const p = await abrir(RAIZ, 'sol-real', 'minima'); try {
    const r = await p.js(`(async()=>{const c=casa,o=[];for(const [i,m] of c.dados.momentos.entries()){await posar(null,null,i);o.push({nome:m.nome,sol:c.R.sol,certo:m.sol,forca:c.st.sunC[0],noite:m.peso[2]})}return{o,aviso:document.querySelector('#sol').textContent}})()`);
    for (const m of r.o) if (m.sol !== m.certo || (m.noite ? m.forca > 0.1 : m.forca < 5)) ruim.push(`${m.nome}: sol ${m.sol} com força ${m.forca.toFixed(2)}`); if (!/21\/6\/2026.*Prédios vizinhos/.test(r.aviso)) ruim.push(`a tela inicial não diz data, hora e limites: ${r.aviso}`); if (p.falhas.length) ruim.push(p.falhas[0]);
  } finally { await p.fechar(); } return [ruim, `${SOL_REF.length} posições e 4 momentos`];
});

meta('F10', 'Shaders: o Direct3D do Windows aceita todos', async () => {
  const { conferirShaders } = await import('./conferir-shaders.mjs'), ruim = []; let n = 0, real = true;
  for (const id of ids) for (const q of ['alta', 'minima']) try { const r = await conferirShaders(RAIZ, id, q); n += r.programas; real &&= r.direct3d; ruim.push(...r.falhas.map((f) => `${id}/${q}: ${f}`)); } catch (e) { ruim.push(`${id}/${q}: ${e.message}`); }
  return [ruim, `${n} programas${real ? ', compilados no Direct3D' : '; sem Direct3D neste computador, só a busca no texto: rode também no Windows'}`];
});

const so = opt.so?.split(','); let falhou = false;
const rodar = metas.filter((m) => !so || so.includes(m.id)); for (const [n, m] of rodar.entries()) { if (m.precisa && !base) { console.log(`–  ${m.id} ${m.nome}: não testada, falta --base`); continue; } console.log(`[${n + 1}/${rodar.length}] ${m.id} rodando...`); let ruim, nota; try { [ruim, nota] = await m.fn(); } catch (e) { ruim = [e.message]; } falhou ||= ruim.length > 0; console.log(`${ruim.length ? '✗ ' : '✓ '} ${m.id} ${m.nome}${nota ? `\n     ${nota}` : ''}${ruim.map((r) => `\n     FALHA: ${r}`).join('')}`); }
process.exit(falhou ? 1 : 0);
