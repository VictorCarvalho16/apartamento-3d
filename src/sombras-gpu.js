// A geometria e o mapa de sombra ficam no WebGL2. Só transferimos extremos
// de profundidade, uma vez por sol. O mapa original decide toda penumbra.
import { FULL_VS, program } from './gl.js';

const BLOCO = 4;
const reduzir = `#version 300 es
precision highp float;
uniform highp sampler2DArray mapa;
uniform int camada;
out vec4 extremos;
void main(){
  ivec2 base=ivec2(gl_FragCoord.xy)*${BLOCO};
  vec2 par=vec2(1.,0.);
  for(int y=0;y<${BLOCO};y++)for(int x=0;x<${BLOCO};x++){
    float z=texelFetch(mapa,ivec3(base+ivec2(x,y),camada),0).r;
    par=vec2(min(par.x,z),max(par.y,z));
  }
  extremos=vec4(par,0.,1.);
}`;

// A janela inclui a busca de bloqueadores, a maior penumbra e a margem
// da interpolação bilinear. Nenhum vizinho é descartado por amostragem.
const ampliar = `
struct Faixa { lado:u32, rx:u32, ry:u32, camada:u32 }
@group(0) @binding(0) var<uniform> faixa: Faixa;
@group(0) @binding(1) var<storage,read> blocos: array<vec4f>;
@group(0) @binding(2) var<storage,read_write> limites: array<vec2f>;
@compute @workgroup_size(8,8)
fn calcular(@builtin(global_invocation_id) id:vec3u) {
  let lado=faixa.lado;
  if(any(id.xy>=vec2u(lado))){return;}
  let raio=vec2u(faixa.rx,faixa.ry);
  let inicio=max(id.xy,raio)-raio;
  let fim=min(id.xy+raio,vec2u(lado-1));
  var par=vec2f(1.,0.);
  for(var y=inicio.y;y<=fim.y;y++){
    for(var x=inicio.x;x<=fim.x;x++){
      let v=blocos[y*lado+x].xy;
      par=vec2f(min(par.x,v.x),max(par.y,v.y));
    }
  }
  limites[(faixa.camada*lado+id.y)*lado+id.x]=par;
}`;

async function calcular(r, sol, dispositivo) {
  const gl=r.gl, lado=r.Q.sun/BLOCO, n=lado*lado, B=GPUBufferUsage;
  dispositivo.pushErrorScope('validation');
  const pipeline=await dispositivo.createComputePipelineAsync({
    layout:'auto', compute:{ module:dispositivo.createShaderModule({code:ampliar}), entryPoint:'calcular' }
  });
  if(r.sun!==sol || gl.isContextLost()) return;
  const buffer=(size,usage)=>dispositivo.createBuffer({size,usage});
  const parametros=buffer(16,B.UNIFORM|B.COPY_DST);
  const blocos=buffer(n*16,B.STORAGE|B.COPY_DST);
  const tamanho=n*8*sol.length;
  const limites=buffer(tamanho,B.STORAGE|B.COPY_SRC);
  const leitura=buffer(tamanho,B.MAP_READ|B.COPY_DST);
  const grupo=dispositivo.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:[parametros,blocos,limites].map((buffer,binding)=>({binding,resource:{buffer}}))});
  const p=r.p.extremos ??= program(gl,FULL_VS,reduzir);
  const fb=gl.createFramebuffer(), textura=gl.createTexture(), dados=new Float32Array(n*4);
  const fila=dispositivo.queue;
  try {
    gl.bindTexture(gl.TEXTURE_2D,textura);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,lado,lado);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,textura,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return;
    gl.viewport(0,0,lado,lado);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(p.id); gl.bindVertexArray(r.empty);
    r._bind(p,'mapa',9,gl.TEXTURE_2D_ARRAY,r.sunTex);
    gl.bindSampler(9,r.amostraSol);
    for(const [i,feixe] of sol.entries()){
      gl.uniform1i(p.u.camada,i);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.readPixels(0,0,lado,lado,gl.RGBA,gl.FLOAT,dados);
      const raio=feixe.soft.map(v=>Math.min(lado,Math.ceil((2.8*v*r.Q.sun+2)/BLOCO)));
      fila.writeBuffer(parametros,0,new Uint32Array([lado,...raio,i]));
      fila.writeBuffer(blocos,0,dados);
      const cmd=dispositivo.createCommandEncoder(), pass=cmd.beginComputePass();
      pass.setPipeline(pipeline); pass.setBindGroup(0,grupo);
      pass.dispatchWorkgroups(Math.ceil(lado/8),Math.ceil(lado/8));
      pass.end(); fila.submit([cmd.finish()]);
    }
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.deleteFramebuffer(fb); gl.deleteTexture(textura);
  }
  const cmd=dispositivo.createCommandEncoder();
  cmd.copyBufferToBuffer(limites,0,leitura,0,tamanho);
  fila.submit([cmd.finish()]);
  await leitura.mapAsync(GPUMapMode.READ);
  if(r.sun!==sol || gl.isContextLost()) return;
  const erro=await dispositivo.popErrorScope();
  if(erro) throw Error(erro.message);
  if(r.sun!==sol || gl.isContextLost()) return;
  const t=gl.createTexture(), tipo=gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(tipo,t);
  gl.texImage3D(tipo,0,gl.RG32F,lado,lado,sol.length,0,gl.RG,gl.FLOAT,new Float32Array(leitura.getMappedRange()));
  leitura.unmap();
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(tipo,k,gl.NEAREST);
  if(gl.getError()!==gl.NO_ERROR){
    gl.deleteTexture(t);
    throw Error('Falha no envio dos limites para o WebGL2');
  }
  r.limitesSol=t;
}

export async function prepararSombras(r) {
  const sol=r.sun;
  if(!sol.length || !navigator.gpu || !r.gl.getExtension('EXT_color_buffer_float')) return;
  let dispositivo;
  try {
    const adaptador=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adaptador || adaptador.info?.isFallbackAdapter || r.sun!==sol) return;
    dispositivo=await adaptador.requestDevice();
    await calcular(r,sol,dispositivo);
  } catch(erro) {
    console.warn('Pré-cálculo indisponível. Sombras completas no WebGL2.',erro);
  } finally {
    dispositivo?.destroy();
  }
}
