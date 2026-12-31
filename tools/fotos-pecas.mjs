// Fotografa as peças da biblioteca para o catálogo da documentação (docs/pecas/<tipo>.webp).
// Uso: node tools/fotos-pecas.mjs [tipo ...]   (sem tipos, faz todas, em uns 5 minutos)
// Cada peça ganha uma salinha com janela atrás da câmera, e a luz é calculada de verdade. Tudo acontece em uma pasta temporária.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, fotografar } from './navegador.mjs';
import { CATALOGO } from '../src/catalogo.js';
import { montarCasa } from '../src/planta.js';
import './modelos.mjs';
import { caixas } from '../src/scene.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), LOTE = 10, QUALIDADE = 0.12, TAN = Math.tan(1.15 / 2), PROPORCAO = 4 / 3, OCUPA = 0.8, W = 640, H = 480;
const tipos = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CATALOGO); for (const t of tipos) if (!CATALOGO[t]) { console.error(`Não existe a peça "${t}"`); process.exit(1); }
// peças que só fazem sentido com outra, e as que ficam melhor de outro ângulo (volta e altura da câmera, em graus)
const JUNTO = { manta: { tipo: 'sofa', ajustes: { chaise: false }, y: 0, em: [-0.5, 0.96], tudo: true }, almofada: { tipo: 'sofa', ajustes: { chaise: false }, y: 0, em: [0.6, 0.68, 0.55], giro: 190 }, jiboia: { tipo: 'prateleira', ajustes: { largura: 0.6 }, y: 1.6, em: [0, 0.12] } };
const PAREDE = { 'box-banheiro': { mat: 'subway', cor: 'petroleo' } };
const ANGULO = { tapete: [25, 35], celular: [25, 50], teclado: [25, 45], livro: [30, 40], caneta: [40, 45], chinelos: [30, 40], 'bancada-cozinha': [22, 12], cortina: [20, 5], 'guarda-corpo': [30, 12] };

function sala(tipo, n, x0) { // a caixa da peça é medida sozinha; dela saem a câmera e o tamanho da sala
  const d = CATALOGO[tipo], id = `peca-${n}`, montar = (x, z, y) => {
    const base = JUNTO[tipo]; if (base) return [{ id: `base-${n}`, tipo: base.tipo, em: [x, base.y, z], ajustes: base.ajustes }, { id, tipo, base: `base-${n}`, em: base.em, giro: base.giro ?? 0 }];
    return [...(d.apoio === 'mesa' ? [{ id: `base-${n}`, tipo: 'caixa', em: [x, 0, z], ajustes: { largura: 0.6, altura: 0.7, profundidade: 0.6, cor: 'white' } }] : []), { id, tipo, em: y === undefined ? [x, z] : [x, y, z] }];
  };
  const comodo = (itens, x, larg, fundo) => ({ id: `s${n}`, nome: tipo, x: [x, x + larg], z: [0, fundo], altura: 2.7, piso: { mat: 'floor', cor: 'lightOak', pontos: 40 }, teto: { pontos: 20 }, paredes: ['norte', 'sul', 'leste', 'oeste'].map((lado) => ({ lado, cor: 'white', ...PAREDE[tipo], pontos: 30 })), itens });
  const y = d.apoio === 'mesa' ? 0.7 : undefined, medida = (z) => { const b = caixas(montarCasa({ versao: 1, id: 'm', nome: '', comodos: [comodo(montar(10, z, y), 0, 20, 20)] })), c = b.get(id); return JUNTO[tipo]?.tudo ? c.map((v, i) => v.map((q, k) => (i ? Math.max(q, b.get(`base-${n}`)[1][k]) : Math.min(q, b.get(`base-${n}`)[0][k])))) : c; };
  let z = 5; const [lo5] = medida(z), solta = lo5[2] < z - 0.08; z = JUNTO[tipo] ? 0 : d.apoio === 'mesa' ? 0.45 : d.apoio === 'teto' ? 1.2 : solta ? z - lo5[2] + 0.3 : 0; const [lo, hi] = medida(z).map((v) => [v[0] - 10, v[1], v[2]]);
  const [volta, alto] = (ANGULO[tipo] ?? (d.apoio === 'teto' ? [28, -22] : d.apoio === 'mesa' ? [32, 24] : hi[1] > 1.7 ? [30, 6] : [32, 17])).map((g) => g * Math.PI / 180), centro = lo.map((v, i) => (v + hi[i]) / 2), quinas = Array.from({ length: 8 }, (_, i) => [0, 1, 2].map((k) => (i >> k & 1 ? hi : lo)[k]));
  const fora = [Math.sin(volta) * Math.cos(alto), Math.sin(alto), Math.cos(volta) * Math.cos(alto)];
  let dist = 0.75 * Math.hypot(...lo.map((v, i) => hi[i] - v)), vista; for (; ; dist *= 1.08) { // afasta a câmera até a peça caber com zoom de 2 vezes; mira no meio do que aparece
    const de = centro.map((v, k) => v + fora[k] * dist); de[1] = Math.min(2.5, Math.max(0.25, de[1])); const v = centro.map((q, k) => q - de[k]); let yaw = Math.atan2(v[0], -v[2]), pitch = Math.atan2(v[1], Math.hypot(v[0], v[2])), lim;
    for (let i = 0; i < 4; i++) {
      const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], r = [Math.cos(yaw), 0, Math.sin(yaw)], u = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const pr = quinas.map((q) => { const e = q.map((s, k) => s - de[k]), p = dot(e, f); return p < 0.05 ? [9, 9] : [dot(e, r) / p, dot(e, u) / p]; }), xs = pr.map((p) => p[0]), ys = pr.map((p) => p[1]);
      lim = Math.max((Math.max(...xs) - Math.min(...xs)) / 2 / PROPORCAO, (Math.max(...ys) - Math.min(...ys)) / 2); if (i < 3) { yaw += Math.atan((Math.max(...xs) + Math.min(...xs)) / 2); pitch += Math.atan((Math.max(...ys) + Math.min(...ys)) / 2); }
    }
    vista = { de, yaw, pitch, zoom: Math.min(3, Math.max(1, TAN * OCUPA / lim)) }; if (lim <= TAN * OCUPA / 2 || dist > 7) break;
  }
  const larg = Math.max(2.6, 2 * Math.max(Math.max(-lo[0], hi[0]) + 0.7, vista.de[0] + 0.3)), fundo = Math.max(2.6, vista.de[2] + 0.4), meio = x0 + larg / 2; vista.de[0] += meio;
  return { tipo, vista, fim: x0 + larg, comodo: comodo(montar(meio, z, y), x0, larg, fundo), janela: { id: `j${n}`, tipo: 'janela', comodo: `s${n}`, lado: 'sul', de: x0 + 0.25, ate: x0 + larg - 0.25, altura: 2, peitoril: 0.5 } };
}

