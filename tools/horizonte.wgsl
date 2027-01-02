// Uma invocação por pixel. O eixo vertical segue o framebuffer do WebGL.
struct Camera {
  tamanho: vec2u,
  focal: f32,
  reserva: f32,
  centro: vec2f,
}
@group(0) @binding(0) var<uniform> camera: Camera;
@group(0) @binding(1) var<storage,read> pontos: array<vec4f>;
@group(0) @binding(2) var<storage,read> normais: array<vec4f>;
@group(0) @binding(3) var atlas: texture_2d<f32>;
@group(0) @binding(4) var<storage,read_write> luz: array<vec4f>;


fn arco(h:f32, a:f32) -> f32 {
  return 0.25*(cos(a)+2.*h*sin(a)-cos(2.*h-a));
}
fn indice(p:vec2u) -> u32 {
  return p.y*camera.tamanho.x+p.x;
}
fn amostra(p:vec2u) -> vec4f {
  return textureLoad(atlas,p,0);
}
// Junta cor e profundidade em uma única leitura, antes das 108 consultas.
// O resultado fica em memória de textura e é compartilhado pelos vizinhos.
@group(0) @binding(5) var<storage,read> difusa: array<vec4f>;
@group(0) @binding(6) var destino: texture_storage_2d<rgba32float,write>;
@compute @workgroup_size(8,8)
fn preparar(@builtin(global_invocation_id) id:vec3u) {
  if(any(id.xy>=camera.tamanho)){return;}
  let i=indice(id.xy);
  textureStore(destino,id.xy,vec4f(difusa[i].rgb,normais[i].w));
}
@compute @workgroup_size(8,8)
fn calcular(@builtin(global_invocation_id) id:vec3u) {
  if(any(id.xy>=camera.tamanho)){return;}
  let idx=indice(id.xy);
  let P=pontos[idx].xyz;
  if(P.z>=0.){luz[idx]=vec4f(0.);return;}
  let N=normais[idx].xyz;
  let V=normalize(-P);
  let giro=pontos[idx].w;
  let pixels=min(320.,camera.focal*0.21/(-P.z));
  let centro=vec2f(id.xy)+0.5;
  var retorno=vec3f(0.);
  var pesoTotal=0.;
  var soma=0.;
  var total=0.;
  // Os nove raios têm o mesmo comprimento nas doze direções.
  var dist:array<f32,9>;
  for(var j=0u;j<9u;j++){
    let t=(f32(j+1u)-0.4*giro)/9.;
    dist[j]=1.+t*t*pixels;
  }
  for(var i=0u;i<6u;i++){
    let ang=(f32(i)+giro)*3.14159265/6.;
    let eixo=vec2f(cos(ang),sin(ang));
    let T=normalize(vec3f(eixo,0.)-V*dot(V.xy,eixo));
    let n=vec2f(dot(N,V),dot(N,T));
    let a=atan2(n.y,max(n.x,0.0001));
    var h=vec2f(-1.);
    for(var lado=0u;lado<2u;lado++){
      let dir=select(-eixo,eixo,lado==1u);
      let limite=cos(min(3.14159,1.5707963+select(-a,a,lado==1u)));
      var maior=-1.;
      for(var j=0u;j<9u;j++){
        let pixel=floor(centro+dir*dist[j])+0.5;
        if(any(pixel<vec2f(0.))||any(pixel>=vec2f(camera.tamanho))){
          maior=max(maior,limite);
          break;
        }
        let v=amostra(vec2u(pixel));
        let z=v.w;
        let D=vec3f((pixel-camera.centro)*z/camera.focal,-z)-P;
        let d=length(D);
        let c=dot(D,V)/max(d,0.0001);
        let peso=(1.-smoothstep(0.035,0.21,d))*smoothstep(0.001,0.005,d);
        maior=max(maior,mix(limite,c,peso));
        if(d>0.009&&d<0.34&&z<60.){
          let k=max(0.,dot(N,D)/d-0.05)*smoothstep(0.009,0.04,d)*(1.-smoothstep(0.14,0.34,d));
          retorno+=v.rgb*k;
          pesoTotal+=k;
        }
      }
      h[lado]=maior;
    }
    let l=max(-acos(clamp(h.x,-1.,1.)),a-1.5707963);
    let r=min(acos(clamp(h.y,-1.,1.)),a+1.5707963);
    soma+=length(n)*(arco(l,a)+arco(r,a));
    total+=length(n)*(arco(a-1.5707963,a)+arco(a+1.5707963,a));
  }
  luz[idx]=vec4f(retorno/max(pesoTotal,5.),clamp(1.-soma/max(total,0.001),0.,1.));
}
