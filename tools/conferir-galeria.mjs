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
const seis = 'Array.from(document.querySelectorAll(".gl-lista img")).filter(i=>i.naturalWidth).length===6';
const aberta = () => js('document.querySelector(".galeria").open');
const guardado = () => js('JSON.parse(localStorage.getItem("visita-apartamento"))');
const texto = () => js('document.querySelector("#mensagem").value');
// tecla e clique de verdade: element.click() não move o foco e esconderia a perda dele para o 3D
async function tecla(key, windowsVirtualKeyCode) {
  for (const type of ['keyDown', 'keyUp']) await pedir('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode });
  await esperar(300);
}
async function tocar(s) {
  const [x, y] = await js(`(r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('${s}').getBoundingClientRect())`);
  for (const type of ['mousePressed', 'mouseReleased']) await pedir('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}
const brilhos = () => js(`Array.from(document.querySelectorAll('.gl-lista img')).map(i => {
  const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 }), x = c.getContext('2d');
  x.drawImage(i, 0, 0, 160, 90);
  const d = x.getImageData(0, 0, 160, 90).data; let s = 0;
  for (let k = 0; k < d.length; k += 4) s += .2126 * d[k] + .7152 * d[k + 1] + .0722 * d[k + 2];
  return s / 14400;
})`);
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
  await ate(seis);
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
  await ate(seis);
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

  await tela(1280, 800);
  const visita = new URL('?imovel=apartamento', url);
  // A foto depende só da vista e do horário, não do cômodo em que a galeria foi aberta.
  for (const [hora, nome] of [[0, 'Dia'], [2, 'Noite']]) {
    const medidas = [];
    for (const comodo of ['sala', 'banheiro', 'varanda']) {
      await abrir(visita);
      await clicar(`[data-comodo=${comodo}]`);
      await esperar(600);
      await js(`${cam}.target.time=${hora},${cam}.syncUI(),1`);
      await esperar(2500);
      const inicio = Date.now();
      await clicar('.ap-fotos');
      await ate(seis);
      medidas.push(await brilhos());
      console.log(nome, 'aberta em', comodo, medidas.at(-1).map(v => Math.round(v)).join(' '), `${((Date.now() - inicio) / 1000).toFixed(1)} s`);
    }
    for (let i = 0; i < 6; i++) {
      const v = medidas.map(m => m[i]);
      assert(Math.max(...v) / Math.min(...v) < 1.05, `${nome}, foto ${i + 1}: o brilho muda com o cômodo de origem (${v.map(Math.round)})`);
    }
  }

  // Com a placa de vídeo ocupada, a leitura do brilho chega atrasada e a exposição parece parada antes de mudar.
  await abrir(visita);
  const medirAtraso = async () => { await clicar('.ap-fotos'); await ate(seis); const b = await brilhos(); await clicar('.gl-voltar'); return b; };
  const normal = await medirAtraso();
  await js(`(()=>{const gl=${cam}.R.gl,o=gl.clientWaitSync.bind(gl),v=new WeakMap();gl.clientWaitSync=(s,f,t)=>{if(!v.has(s))v.set(s,performance.now());return performance.now()-v.get(s)<800?gl.TIMEOUT_EXPIRED:o(s,f,t)}})(),1`);
  const atrasado = await medirAtraso();
  console.log('Leitura atrasada', atrasado.map(v => Math.round(v)).join(' '));
  for (let i = 0; i < 6; i++) assert(Math.abs(atrasado[i] / normal[i] - 1) < .05, `foto ${i + 1}: leitura atrasada mudou o brilho (${normal[i]} e ${atrasado[i]})`);

  // Teclado, durante a geração e depois dela.
  await abrir(visita);
  const inicial = await pose();
  await tocar('.ap-fotos');
  await ate('document.querySelectorAll(".gl-lista img[src]").length > 0');
  await tecla('Escape', 27);
  assert(!await aberta(), 'Esc durante a geração não fechou a galeria');
  await esperar(1500);
  assert.equal(await pose(), inicial, 'Esc durante a geração moveu a câmera');
  await tocar('.ap-fotos');
  await ate(seis);
  await esperar(500);
  const titulo = () => js('document.querySelector(".galeria h2").textContent');
  const primeira = await titulo();
  await tecla('ArrowRight', 39);
  assert.notEqual(await titulo(), primeira, 'a seta não trocou a foto');
  await tecla('ArrowLeft', 37);
  assert.equal(await titulo(), primeira);
  await tecla('Escape', 27);
  assert(!await aberta(), 'Esc não fechou a galeria');
  assert.equal(await pose(), inicial);
  console.log('Teclado conferido');

  // Um intervalo longo sem quadros, como ao trocar de aplicativo, não derruba as fotos.
  await clicar('.ap-fotos');
  await ate('document.querySelectorAll(".gl-lista button").length === 6');
  await js('(()=>{const r=requestAnimationFrame;let vez=0;window.requestAnimationFrame=f=>vez++?r(f):setTimeout(()=>r(f),22000)})(),1');
  await ate(seis);
  console.log('Segundo plano conferido');

  // O link não apaga o que estava guardado e não volta ao recarregar.
  await js('localStorage.setItem("visita-apartamento",JSON.stringify({andar:3,interesses:[],rotina:[],comodos:[],acabamentos:{paredes:"salvia"}})),1');
  const seguir = async destino => { await js(`location.href=${JSON.stringify(destino)},1`); await esperar(800); };
  const marcadas = () => js('Array.from(document.querySelectorAll("[data-acabamento][aria-pressed=true]")).map(b=>b.dataset.acabamento).join()');
  await seguir(url.href);
  await ate(seis);
  assert.equal(await marcadas(), 'piso-nogueira,paredes-areia');
  let g = await guardado();
  assert.deepEqual([g.andar, g.acabamentos], [3, { paredes: 'salvia' }], 'o link mudou o que estava guardado');
  assert.equal(await js('location.search'), '?imovel=apartamento');
  await clicar('.gl-voltar');
  await clicar('[data-acabamento=paredes-branco]');
  await clicar('[data-aba=predio]');
  await js('location.reload(),1');
  await esperar(1000);
  await ate('!!document.querySelector("[data-aba=predio][aria-current]")');
  assert(!await js('!!document.querySelector(".galeria[open]")'));
  g = await guardado();
  assert.deepEqual([g.andar, g.acabamentos], [3, { paredes: 'branco' }]);

  // Trocar de aba antes de o 3D abrir não perde a vista do link.
  await js('localStorage.clear(),1');
  await seguir('about:blank');
  await seguir(url.href);
  await ate('!!document.querySelector("[data-aba=predio]")?.onclick && !!document.querySelector("iframe")');
  assert(!await js('!!document.querySelector("iframe").contentWindow.casa?.ready'), 'o 3D abriu antes do teste de troca de aba');
  await clicar('[data-aba=predio]');
  await esperar(6000);
  await clicar('[data-aba=apartamento]');
  await ate(imagem);
  assert.equal(await js(`${cam}.dados.momentos[${cam}.target.time].nome`), 'Entardecer');
  console.log('Link conferido');

  // A mensagem editada recebe a vista sem perder a edição, e uma vista nova troca a anterior.
  await ate(seis);
  const editar = () => js('(()=>{const e=document.querySelector("#mensagem");e.value+=" Minha frase.";e.dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("#contato").close()})(),1');
  await clicar('.gl-voltar');
  await clicar('header [data-contato]');
  await editar();
  await clicar('.ap-fotos');
  await ate(seis);
  await clicar('.gl-acoes .principal');
  let m = await texto();
  assert(m.includes('Minha frase.') && m.includes('vista=quarto'), 'a vista não entrou na mensagem editada');
  await js('document.querySelector("#contato").close(),1');
  await clicar('.gl-prox');
  await clicar('.gl-acoes .principal');
  m = await texto();
  assert(m.includes('Minha frase.') && m.includes('vista=cozinha') && !m.includes('vista=quarto'), 'a vista anterior ficou na mensagem');
  assert((await js('decodeURIComponent(document.querySelector("#enviar").href)')).includes('vista=cozinha'));
  console.log('Mensagem editada conferida');
  assert.deepEqual(pag.falhas, []);
} finally { await pag.fechar(); }
// O canal de depuração pode manter o Node aberto mesmo após o Chrome sair.
console.log('Galeria conferida sem erros.');
process.exit(0);