const pasta = mkdtempSync(join(tmpdir(), 'pecas-')), destino = join(RAIZ, 'docs/pecas'); mkdirSync(destino, { recursive: true }); let codigo = 0;
try {
  for (const n of ['src', 'server.mjs', 'assets/texturas', 'assets/modelos', 'index.html', 'package.json', 'tools/bake.mjs', 'tools/luz.mjs', 'tools/modelos.mjs']) cpSync(join(RAIZ, n), join(pasta, n), { recursive: true }); mkdirSync(join(pasta, 'plantas')); mkdirSync(join(pasta, 'tools/luz'), { recursive: true });
  for (let i = 0; i < tipos.length; i += LOTE) {
    const lote = tipos.slice(i, i + LOTE), id = `lote-${i}`; let x = 0; const salas = lote.map((t, n) => { const s = sala(t, n, x); x = s.fim + 0.15; return s; });
    writeFileSync(join(pasta, `plantas/${id}.json`), JSON.stringify({ versao: 1, id, nome: 'Peças', sol: [0.2, 0.7, -0.7], comodos: salas.map((s) => s.comodo), aberturas: salas.map((s) => s.janela) }));
    await new Promise((ok, erro) => { let t = ''; const p = spawn(process.execPath, [join(pasta, 'tools/bake.mjs'), id, String(QUALIDADE)], { stdio: ['ignore', 'ignore', 'pipe'] }); p.stderr.on('data', (d) => { t += d; }); p.once('exit', (c) => (c ? erro(new Error(`o cálculo da luz falhou: ${t.slice(0, 600)}`)) : ok())); });
    const { js, falhas, fechar } = await abrirNavegador(pasta, id, 'alta');
    try {
      const casa = montarCasa(JSON.parse(readFileSync(join(pasta, `plantas/${id}.json`))));
      for (const [n, s] of salas.entries()) {
        const luzes = Object.fromEntries(casa.circuitos.map((k) => [k.id, k.comodos.includes(n) ? 1 : 0])); await js(`casa.setZoom(${s.vista.zoom}),1`); await fotografar(js, s.vista, luzes);
        const url = await js(`(()=>{casa.R.render(casa.st,casa.cam);const c=document.querySelector('#c'),h=c.height,w=h*${PROPORCAO},k=document.createElement('canvas');k.width=${W};k.height=${H};const x=k.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,(c.width-w)/2,0,w,h,0,0,${W},${H});return k.toDataURL('image/webp',.88)})()`);
        writeFileSync(join(destino, `${s.tipo}.webp`), Buffer.from(url.split(',')[1], 'base64'));
      }
      if (falhas.length) throw new Error(falhas.join('\n'));
    } finally { await fechar(); }
    console.log(`${Math.min(i + LOTE, tipos.length)} de ${tipos.length}: ${lote.join(', ')}`);
  }
} catch (e) { console.error(`Não consegui fotografar: ${e.message}`); codigo = 1; } finally { rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
process.exit(codigo);
