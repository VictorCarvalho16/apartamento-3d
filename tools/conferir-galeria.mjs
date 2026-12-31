// Prova da galeria em duas larguras. O WhatsApp nunca é aberto.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { abrirNavegador } from './navegador.mjs';
const pag = await abrirNavegador(process.cwd(), 'apartamento', 'baixa');
const { js, pedir } = pag;
const pasta = 'evidencias-71';
mkdirSync(pasta, { recursive: true });
const esperar = ms => new Promise(r => setTimeout(r, ms));
async function ate(expr) {
  for (let i = 0; i < 240; i++) {
    if (await js(expr).catch(() => false)) return;
    await esperar(250);
  }
  throw Error(expr + ' — ' + await js('document.body.innerText') + pag.falhas.join());
}
async function foto(nome) {
  await esperar(900);
  const { data } = await pedir('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(pasta + '/' + nome + '.jpg', Buffer.from(data, 'base64'));
}
const tela = (width, height) => pedir('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
const clicar = s => js(`document.querySelector('${s}').click(),1`);
const cam = 'document.querySelector("iframe").contentWindow.casa';
const pose = () => js(`JSON.stringify(${cam}.cam)`);
const pronta = 'document.querySelector(".ap-fotos:enabled") !== null';
const imagem = '!!document.querySelector(".gl-zoom img:not([hidden])")?.naturalWidth';
try {
  console.log(cpus()[0].model, (await pedir('Browser.getVersion')).product, 'Baixa, 1280×800 e 375×812');
  await tela(1280, 800);
  await js("location.href='/visita/?imovel=apartamento&nome=privado',1");
  await ate(pronta);
  await foto('depois');
  await clicar('[data-aba=predio]');
  await clicar('[aria-label="Um andar acima"]');
  await clicar('[data-aba=apartamento]');
  await clicar('[data-acabamento=piso-nogueira]');
  await clicar('[data-comodo=quarto]');
  await esperar(1100);
  await js(`${cam}.target.time=1,${cam}.syncUI(),1`);
  const antes = await pose();
  // Interromper uma captura não pode mover a câmera nem travar a próxima abertura.
  await clicar('.ap-fotos');
  await clicar('.gl-voltar');
  assert.equal(await pose(), antes);
  await clicar('.ap-fotos');
  await ate(imagem);
  await ate('Array.from(document.querySelectorAll(".gl-lista img")).filter(i=>i.naturalWidth).length===6');
  await foto('origem');
  await clicar('.gl-prox');
  await clicar('.gl-ant');
  await clicar('.gl-zoom');
  assert(await js('!!document.querySelector(".galeria.ampliada")'));
  await foto('ampliada');
  await clicar('.gl-zoom');
  await js('navigator.clipboard.writeText=async t=>window.copiado=t,1');
  await clicar('.gl-copiar');
  const url = new URL(await js('window.copiado'));
  console.log(url.search);
  assert.equal(url.searchParams.get('andar'), '7');
  assert(!url.href.includes('privado'));
  assert.equal(url.searchParams.get('vista'), 'quarto');
  await clicar('.gl-voltar');
  assert.equal(await pose(), antes);
  console.log('Câmera restaurada');
  await tela(375,812);
  async function abrir(link) {
    await js(`localStorage.clear(),location.href=${JSON.stringify(link.href)},1`);
    await esperar(800);
    await ate(pronta);
    await esperar(500);
  }
  await abrir(url);
  await ate(imagem);
  await ate('Array.from(document.querySelectorAll(".gl-lista img")).filter(i=>i.naturalWidth).length===6');
  await foto('destino');
  await clicar('.gl-zoom');
  assert(await js('document.querySelector(".gl-zoom").scrollLeft > 0'));
  await foto('ampliada-celular');
  await clicar('.gl-zoom');
  await clicar('.gl-acoes .principal');
  const mensagem = await js('document.querySelector("#mensagem").value');
  assert(mensagem.includes('7º') && mensagem.includes(url.href) && mensagem.includes('Quarto') && mensagem.includes('nogueira'));
  await foto('contato');
  console.log('Prévia conferida');
  for (const busca of ['?imovel=apartamento&vista=quarto', url.search.replace('nogueira','removida'), '?imovel=apartamento']) {
    await abrir(new URL(busca, url));
    assert(await js('!document.querySelector(".galeria").open && !!document.querySelector("[data-comodo=sala][aria-current]")'));
    console.log('Sala padrão', busca);
  }
  assert.deepEqual(pag.falhas, []);
} finally { await pag.fechar(); }
// O canal de depuração pode manter o Node aberto mesmo após o Chrome sair.
console.log('Galeria conferida sem erros.');
process.exit(0);
