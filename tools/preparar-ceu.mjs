// Transforma um HDRI só de céu (ex.: Poly Haven "Pure Sky", CC0) na foto de céu da vista, em assets/texturas/ceu-<horario>.webp.
// Uso: node tools/preparar-ceu.mjs <arquivo.hdr> <dia|tarde> [graus]
//   recorta 180° de largura e de 0° a 75° de altura, com o sol "graus" à direita do centro (padrão 100: logo fora do quadro)
//   a média de cada canal passa a ser a do céu desenhado por fórmula no mesmo horário, para a exposição e os reflexos não mudarem
//   grava sqrt(min(cor, 2) / 2): o motor desfaz com foto * foto * 2
// Usadas hoje: kloofendal_48d_partly_cloudy_puresky -> dia · evening_road_01_puresky -> tarde
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const [arquivo, horario, graus = '100'] = process.argv.slice(2), H = ['dia', 'tarde'].indexOf(horario);
if (!arquivo || H < 0 || !(Math.abs(Number(graus)) <= 180)) { console.error('Uso: node tools/preparar-ceu.mjs <arquivo.hdr> <dia|tarde> [graus]'); process.exit(1); }
const RAIZ = fileURLToPath(new URL('..', import.meta.url)), W = 2048, A = 853, LIMITE = 200 * 1024;

// lê o Radiance .hdr (RGBE com as linhas comprimidas), que é o formato do Poly Haven
function lerHDR(b) {
  let p = 0; const linha = () => { const f = b.indexOf(10, p), s = b.toString('latin1', p, f); p = f + 1; return s; };
  while (linha() !== ''); const m = /^-Y (\d+) \+X (\d+)$/.exec(linha()); if (!m) throw new Error('não é um .hdr na orientação esperada');
  const h = Number(m[1]), w = Number(m[2]), cor = new Float32Array(w * h * 3), l = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    if (b[p] !== 2 || b[p + 1] !== 2 || ((b[p + 2] << 8) | b[p + 3]) !== w) throw new Error(`linha ${y} em um formato não suportado`); p += 4;
    for (let c = 0; c < 4; c++) for (let x = 0; x < w;) { let n = b[p++]; if (n > 128) { n -= 128; l.fill(b[p++], c * w + x, c * w + x + n); } else { l.set(b.subarray(p, p + n), c * w + x); p += n; } x += n; }
    for (let x = 0; x < w; x++) { const e = l[3 * w + x], k = e ? 2 ** (e - 136) : 0; for (let c = 0; c < 3; c++) cor[(y * w + x) * 3 + c] = l[c * w + x] * k; }
  }
  return { w, h, cor };
}

const hdr = lerHDR(readFileSync(resolve(arquivo)));
// coluna do sol: a média das colunas dos pontos mais claros acima do horizonte (o ângulo é circular)
let topo = 0; const luma = (i) => 0.2126 * hdr.cor[i * 3] + 0.7152 * hdr.cor[i * 3 + 1] + 0.0722 * hdr.cor[i * 3 + 2], acima = hdr.w * hdr.h / 2;
for (let i = 0; i < acima; i++) topo = Math.max(topo, luma(i));
let sx = 0, sy = 0; for (let i = 0; i < acima; i++) { const v = luma(i); if (v > topo / 2) { const a = ((i % hdr.w) / hdr.w) * 2 * Math.PI; sx += v * Math.cos(a); sy += v * Math.sin(a); } }
const centro = (Math.atan2(sy, sx) / (2 * Math.PI)) * hdr.w - (Number(graus) / 360) * hdr.w;

// recorte, com interpolação entre os quatro pontos vizinhos
const corte = new Float32Array(W * A * 3), peso = new Float32Array(A);
for (let y = 0; y < A; y++) {
  const ang = (1 - (y + 0.5) / A) * 75, v = ((90 - ang) / 180) * hdr.h - 0.5, y0 = Math.max(0, Math.floor(v)), fy = v - y0, t = Math.min(1, Math.tan(ang * Math.PI / 180) / 0.12);
  peso[y] = t * t * (3 - 2 * t); // perto do horizonte o motor fica com a cor da névoa
  for (let x = 0; x < W; x++) {
    const u = centro + ((x + 0.5) / W - 0.5) * hdr.w / 2 - 0.5, x0 = Math.floor(u), fx = u - x0, col = (k) => ((k % hdr.w) + hdr.w) % hdr.w;
    for (let c = 0; c < 3; c++) { const px = (i, j) => hdr.cor[(j * hdr.w + col(i)) * 3 + c]; corte[(y * W + x) * 3 + c] = (px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx) * (1 - fy) + (px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx) * fy; }
  }
}

