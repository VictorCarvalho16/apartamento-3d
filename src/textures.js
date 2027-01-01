// Texturas procedurais: geradas na GPU ao carregar (e em Canvas 2D para quadros e tela do monitor). Madeira, tecidos, toalha, couro, tapete, mármore e cimento vêm de fotos.
// Cor guardada como fator relativo: 0.5 linear = 1x a tinta do objeto.
import { LAYER, NUM_LAYERS } from './materials.js';
import { program, FULL_VS } from './gl.js';

// Fotos do céu da vista (HDRIs "Pure Sky" do Poly Haven, CC0), preparadas por tools/preparar-ceu.mjs. Sem elas, vale o céu por fórmula.
export const ceus = {};
// Imagens de materiais reais (Poly Haven e ambientCG, CC0; origem de cada uma em docs/texturas.md), já preparadas em assets/texturas/. cor: relativa à média, para o móvel continuar escolhendo a tinta;
// rel: relevo em x e y, aspereza relativa em z. Sem elas, vale a versão gerada por fórmula.
// Abaixo de 1024 vêm as versões menores, <nome>-<cor|rel>-<lado>.webp (tools/reduzir-texturas.mjs): menos download para o mesmo desenho na tela.
const FOTOS = { [LAYER.GRAIN]: 'madeira', [LAYER.UPHOL]: 'estofado', [LAYER.RUG]: 'juta', [LAYER.PERCAL]: 'percal', [LAYER.LINHO]: 'linho', [LAYER.FELPA]: 'felpa', [LAYER.COURO]: 'couro', [LAYER.STONE]: 'marmore', [LAYER.CONCRETE]: 'cimento', [LAYER.KNIT]: 'trico' };
const EXTRAS = { [LAYER.BORRACHA]: 'borracha-piso', [LAYER.GARAGEM]: 'concreto-garagem' }, pedidosExtras = new Map();
const fotos = new Map(), pedidos = new Map(); let pedidoCeu = null; // fotos: camada -> [cor, rel] do maior lado que chegou; pedidos: lado -> promessa
const baixar = async (n, pasta = 'texturas') => { const r = await fetch(`assets/${pasta}/${n}.webp`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
const baixarPar = async (camada, n, lado) => {
  try {
    const par = await Promise.all(['cor', 'rel'].map((p) => baixar(`${n}-${p}${lado < 1024 ? `-${lado}` : ''}`)));
    if (!(fotos.get(camada)?.[0].width > lado)) fotos.set(camada, par); // um pedido menor que termina depois não desfaz um maior
  } catch (e) { console.warn(`Sem a textura ${n} de ${lado}: ${e.message}`); }
};
// lado: o das texturas do nível (quality.js). Um conjunto maior já pedido serve, porque o motor reduz; subir de nível baixa o que falta
export const carregarFotos = (lado) => {
  pedidoCeu ??= Promise.all([(async () => { try { ceus.copas = await baixar(lado < 1024 ? 'copas-512' : 'copas'); } catch (e) { console.warn(`Sem as copas: ${e.message}`); } })(), ...['dia', 'tarde'].map(async (h) => { try { ceus[h] = await baixar(`ceu-${h}`); } catch (e) { console.warn(`Sem o céu ${h}: ${e.message}`); } })]);
  let serve = [...pedidos.keys()].find((l) => l >= lado);
  if (!serve) pedidos.set(serve = lado, Promise.all(Object.entries(FOTOS).map(([camada, n]) => baixarPar(Number(camada), n, lado))));
  return Promise.all([pedidos.get(serve), pedidoCeu]);
};
// fotos que só alguns imóveis usam; camadas: extrasDe(planta)
export const carregarExtras = (camadas, lado) => Promise.all(camadas.map((l) => { const id = `${l}-${lado}`; if (!pedidosExtras.has(id)) pedidosExtras.set(id, baixarPar(l, EXTRAS[l], lado)); return pedidosExtras.get(id); }));
// Texturas dos modelos importados que a planta usa (ver modelos.js), cada uma no tamanho do nível. Se uma falhar, a peça fica lisa, na cor média dela
const modelos = new Map();
export const carregarTexturasDosModelos = (camadas, lado) => Promise.all(camadas.map(async ({ chave }) => {
  const id = `${chave}-${lado}`; if (modelos.has(id)) return; const fim = lado < 1024 ? `-${lado}` : '';
  try { modelos.set(id, await Promise.all(['cor', 'rel'].map((p) => baixar(`${chave}-${p}${fim}`, 'modelos')))); } catch (e) { console.warn(`Sem a textura do modelo ${chave}: ${e.message}`); }
}));
export function makeModelos(gl, camadas, lado, aniso = 4) { // null na planta sem modelos: nada é criado e o sombreado nem tem esse trecho
  if (!camadas.length) return null; const T = gl.TEXTURE_2D_ARRAY, an = gl.getExtension('EXT_texture_filter_anisotropic'), liso = [[188, 188, 188, 255], [128, 128, 150, 255]];
  const [cor, rel] = [0, 1].map((i) => {
    const t = gl.createTexture(); gl.bindTexture(T, t); gl.texStorage3D(T, Math.log2(lado) + 1, i ? gl.RGBA8 : gl.SRGB8_ALPHA8, lado, lado, camadas.length);
    for (const [k, { chave }] of camadas.entries()) { const im = modelos.get(`${chave}-${lado}`)?.[i]; gl.texSubImage3D(T, 0, 0, 0, k, lado, lado, 1, gl.RGBA, gl.UNSIGNED_BYTE, im ?? Uint8Array.from({ length: lado * lado * 4 }, (_, j) => liso[i][j % 4])); }
    gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, aniso); return t;
  });
  return { cor, rel };
}
export const comFoto = (m) => (m.foto && fotos.has(m.layer) ? { ...m, ...m.foto } : m);
// A foto da madeira é um laminado: dez faixas de uns 20 cm com o mesmo desenho, lado a lado, e os nós na mesma posição. Aqui cada faixa
// desliza, espelha e estica por conta própria. A emenda fica entre dois nós, onde o veio é reto, e a textura continua sem fim nos dois sentidos.
const FAIXAS = [0.039, 0.134, 0.244, 0.339, 0.435, 0.549, 0.652, 0.757, 0.874, 0.962];
const FOTO_FS = `#version 300 es
precision highp float;in vec2 vUV;layout(location=0) out vec4 oC;layout(location=1) out vec4 oN;uniform sampler2D uC,uR;uniform float uLod;uniform int uFaixas;
const float FX[${FAIXAS.length}]=float[](${FAIXAS});
float h(float n){return fract(sin(n*127.1+4.7)*43758.5453);}
void faixa(int i,out vec4 c,out vec3 r){float n=float(i),s=mod(n,2.)<.5?1.:-1.,p=6.2831853*(vUV.x+h(n+20.));
 vec2 u=vec2(s*(vUV.x+.05*sin(p))+fract(n*.381966+.13*h(n)),vUV.y);c=textureLod(uC,u,uLod);r=textureLod(uR,u,uLod).xyz;r.x=.5+(r.x-.5)*s*(1.+.314*cos(p));}
void main(){if(uFaixas==0){oC=vec4(textureLod(uC,vUV,uLod).rgb,textureLod(uR,vUV,uLod).z);oN=vec4(textureLod(uR,vUV,uLod).xy,.5,1);return;} // tecido: a foto já repete sem emenda
 float y=vUV.y+.004*sin(vUV.x*18.849556)+.0025*sin(vUV.x*43.982297+2.);int a=${FAIXAS.length - 1};for(int i=0;i<${FAIXAS.length};i++)if(y>=FX[i])a=i;
 int n=(a+1)%${FAIXAS.length};float e=FX[n]-y;if(e<0.)e+=1.;vec4 c,d;vec3 r,q;faixa(a,c,r);faixa(n,d,q);float k=smoothstep(.016,0.,e);c=mix(c,d,k);r=mix(r,q,k);
 oC=vec4(c.rgb,r.z);oN=vec4(r.xy,.5,1);}`;

const FS = `#version 300 es
precision highp float; precision highp int;
in vec2 vUV; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; uniform int uL; uniform float uSize;
#define PI 3.14159265
uint h1(uint n){n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;return n;}
float hs(vec2 p){return float(h1(uint(int(p.x)+7919)*73856093u^uint(int(p.y)+104729)*19349663u))/4294967295.;}
vec2 g2(vec2 p){float a=hs(p)*2.*PI;return vec2(cos(a),sin(a));}
float pn(vec2 p,vec2 r){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=mod(i,r),b=mod(i+1.,r);
 return 1.5*mix(mix(dot(g2(a),f),dot(g2(vec2(b.x,a.y)),f-vec2(1,0)),u.x),mix(dot(g2(vec2(a.x,b.y)),f-vec2(0,1)),dot(g2(b),f-1.),u.x),u.y);}
float fb(vec2 u,vec2 r,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*pn(u*r+float(i)*0.,r);r*=2.;a*=.5;}return s;}
vec2 cell(vec2 u,float n){vec2 p=u*n,i=floor(p),f=p-i;float d=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=mod(i+o,n);vec2 q=o+.15+.7*vec2(hs(c),hs(c+71.))-f;float l=dot(q,q);if(l<d){d=l;id=hs(c+31.);}}return vec2(sqrt(d),id);}
// devolve cor relativa; h = altura em metros*escala ; r = multiplicador de rugosidade
vec3 mat(vec2 u,out float h,out float r){
 h=0.;r=1.;vec3 c=vec3(1);
 if(uL==${LAYER.PLAIN}){h=.25*fb(u,vec2(48),4);r=1.+.12*fb(u,vec2(6),4);c*=1.+.02*fb(u,vec2(8),4);}
 // Grava os sulcos no mapa de normais uma vez, junto com a rugosidade.
 else if(uL==${LAYER.ESCOVADO}){
  float riscos=fb(u,vec2(5.,128.),3), manchas=fb(u,vec2(9.,12.),3);
  h=.62*riscos+.08*manchas;r=1.+.24*riscos+.15*manchas;c*=1.+.055*riscos;
 }
 else if(uL==${LAYER.PLASTER}||uL==${LAYER.COURO})h=.9*smoothstep(-.35,.5,fb(u,vec2(70),3)); // rolo de pintura: só grão fino, porque variação larga parece sujeira
 else if(uL==${LAYER.GRAIN}){
  float w=fb(u,vec2(1,4),2),w2=fb(u,vec2(3,14),3);
  float ring=.5+.5*sin(2.*PI*(u.y*11.+1.3*w+.14*w2));ring=pow(ring,1.6);
  float fi=pn(u*vec2(7,190),vec2(7,190)),f2=pn(u*vec2(16,420),vec2(16,420));
  float po=smoothstep(.32,.62,pn(u*vec2(38,330)+.5,vec2(38,330)))*(.35+.65*ring);
  float v=.9+.2*ring+.13*fi+.08*f2+.16*w-.34*po;
  c=pow(vec3(max(v,.05)),vec3(.85,1.05,1.3));h=.22*f2+.25*fi-.9*po;r=1.05-.14*ring+.25*po;}
 else if(uL==${LAYER.COTTON}||uL==${LAYER.PERCAL}||uL==${LAYER.LINHO}){float n=128.;vec2 p=u*n;p+=.25*vec2(pn(u*vec2(20,90),vec2(20,90)),pn(u*vec2(90,20),vec2(90,20)));
  float ch=mod(floor(p.x)+floor(p.y),2.);vec2 f=fract(p)-.5;float a=cos(f.x*PI)*(.6+.4*cos(f.y*PI)),b=cos(f.y*PI)*(.6+.4*cos(f.x*PI));float t=mix(a,b,ch);
  float sl=pn(u*vec2(6,128),vec2(6,128))*.5+pn(u*vec2(128,6),vec2(128,6))*.5;
  h=.7*t+.35*sl+.6*fb(u,vec2(5),3);c*=.86+.2*t+.09*sl;}
 else if(uL==${LAYER.KNIT}){float n=20.;vec2 p=u*vec2(n,n*1.5);float cx=fract(p.x)-.5;float s=sign(cx);float y=fract(p.y+abs(cx)*1.5);
  float strand=pow(max(0.,sin(y*PI)),.7)*pow(max(0.,sin(abs(cx)*2.*PI)),.6);float fz=fb(u,vec2(120),2);
  h=5.*strand+.5*fz;c*=.42+.68*strand+.16*fz;}
 else if(uL==${LAYER.RUG}||uL==${LAYER.FELPA}||uL==${LAYER.TERRA}){vec2 a=cell(u+.006*vec2(pn(u*24.,vec2(24)),pn(u*24.+.5,vec2(24))),46.);float t=1.-smoothstep(0.,.75,a.x);float fz=fb(u,vec2(150),2);
  h=3.4*t+.7*fz;c*=(.5+.55*t+.2*fz)*(.85+.3*a.y);c*=mix(vec3(1.02,1,.97),vec3(.95,.97,1.02),a.y);}
 else if(uL==${LAYER.UPHOL}){float n=84.;vec2 p=u*n+.35*vec2(pn(u*vec2(12,60),vec2(12,60)),pn(u*vec2(60,12),vec2(60,12)));vec2 i=mod(floor(p),n),f=fract(p)-.5;float ch=mod(i.x+i.y,2.);
  float t=mix(cos(f.x*PI)*(.55+.45*cos(f.y*PI)),cos(f.y*PI)*(.55+.45*cos(f.x*PI)),ch);float id=mix(hs(vec2(i.x,floor(i.y/3.))),hs(vec2(floor(i.x/3.)+300.,i.y)),ch);
  h=1.6*t+.4*fb(u,vec2(140),2);c*=(.62+.42*t)*(.78+.44*id);}
 else if(uL==${LAYER.LEAF}){
  float x=abs(u.x-.5)*2., n=fb(u,vec2(5.,11.),4);
  float mid=1.-smoothstep(.0,.036*(1.-.68*u.y),x);
  float linha=u.y*8.6-1.18*x-.54*x*x+.15*n+.18*step(.5,u.x);
  float veia=(1.-smoothstep(.0,.064,abs(fract(linha+.5)-.5)))*(1.-x*x);
  float rede=fb(u,vec2(41.,73.),3);
  h=-5.*mid-1.6*veia+1.5*n+.42*rede;
  c=vec3(.91,.97,.83)+vec3(.78,.54,.29)*(mid+.42*veia);
  c*=(1.+.46*n+.18*rede)*(1.-.18*x*x);r=1.+.27*n+.14*rede-.11*mid;}
 else if(uL==${LAYER.STONE}){ // mármore: veios diagonais que afinam e somem
  float w1=fb(u,vec2(2),5),w2=fb(u+.43,vec2(4),5),cl=fb(u+.2,vec2(3),4);
  float a=abs(sin(PI*(u.x+2.*u.y+1.15*w1+.3*w2))),b2=abs(sin(PI*(3.*u.x+2.*u.y+1.5*w2+.7*w1)));
  float v=(smoothstep(.09,0.,a)*.5+smoothstep(.02,0.,a)*.5)*smoothstep(-.25,.35,cl)+smoothstep(.035,0.,b2)*.35*smoothstep(0.,.4,w2);
  c=mix(vec3(1.02+.06*cl),vec3(.56,.55,.545),clamp(v,0.,1.)*.6);r=1.+.2*v;}
 else if(uL==${LAYER.CONCRETE}){float a=fb(u,vec2(3),5),b=fb(u,vec2(14),4),d=fb(u,vec2(90),2);float po=smoothstep(.62,.75,pn(u*64.,vec2(64)));h=.5*d+.6*b-.8*po;c*=1.+.2*a+.1*b+.03*d-.06*po;c*=mix(vec3(1.02,1,.97),vec3(.98,1,1.02),.5+.5*a);r=1.-.12*a+.1*po;}
 return c;}
void main(){float h,r,hx,hy,q;vec3 c=mat(vUV,h,r);float e=1./uSize;mat(vUV+vec2(e,0),hx,q);mat(vUV+vec2(0,e),hy,q);
 oC=vec4(clamp(c*.5,0.,1.),clamp(r*.5,0.,1.));
 vec2 g=vec2(hx-h,hy-h);oN=vec4(clamp(-g*1.1*.5+.5,0.,1.),clamp(h*.15+.5,0.,1.),1);}`;

function art(ctx, S, which) {
  let s = which * 977 + 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.fillStyle = '#e9e2d3'; ctx.fillRect(0, 0, S, S);
  // o quadro é 0.48 x 0.66 m; o canvas é quadrado, então a altura é comprimida
  const ky = 0.48 / 0.664, circle = (x, y, r, f) => { ctx.fillStyle = f; ctx.beginPath(); ctx.ellipse(x * S, y * S, r * S, r * S * ky, 0, 0, 7); ctx.fill(); };
  ctx.save(); ctx.beginPath(); ctx.rect(S * 0.13, S * 0.11, S * 0.74, S * 0.78); ctx.clip(); ctx.fillStyle = which ? '#dccfb8' : '#e2d6c1'; ctx.fillRect(0, 0, S, S);
  if (!which) {
    circle(0.62, 0.34, 0.15, '#c2603a');
    [['#a9b0a0', 0.56, 0.05], ['#7e8c7a', 0.64, 0.045], ['#55685a', 0.72, 0.04], ['#2f4038', 0.81, 0.03]].forEach(([c, y, a], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, S); for (let x = 0; x <= 1.001; x += 0.01) ctx.lineTo(x * S, S * (y - a * Math.sin(x * (5 + i * 1.7) + i * 2.1) - a * 0.4 * Math.sin(x * 14 + i))); ctx.lineTo(S, S); ctx.fill(); });
  } else {
    ctx.fillStyle = '#8b9a86'; ctx.beginPath(); ctx.ellipse(S * 0.36, S * 0.62, S * 0.24, S * 0.27, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#c98a3c'; ctx.beginPath(); ctx.ellipse(S * 0.64, S * 0.42, S * 0.2, S * 0.17, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(59,72,64,.92)'; ctx.beginPath(); ctx.ellipse(S * 0.57, S * 0.7, S * 0.12, S * 0.1, 0.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2b2a27'; ctx.lineWidth = S * 0.005; ctx.beginPath(); ctx.moveTo(S * 0.27, S * 0.88); ctx.bezierCurveTo(S * 0.3, S * 0.5, S * 0.6, S * 0.6, S * 0.56, S * 0.17); ctx.stroke();
    for (let i = 0; i < 7; i++) { const t = 0.2 + i * 0.1, x = 0.29 + 0.28 * t, y = 0.82 - 0.6 * t; ctx.beginPath(); ctx.ellipse(S * (x + (i % 2 ? 0.05 : -0.05)), S * y, S * 0.05, S * 0.014, i % 2 ? -0.5 : 0.5, 0, 7); ctx.stroke(); }
  }
  ctx.restore();
  for (let i = 0; i < 26000; i++) { ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(60,45,25,.05)'; ctx.fillRect(rnd() * S, rnd() * S, 2, 2); }
}
function abstract(ctx, S, which) { // quadros da sala: arcos e linhas
  let s = which * 733 + 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, k = 0.66 / 0.9;
  ctx.fillStyle = '#ece5d8'; ctx.fillRect(0, 0, S, S); ctx.save(); ctx.scale(S, S * k); ctx.translate(0, 0); const H = 1 / k;
  const arc = (x, y, r, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.lineTo(x + r, H * 0.86); ctx.moveTo(x - r, y); ctx.lineTo(x - r, H * 0.86); ctx.stroke(); };
  if (!which) { [['#b9552f', 0.31], ['#d9a15a', 0.225], ['#5d7061', 0.14], ['#26332d', 0.055]].forEach(([c, r]) => arc(0.5, H * 0.5, r, 0.062, c)); ctx.fillStyle = '#d9a15a'; ctx.beginPath(); ctx.arc(0.76, H * 0.16, 0.055, 0, 7); ctx.fill(); }
  else {
    ctx.fillStyle = '#5d7061'; ctx.beginPath(); ctx.ellipse(0.4, H * 0.36, 0.23, 0.19, -0.3, 0, 7); ctx.fill(); ctx.fillStyle = '#c8683d'; ctx.beginPath(); ctx.ellipse(0.62, H * 0.58, 0.2, 0.24, 0.4, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(233,190,120,.9)'; ctx.beginPath(); ctx.ellipse(0.36, H * 0.7, 0.16, 0.12, 0.1, 0, 7); ctx.fill();
    ctx.strokeStyle = '#25231f'; ctx.lineWidth = 0.006; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(0.2 + i * 0.03, H * 0.88); ctx.bezierCurveTo(0.2 + i * 0.05, H * 0.6, 0.85 - i * 0.06, H * 0.55, 0.7 + i * 0.012, H * 0.12); ctx.stroke(); }
  }
  ctx.restore(); for (let i = 0; i < 26000; i++) { ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(60,45,25,.05)'; ctx.fillRect(rnd() * S, rnd() * S, 2, 2); }
}
function screen(ctx, S) { // editor de código, 0.604 x 0.349
  const k = 0.604 / 0.349; ctx.save(); ctx.scale(S / 1000, S / 1000 * k); const H = 1000 / k;
  ctx.fillStyle = '#14181d'; ctx.fillRect(0, 0, 1000, H); ctx.fillStyle = '#1d232a'; ctx.fillRect(0, 0, 1000, 22); ctx.fillStyle = '#181d23'; ctx.fillRect(0, 22, 170, H);
  ctx.fillStyle = '#2b6a57'; ctx.fillRect(0, H - 14, 1000, 14); ctx.font = '10px Menlo, monospace'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9d1d9'; ctx.fillText('scene.js — quarto-3d', 440, 11);
  ['src', '  geometry.js', '  materials.js', '  scene.js', '  shaders.js', '  main.js', 'tools', '  bake.mjs', 'index.html', 'server.mjs'].forEach((t, i) => { ctx.fillStyle = i === 3 ? '#e6d3a3' : '#8b949e'; ctx.fillText(t, 14, 42 + i * 17); });
  const code = ['// Descrição do quarto. Unidade: metro.', "import { Builder, T, V } from './geometry.js';", '', 'function bed(b) {', '  const { cx, hw } = BED;', '  const X0 = cx - hw, X1 = cx + hw;', '  b.box([X0, 0.12, -2.28], [X1, 0.345, -0.33],', "    M.uphol, C.sand, { r: 0.015 });", '', '  // edredom', '  b.surface((u, v) => {', '    const a = lerp(-A, A, u);', '    const z = lerp(z0, zMax, v);', '    return drape(a, z, 0.028);', '  }, 150, 110, M.duvet, C.duvet);', '', '  // travesseiros', '  pillow(b, 0.7, 0.48, 0.19, M.cotton);', '  pillow(b, 0.7, 0.48, 0.19, M.cotton);', '}', '', 'export function buildScene() {', '  const b = new Builder(80);', '  room(b); bed(b); wardrobe(b);', '  return b.finish(1536, MATS);', '}'];
  code.forEach((t, i) => { const y = 40 + i * 20; ctx.fillStyle = '#4b5561'; ctx.fillText(String(i + 1).padStart(2), 184, y); let x = 214; for (const w of t.split(/(\b(?:const|function|return|import|from|export|new)\b|'[^']*'|\/\/.*|\b\d[\d.]*\b)/)) { if (!w) continue; ctx.fillStyle = /^\/\//.test(w) ? '#6a7d72' : /^'/.test(w) ? '#a5c98b' : /^\d/.test(w) ? '#e0a36a' : /^(const|function|return|import|from|export|new)$/.test(w) ? '#d08bb0' : '#cfd6dd'; ctx.fillText(w, x, y); x += ctx.measureText(w).width; } });
  ctx.restore();
}

export function makeTextures(gl, size = 1024, aniso = 4, extras = []) {
  const total = Math.max(NUM_LAYERS, ...extras.map((l) => l + 1));
  const levels = Math.log2(size) + 1, mk = (fmt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, fmt, size, size, total); return t; };
  const alb = mk(gl.SRGB8_ALPHA8), nrm = mk(gl.RGBA8), fb = gl.createFramebuffer(), p = program(gl, FULL_VS, FS);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, size, size); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(p.id); gl.uniform1f(p.u.uSize, size);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  for (let l = 0; l < NUM_LAYERS; l++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, alb, 0, l); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, nrm, 0, l); gl.uniform1i(p.u.uL, l); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  // sem a foto, a camada extra fica lisa
  for (const l of extras) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, alb, 0, l); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, nrm, 0, l); gl.clearBufferfv(gl.COLOR, 0, [0.5, 0.5, 0.5, 0.5]); gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0.5, 1]); }
  if (fotos.size) {
    const f = program(gl, FULL_VS, FOTO_FS), t = [gl.createTexture(), gl.createTexture()]; gl.useProgram(f.id); gl.uniform1i(f.u.uC, 0); gl.uniform1i(f.u.uR, 1);
    for (const [l, im] of fotos) {
      if (l >= NUM_LAYERS && !extras.includes(l)) continue; // de outro imóvel aberto antes
      gl.uniform1f(f.u.uLod, Math.max(0, Math.log2(im[0].width / size))); gl.uniform1i(f.u.uFaixas, l === LAYER.GRAIN ? 1 : 0);
      for (const i of [0, 1]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t[i]); gl.texImage2D(gl.TEXTURE_2D, 0, i ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im[i]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, alb, 0, l); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, nrm, 0, l); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    for (const x of t) gl.deleteTexture(x); gl.deleteProgram(f.id); gl.activeTexture(gl.TEXTURE0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const ctx = cv.getContext('2d', { willReadFrequently: true });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [l, fn] of [[LAYER.ART1, () => art(ctx, size, 0)], [LAYER.ART2, () => art(ctx, size, 1)], [LAYER.SCREEN, () => screen(ctx, size)], [LAYER.ART3, () => abstract(ctx, size, 0)], [LAYER.ART4, () => abstract(ctx, size, 1)]]) {
    fn(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, alb); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  for (const t of [alb, nrm]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, aniso); }
  return { alb, nrm };
}
