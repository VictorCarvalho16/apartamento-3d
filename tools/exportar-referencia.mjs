// Exporta a malha da qualidade Alta, a cor sem luz e o panorama do próprio motor.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {abrirNavegador,fotografar} from './navegador.mjs';
import {buildScene} from '../src/scene.js';
import {unpackCodes} from '../src/luz.js';
import {abrirPlanta} from './luz.mjs';
import {MATS} from '../src/materials.js';
const pasta=resolve(process.argv[2])+'/';
const referencias=process.argv[3] ?? 'fotos/luz60';
mkdirSync(pasta,{recursive:true});
const casa=abrirPlanta('apartamento'),alta=JSON.parse(readFileSync('assets/luz/apartamento/indice.json')).niveis.alta;
const cena=buildScene(casa,{width:alta.largura,codes:unpackCodes(alta.medidas)});
writeFileSync(pasta+'vertices',new Uint8Array(cena.vertices));
writeFileSync(pasta+'indices',new Uint8Array(cena.indices.buffer));
const meta={materiais:MATS,luzes:casa.lights,vidros:casa.glass,sol:casa.sois[0].dir};
const p=await abrirNavegador(process.cwd(),'apartamento','alta');
try{
 for(const hora of ['dia','noite']){
  const {de,luzes}=JSON.parse(readFileSync(referencias+'/sala-'+hora+'.json'));
  await fotografar(p.js,{de,yaw:1,pitch:-.1},luzes);
  meta[hora]=await p.js('({G:Array.from(casa.st.G),E:Array.from(casa.st.E),fov:casa.cam.fov,hash:casa.R.scene.hash})');
  if(meta[hora].hash!==cena.hash)throw Error('Malha divergente');
  for(const modo of hora==='dia'?['ceu','albedo']:['ceu']){
   const n=await p.js(`(async()=>{
    const {R,st}=casa,gl=R.gl,S=await import('/src/shaders.js'),{program}=await import('/src/gl.js');
    const pele='${modo}'==='albedo';
    const w=pele?R.scene.atlasW*3:4096,h=pele?R.scene.atlasH*3:2048;
    R.canvas.width=w;R.canvas.height=h;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    if(pele){
     const vs=S.MAIN_VS.replace('uVP*vec4(aP,1)','vec4(aLM*2.-1.,0.,1.)');
     let fs=S.MAIN_FS(R.Q,R.casa).split(' float metal=A.w')[0];
     fs=fs.replace(/ if\\(sp==[^\\n]+uMirOn==1[^\\n]+/,'')+' oC=vec4(sqrt(max(alb,vec3(0))),1.);}';
     const a=program(gl,vs,fs);gl.useProgram(a.id);
     gl.uniform3f(a.u.uEye??null,0,1.5,0);
     R._bind(a,'uAlb',1,gl.TEXTURE_2D_ARRAY,R.tex.alb);
     gl.bindVertexArray(R.vao);
     for(const z of R.casa.zones)R._drawZone(z.z,false);
    }else{
     const {SKY_FS}=await import('/src/paisagem.js');
     const fs=SKY_FS(R.casa.momentos.length).replace('p.xyz/p.w-uEye','vec3(cos(-vN.x*3.14159265)*cos(vN.y*1.57079633),sin(vN.y*1.57079633),-sin(-vN.x*3.14159265)*cos(vN.y*1.57079633))').replace('enc(c*uSkyK)','sqrt(c*uSkyK/4.)');
     const a=program(gl,S.SKY_VS,fs);gl.useProgram(a.id);
     gl.uniform3f(a.u.uEye,2.9,1.6,4.9);gl.uniform2f(a.u.uDir,1,0);
     gl.uniform1fv(a.u.uMode,st.mode);gl.uniform1f(a.u.uSkyK,st.skyK);
     R._bind(a,'uPano',0,gl.TEXTURE_2D_ARRAY,R.pano);
     // Sem foto cadastrada, mas em unidade própria: o WebGL recusa dois tipos de textura na mesma.
     R._bind(a,'uFotoVista',1,gl.TEXTURE_2D,null);
     gl.bindVertexArray(R.empty);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    const erro=gl.getError();if(erro)throw Error('GL '+erro);
    window.arquivo=R.canvas.toDataURL('image/png').split(',')[1];
    R.canvas.width=R.W;R.canvas.height=R.H;
    return arquivo.length;
   })()`);
   const partes=[];
   for(let i=0;i<n;i+=4000000)partes.push(Buffer.from(await p.js('arquivo.slice('+i+','+(i+4000000)+')'),'base64'));
   writeFileSync(pasta+(modo==='ceu'?hora:modo)+'.png',Buffer.concat(partes));
   console.log(hora,modo,n);
  }
 }
 writeFileSync(pasta+'cena.json',JSON.stringify(meta));
}finally{await p.fechar()}
