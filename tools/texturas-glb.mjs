// Gera os PNGs na mesma origem e com as mesmas fotos e camadas do motor.
// A imagem já sai em sRGB, sem iluminação. O topo corresponde a v=0 no glTF.
import { abrirNavegador } from './navegador.mjs';
import { MATS, SP } from '../src/materials.js';

// As juntas de src/shaders.js dependem da posição. Para poder repetir o
// desenho em outros programas, fechamos o padrão num número inteiro de fiadas.
const fragmento = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 vUV;
out vec4 cor;
uniform sampler2DArray cores;
uniform float camada, escala;
uniform vec2 tamanho;
uniform vec4 peca;
uniform int modo;
uniform vec3 teto;
float sorte(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
void main(){
  vec2 uv=vec2(vUV.x,1.-vUV.y);
  vec3 tinta=teto;
  float junta=0.;
  if(modo!=0){
    vec2 p=uv*tamanho, s=peca.xy;
    float fila=floor(p.y/s.y);
    p.x+=s.x*(modo==1?sorte(vec2(fila,3.)):fract(fila*.5)*2.*peca.z);
    vec2 id=floor(p/s), local=p-id*s;
    id.x=mod(id.x,round(tamanho.x/s.x));
    vec2 borda=min(local,s-local), pixel=fwidth(uv)*tamanho;
    if(modo==1){
      float a=sorte(id), b=sorte(id+37.);
      uv=(local+vec2(a*13.,b*17.))/escala;
      if(b>.5)uv.x=-uv.x;
      vec2 f=1.-smoothstep(vec2(0.),vec2(.0009)+pixel,borda);
      tinta*=mix(.76,1.2,a)*mix(vec3(1.04,.99,.92),vec3(.97,1.,1.06),b)*(1.-.72*max(f.x,f.y));
    }else{
      float a=sorte(id+3.), b=sorte(id+41.);
      uv=(local+vec2(a*11.,b*13.))/escala;
      if(a>.5)uv=-uv;
      vec2 f=1.-smoothstep(vec2(peca.w*.4),vec2(peca.w)+pixel,borda);
      junta=max(f.x,f.y);
      tinta*=mix(.94,1.05,b);
    }
  }
  vec2 passo=tamanho/escala;
  vec3 c=textureGrad(cores,vec3(uv,camada),dFdx(vUV)*passo,dFdy(vUV)*passo).rgb*2.*tinta;
  c=mix(c,.8*mix(vec3(.42,.41,.39),tinta,.35),junta);
  cor=vec4(mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.);
}`;

// Esta função é serializada para rodar no Chromium, sem dependências de Node.
async function preparar(fs, camadas) {
  const t = await import('/src/textures.js');
  const { program, FULL_VS } = await import('/src/gl.js');
  const { MATS } = await import('/src/materials.js');
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) throw Error('A exportação de texturas requer WebGL2');
  await Promise.all([t.carregarFotos(1024), t.carregarTexturasDosModelos(camadas, 1024)]);
  const { alb } = t.makeTextures(gl), modelos = t.makeModelos(gl, camadas, 1024);
  const { id, u } = program(gl, FULL_VS, fs);
  gl.useProgram(id);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(u.cores, 0);
  window.gerar = ({ modo, tamanho, peca, camada, escala, teto, modelo }) => {
    canvas.width = canvas.height = modo ? 2048 : 1024;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, modelo ? modelos.cor : alb);
    gl.uniform1i(u.modo, modo);
    gl.uniform2fv(u.tamanho, tamanho);
    gl.uniform4fv(u.peca, peca);
    gl.uniform1f(u.camada, camada);
    gl.uniform1f(u.escala, escala);
    gl.uniform3fv(u.teto, teto);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (gl.getError() || gl.isContextLost()) throw Error('Falha ao desenhar a camada ' + camada);
    return canvas.toDataURL('image/png').split(',')[1];
  };
  return MATS.map(m => t.comFoto(m).tile);
}

export function chave(q) {
  const m = MATS[q.mat];
  return m.special === SP.MODELO ? 'modelo-' + q.group :
    [SP.FLOOR, SP.TILE].includes(m.special) ? m.name : 'camada-' + m.layer;
}

export async function texturas(raiz, casa, faces) {
  const mapas = new Map();
  // Cor linear = PNG × COLOR_0. Normalizar pelo maior tom evita perder
  // a variação da foto quando a camada tem média 0,5 e a peça é escura.
  for (const q of faces) {
    const nome = chave(q);
    if (!mapas.has(nome)) mapas.set(nome, { mat: q.mat, grupo: q.group, teto: [.001, .001, .001] });
    const { teto } = mapas.get(nome);
    q.tint.forEach((v, i) => { teto[i] = Math.max(teto[i], Math.min(1, v)); });
  }
  const pagina = await abrirNavegador(raiz, null);
  try {
    const escalas = await pagina.js(`(${preparar})(${JSON.stringify(fragmento)},${JSON.stringify(casa.camadas)})`);
    for (const [nome, dados] of mapas) {
      const m = MATS[dados.mat], modelo = m.special === SP.MODELO;
      const modo = m.special === SP.FLOOR ? 1 : m.special === SP.TILE ? 2 : 0;
      const escala = escalas[dados.mat], peca = modo === 1 ? [1.32, .192, 0, 0] : m.p;
      const tamanho = modo === 1 ? [peca[0] * 3, peca[1] * 20] :
        modo === 2 ? [peca[0] * 4, peca[1] * 8] : [escala, escala];
      const opcoes = { modo, tamanho, peca, modelo, camada: modelo ? dados.grupo : m.layer, escala, teto: dados.teto };
      const png = await pagina.js(`gerar(${JSON.stringify(opcoes)})`);
      dados.png = Buffer.from(png, 'base64');
      dados.tamanho = modo ? tamanho : null;
    }
    return { mapas, escalas };
  } finally { await pagina.fechar(); }
}
