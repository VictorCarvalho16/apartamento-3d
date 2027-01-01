// Mesmo enquadramento na revisão atual e numa cópia limpa indicada por --base.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrirNavegador } from './navegador.mjs';

const base = process.argv[2] === '--base';
const pasta = 'fotos/panoramas/' + (base ? 'antes' : 'depois');
mkdirSync(pasta, { recursive: true });
const pag = await abrirNavegador(resolve(base ? process.argv[3] : '.'), 'apartamento', 'media');
const { js, pedir } = pag;
const esperar = ms => new Promise(r => setTimeout(r, ms));
const casa = 'document.querySelector("[data-painel=apartamento] iframe").contentWindow.casa';
const clicar = s => js(`document.querySelector('${s}').click(),1`);
async function ate(expr) {
  for (let i = 0; i < 240; i++) {
    if (await js(expr).catch(() => false)) return;
    await esperar(250);
  }
  throw Error(expr + ' ' + pag.falhas.join());
}
async function foto(nome) {
  const { data } = await pedir('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  writeFileSync(pasta + '/' + nome + '.jpg', Buffer.from(data, 'base64'));
}
async function ver(n, hora, nome, esperado) {
  await clicar('[data-aba=predio]');
  await js(`(()=>{const e=document.querySelector('[data-andar]');e.value=${n};e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await clicar('[data-aba=apartamento]');
  await clicar('[data-comodo=varanda]');
  await ate('!!document.querySelector(".ap-fotos:enabled")');
  await js(`(async()=>{const c=${casa}; c.target.time=${hora}; c.syncUI(); c.cam.yaw=Math.PI/2; c.cam.pitch=-0.08; await c.esperarVista?.()})()`);
  await ate(`${casa}.cur.mode[${hora}]===1`);
  await esperar(1800);
  const texto = await js('document.querySelector(".ap-recados").innerText');
  console.log(nome, texto);
  await foto(nome);
  if (!base) assert.match(texto, esperado);
}
try {
  console.log((await pedir('Browser.getVersion')).product);
  await pedir('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await js("location.href='/visita/?imovel=apartamento',1");
  await ate('!!document.querySelector(".ap-fotos:enabled")');
  await ver(1, 0, 'primeiro', /amostra/i);
  await ver(7, 0, 'setimo', /simulação/i);
  await ver(12, 0, 'ultimo', /amostra/i);
  await ver(12, 1, 'tarde', /simulação/i);
  await pedir('Network.enable');
  await pedir('Network.setBlockedURLs', { urls: ['*panoramas/*.jpg'] });
  await ver(1, 0, 'falha', /simulação/i);
  await pedir('Network.setBlockedURLs', { urls: [] });
  await ver(7, 0, 'retorno', /simulação/i);
  await ver(12, 0, 'recarga', /amostra/i);
  await clicar('.ap-fotos');
  await ate('!!document.querySelector(".gl-zoom img:not([hidden])")?.naturalWidth');
  await clicar('.gl-zoom');
  await esperar(500);
  await foto('ampliada');
  if (!base) assert.match(await js('document.querySelector(".gl-topo").innerText'), /amostra/i);
  await clicar('.gl-zoom');
  await js('navigator.clipboard.writeText=async t=>window.copiado=t,1');
  await clicar('.gl-copiar');
  const link = new URL(await js('window.copiado'));
  assert.equal(link.searchParams.get('andar'), '12');
  assert.equal(link.searchParams.get('hora'), 'Dia');
  await clicar('.gl-acoes .principal');
  await foto('contato');
  if (!base) assert.match(await js('document.querySelector("#mensagem").value'), /amostra/i);
  await js('localStorage.clear(),location.href=' + JSON.stringify(link.href) + ',1');
  await esperar(1000);
  await ate('!!document.querySelector(".gl-zoom img:not([hidden])")?.naturalWidth');
  if (!base) assert.match(await js('document.querySelector(".gl-topo").innerText'), /amostra/i);
  await foto('link');
  assert.deepEqual(pag.falhas, []);
} finally { await pag.fechar(); }
