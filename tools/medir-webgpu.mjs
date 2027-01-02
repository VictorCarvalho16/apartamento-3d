// Ensaio isolado da iluminação híbrida. Usa a mesma geometria, câmera e MSAA
// da visita. Não muda o caminho padrão quando a ponte entre as APIs é lenta.
// node tools/medir-webgpu.mjs apartamento
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

async function medir(codigo) {
  const adaptador = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adaptador || adaptador.info?.isFallbackAdapter) return { caminho: 'WebGL2', motivo: 'Sem WebGPU por hardware' };
  const d = await adaptador.requestDevice();
  const modulo = d.createShaderModule({ code: codigo });
  d.pushErrorScope('validation');
  const erros = (await modulo.getCompilationInfo()).messages.filter(m => m.type === 'error');
  if (erros.length) throw Error(erros.map(m => m.lineNum + ' ' + m.message).join('\n'));
  const montar = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: modulo, entryPoint: 'preparar' } });
  // textureLoad não precisa de filtragem de ponto flutuante.
  const layout = d.createBindGroupLayout({entries: [
    { binding:0, buffer:{type:'uniform'} },
    { binding:1, buffer:{type:'read-only-storage'} },
    { binding:2, buffer:{type:'read-only-storage'} },
    { binding:3, texture:{sampleType:'unfilterable-float'} },
    { binding:4, buffer:{type:'storage'} }
  ].map(e=>({...e,visibility:GPUShaderStage.COMPUTE}))});
  const pipeline = await d.createComputePipelineAsync({
    layout:d.createPipelineLayout({bindGroupLayouts:[layout]}),
    compute:{module:modulo, entryPoint:'calcular'}
  });
  const { program } = await import('/src/gl.js');
  const S = await import('/src/shaders.js');
  const r = casa.R, gl = r.gl, { cam, st } = casa;
  casa.paused = true;
  await r.preparoSol;
  r.resize(1920, 1080, 1);
  const { w, h } = r.hdr;
  if (w !== 1920 || h !== 1080 || !r.natural60 || !r.taa || !gl.getExtension('EXT_color_buffer_float'))
    throw Error('O teste exige luz natural, TAA e framebuffer de 32 bits em Full HD.');
  const bytes = w*h*16;
  const B = GPUBufferUsage;
  const criar = (size, usage) => d.createBuffer({ size, usage });
  const params = criar(32, B.UNIFORM | B.COPY_DST);
  const entradas = Array.from({length:3}, () => criar(bytes, B.STORAGE | B.COPY_DST));
  const saida = criar(bytes, B.STORAGE | B.COPY_SRC);
  const leitura = criar(bytes, B.COPY_DST | B.MAP_READ);
  const atlas = d.createTexture({size:[w,h], format:'rgba32float',
    usage:GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING}).createView();
  const entrada = (binding, buffer) => ({binding,resource:{buffer}});
  const preparo = d.createBindGroup({layout:montar.getBindGroupLayout(0), entries:[
    entrada(0,params),entrada(2,entradas[1]),entrada(5,entradas[2]),{binding:6,resource:atlas}
  ]});
  const grupo = d.createBindGroup({ layout, entries:[
    entrada(0,params),entrada(1,entradas[0]),entrada(2,entradas[1]),{binding:3,resource:atlas},entrada(4,saida)
  ]});
  const dados = new Float32Array(w*h*4);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const alvos = [0,1,2].map(i => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    if (i < 2) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0);
    return t;
  });
  const z = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,z);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Framebuffer incompleto');

  // O ruído parte do mesmo pixel que no shader original. A profundidade
  // vem da textura D24 já quantizada, sem reconstrução por interpolação.
  const capturar = program(gl,S.MAIN_VS,`#version 300 es
  precision highp float;
  uniform highp sampler2D uDepth;
  uniform vec3 uEye;
  uniform mat3 uBase;
  in vec3 vP,vN;
  layout(location=0)out vec4 ponto;
  layout(location=1)out vec4 normal;
  void main(){
    vec3 n=normalize(vN);
    if(dot(n,normalize(uEye-vP))<0.&&!gl_FrontFacing)n=-n;
    float giro=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;
    ponto=vec4(uBase*(vP-uEye),giro);
    normal=vec4(uBase*n,2.4/(60.-z*59.96));
  }`);
  const original = S.MAIN_FS(r.Q,r.casa,true);
  const chamada = 'float ao=horizonte(P,normal,rebatida);';
  if (!original.includes(chamada)) throw Error('Rever a integração com o shader principal.');
  const combinar = program(gl,S.MAIN_VS,original.replace('uniform highp sampler2D uProf;',
    'uniform highp sampler2D uProf,uPonto,uNormal,uLuz;').replace(chamada,`
    ivec2 pixel=ivec2(gl_FragCoord.xy);
    float ao;
    // Em bordas MSAA pode haver mais de uma superfície no mesmo pixel.
    if(texelFetch(uPonto,pixel,0).xyz==P&&texelFetch(uNormal,pixel,0).xyz==normal){
      vec4 luz=texelFetch(uLuz,pixel,0);
      rebatida=luz.rgb;ao=luz.a;
    }else ao=horizonte(P,normal,rebatida);`));
  const profundidade = r._profundidade;
  let vp, zonas;
  r._profundidade = function(...args) {
    vp=args[1]; zonas=args[3]; return profundidade.apply(this,args);
  };
  const quadro = () => {
    r.anterior = null;
    r.render(st,cam);
    const pixels = new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return pixels;
  };
  for(let i=0;i<96;i++) r.stepEnv(st);
  const referencia = quadro();
  if (gl.getError()) throw Error("Falha no quadro de referência");
  const p = new Float32Array(8);
  new Uint32Array(p.buffer).set([w,h]); p[2]=r.focal; p.set([r.centroX,r.centroY],4);
  d.queue.writeBuffer(params,0,p);
  function enviar() {
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.viewport(0,0,w,h);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    // Mesma distância do fundo que a conversão da textura D24 limpa.
    gl.clearBufferfv(gl.COLOR,1,new Float32Array([0,0,0,2.4/(60-Math.fround(59.96))]));
    gl.useProgram(capturar.id);
    gl.uniformMatrix4fv(capturar.u.uVP,false,vp);
    gl.uniformMatrix3fv(capturar.u.uBase,false,r.baseCamera);
    gl.uniform3fv(capturar.u.uEye,cam.p);
    gl.bindVertexArray(r.vao);
    r._bind(capturar,'uDepth',0,gl.TEXTURE_2D,r.prof.t);
    for(const zona of zonas) r._drawZone(zona,true);
    for(let i=0;i<3;i++) {
      if(i===2) gl.bindFramebuffer(gl.FRAMEBUFFER,r.prof.fb);
      gl.readBuffer(gl.COLOR_ATTACHMENT0+i%2);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,dados);
      d.queue.writeBuffer(entradas[i],0,dados);
    }
  }
  function calcular(copiar) {
    const cmd=d.createCommandEncoder(), inicio=cmd.beginComputePass();
    inicio.setPipeline(montar);
    inicio.setBindGroup(0,preparo);
    inicio.dispatchWorkgroups(Math.ceil(w/8),Math.ceil(h/8));
    inicio.end();
    const pass=cmd.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,grupo);
    pass.dispatchWorkgroups(Math.ceil(w/8),Math.ceil(h/8));
    pass.end();
    if(copiar) cmd.copyBufferToBuffer(saida,0,leitura,0,bytes);
    d.queue.submit([cmd.finish()]);
  }
  async function receber() {
    await leitura.mapAsync(GPUMapMode.READ);
    gl.bindTexture(gl.TEXTURE_2D,alvos[2]);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.FLOAT,new Float32Array(leitura.getMappedRange()));
    leitura.unmap();
  }
  enviar(); calcular(true); await receber();
  const tempos = [];
  for(let i=0;i<5;i++){
    const a=performance.now();
    enviar(); await d.queue.onSubmittedWorkDone();
    const b=performance.now();
    calcular(false); await d.queue.onSubmittedWorkDone();
    const c=performance.now();
    const cmd=d.createCommandEncoder();
    cmd.copyBufferToBuffer(saida,0,leitura,0,bytes);
    d.queue.submit([cmd.finish()]); await receber();
    tempos.push([b-a,c-b,performance.now()-c]);
  }
  gl.useProgram(combinar.id);
  ['uPonto','uNormal','uLuz'].forEach((nome,i)=>r._bind(combinar,nome,13+i,gl.TEXTURE_2D,alvos[i]));
  r.p.natural=combinar;
  const resultado=quadro();
  const erro=gl.getError();
  if(erro)throw Error('WebGL '+erro);
  let max=0,soma=0,diferentes=0;
  for(let i=0;i<resultado.length;i++){
    const delta=Math.abs(resultado[i]-referencia[i]);
    max=Math.max(max,delta); soma+=delta; if(delta)diferentes++;
  }
  const mediana=k=>tempos.map(t=>t[k]).sort((a,b)=>a-b)[2];
  const falha=await d.popErrorScope();
  d.destroy();
  if(falha) throw Error(falha.message);
  return { gpu:adaptador.info?.vendor, w,h, bytes:bytes*4, envio:mediana(0), calculo:mediana(1), retorno:mediana(2),
    diferencas:{max,media:soma/(w*h*3),canais:diferentes} };
}

const id=process.argv[2]??'apartamento';
const nav=await abrirNavegador(fileURLToPath(new URL('..',import.meta.url)),id,'alta');
try {
  const wgsl=readFileSync(new URL('horizonte.wgsl',import.meta.url),'utf8');
  console.log(await nav.js('('+medir.toString()+')('+JSON.stringify(wgsl)+')'));
  if(nav.falhas.length) throw Error(nav.falhas.join('\n'));
} finally { await nav.fechar(); }