const nav = await abrirNavegador(RAIZ, 'modelo');
try {
  // média do ceu() do motor, desenhado no mesmo domínio da foto e com o mesmo peso por altura
  const alvo = await nav.js(`(async()=>{
    const {PANO_FS,sementeDe}=await import('/src/paisagem.js'),{FULL_VS,program}=await import('/src/gl.js'),W=256,A=128;
    const fs=PANO_FS({pano:[2048,1024]},sementeDe('apartamento')),base=fs.slice(0,fs.lastIndexOf('void main(){'));
    const gl=new OffscreenCanvas(W,A).getContext('webgl2');gl.getExtension('EXT_color_buffer_float');
    const p=program(gl,FULL_VS,base+'void main(){D=${H === 0 ? '1.' : '0.'};T=${H === 1 ? '1.' : '0.'};N=0.;oC=vec4(ceu((vUV.x-.5)*3.14159265,tan(vUV.y*radians(75.)),vec2(.002)),1);}');
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,W,A);
    gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer());gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    gl.viewport(0,0,W,A);gl.useProgram(p.id);gl.bindVertexArray(gl.createVertexArray());gl.drawArrays(gl.TRIANGLES,0,3);
    const d=new Float32Array(W*A*4);gl.readPixels(0,0,W,A,gl.RGBA,gl.FLOAT,d);const m=[0,0,0];let s=0;
    for(let y=0;y<A;y++){const k=Math.min(1,Math.tan((y+.5)/A*75*Math.PI/180)/.12),w=k*k*(3-2*k);for(let x=0;x<W;x++){for(let c=0;c<3;c++)m[c]+=w*d[(y*W+x)*4+c];s+=w;}}
    return m.map((v)=>v/s);})()`);

  const ganho = [0, 1, 2].map((c) => {
    let g = 1; for (let n = 0; n < 40; n++) { let s = 0, t = 0; for (let y = 0; y < A; y++) for (let x = 0; x < W; x += 2) { s += peso[y] * Math.min(2, g * corte[(y * W + x) * 3 + c]); t += peso[y]; } g *= alvo[c] / (s / t); }
    return g;
  });

  // 8 bits com ruído de meio nível, sempre o mesmo, para o degradê não formar faixas
  const rgba = Buffer.alloc(W * A * 4, 255); let r = 1;
  const ruido = () => (r = (Math.imul(r, 48271) >>> 0) % 2147483647) / 2147483647;
  for (let i = 0; i < W * A; i++) for (let c = 0; c < 3; c++) rgba[i * 4 + c] = Math.max(0, Math.min(255, Math.round(255 * Math.sqrt(Math.min(2, ganho[c] * corte[i * 3 + c]) / 2) + ruido() - ruido())));

  const saida = await nav.js(`(async()=>{
    const b=await (await fetch('data:application/octet-stream;base64,${rgba.toString('base64')}')).arrayBuffer(),c=new OffscreenCanvas(${W},${A});
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b),${W},${A}),0,0);
    for(let q=.92;;q-=.04){const im=await c.convertToBlob({type:'image/webp',quality:q});if(im.size>${LIMITE}&&q>.4)continue;
      const f=new FileReader();return new Promise((ok)=>{f.onload=()=>ok({dados:f.result.split(',')[1],q});f.readAsDataURL(im);});}
  })()`);
  const dados = Buffer.from(saida.dados, 'base64');
  writeFileSync(join(RAIZ, 'assets/texturas', `ceu-${horario}.webp`), dados);
  console.log(`ceu-${horario}: ${(dados.length / 1024).toFixed(0)} KB, qualidade ${saida.q.toFixed(2)}; média do céu ${alvo.map((v) => v.toFixed(2))}, ganho ${ganho.map((v) => v.toFixed(2))}`);
} finally { await nav.fechar(); }
