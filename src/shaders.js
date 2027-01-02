import { M, MATS, SP, LAYER } from './materials.js';
import { comFoto } from './textures.js';
const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };
const vec = (a) => `vec${a.length}(${a.map(f).join(',')})`;

export const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

// ---------------------------------------------------------------- programa principal
export const MAIN_VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec2 aUV;layout(location=2) in vec2 aLM;layout(location=3) in vec3 aN;layout(location=4) in uvec2 aM;layout(location=5) in vec4 aT; // aM: material e circuito de luz; aT: cor e altura relativa
uniform mat4 uVP;uniform float uBrisa;uniform vec2 uLMY;out vec3 vP;out vec3 vN;out vec2 vUV;centroid out vec2 vLM;out vec4 vT;flat out int vM;flat out int vG;
void main(){vP=aP;vN=aN;vUV=aUV;vLM=vec2(aLM.x,aLM.y*uLMY.x+uLMY.y);vT=vec4(aT.rgb*aT.rgb,aT.a);vM=int(aM.x);vG=int(aM.y);gl_Position=uVP*vec4(aP,1);
 if(vM==${M.leaf} && uBrisa>0.){
  float fase=dot(aP,vec3(3.,4.,2.))+aT.g*9.;
  float onda=sin(uBrisa*1.72+fase)+.32*sin(3.9*uBrisa+fase*1.7);
  vP+=vec3(.003,.001,.002)*onda*aUV.y*aUV.y;
  gl_Position=uVP*vec4(vP,1);
 }
}`;

const ENV = `
uniform samplerCube uEnv;uniform vec3 uEye,uB0,uB1,uPR; // caixa e sonda do cômodo
vec3 boxDir(vec3 p,vec3 d){vec3 a=(uB1-p)/d,b=(uB0-p)/d,t=max(a,b);float k=max(min(min(t.x,t.y),t.z),.02);return p+d*k-uPR;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}`;
export const OUTPUT = `
uniform float uExp;uniform int uRaw;
vec3 enc(vec3 c){if(uRaw==1)return min(c,vec3(60));c*=uExp;return sqrt(c/(1.+max(c.r,max(c.g,c.b))));}
vec3 dec(vec3 c){c*=c;return c/max(1.-max(c.r,max(c.g,c.b)),.004);}`;

export const TV_GLSL = `
vec3 tvPic(vec2 u,float t){ // mar ao pôr do sol
 float w=.5+.5*sin(t*.07);vec3 top=mix(vec3(.05,.13,.36),vec3(.2,.09,.3),w),hor=mix(vec3(1.2,.62,.28),vec3(1.25,.4,.2),w);
 float hz=.42;vec2 s=vec2((u.x-.62)*1.77,u.y-hz-.13);vec3 c;
 if(u.y>hz){float k=(u.y-hz)/(1.-hz);c=mix(hor,top,pow(k,.6));float cl=smoothstep(.5,.85,fbm(vec2(u.x*3.+t*.012,u.y*11.)));c=mix(c,mix(vec3(1.3,.55,.32),vec3(.35,.18,.3),k),cl*.7);
  c+=vec3(1.6,1.1,.6)*smoothstep(.062,.055,length(s))+vec3(.7,.3,.1)*exp(-length(s)*5.);
  float m=hz+.05*fbm(vec2(u.x*5.,1.))*smoothstep(.55,.0,u.x)+.02*smoothstep(.45,.1,u.x);if(u.y<m)c=vec3(.09,.06,.12);}
 else{float dz=.05/(hz-u.y+.012);vec2 q=vec2((u.x-.5)*dz*22.,dz*14.+t*.6);float n=vn(q+vec2(0,t*.3))*.6+vn(q*2.3-vec2(t*.4,0))*.4;
  c=mix(hor*.75,top*.55,pow((hz-u.y)/hz,.5));c*=.55+.75*n;float gl=exp(-pow((u.x-.62)*mix(9.,3.5,(hz-u.y)/hz),2.));c+=vec3(1.6,.8,.35)*gl*smoothstep(.5,.85,n);}
 return c;}`;

// q: nível de qualidade (taps, bumps); casa: número de circuitos e de camadas de luz e direção do sol
export const MAIN_FS = (q, casa) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;
in vec3 vP;in vec3 vN;in vec2 vUV;centroid in vec2 vLM;in vec4 vT;flat in int vM;flat in int vG;out vec4 oC;
uniform sampler2DArray uLM,uAlb,uNrm;uniform sampler2D uSum;uniform highp sampler2DArrayShadow uSun;uniform sampler2D uMir,uCon;uniform vec4 uConR;uniform mat4 uSunM;uniform vec2 uRes;
uniform vec3 uSunC,uTVG;uniform vec2 uSunS;uniform float uSunL;uniform vec3 uE[${casa.grupos}];uniform float uTime;uniform int uMirOn;
${casa.camadas.length ? `uniform sampler2DArray uModCor,uModRel;const float MO[${casa.camadas.length}]=float[](${casa.camadas.map((c) => f(c.metal)).join(',')});` : ''}
${ENV}${OUTPUT}${NOISE}${TV_GLSL}
const vec4 MA[${MATS.length}]=vec4[](${MATS.map((m) => vec([m.layer, 1 / comFoto(m).tile, m.rough, m.metal])).join(',')});
const vec4 MB[${MATS.length}]=vec4[](${MATS.map((m) => vec([comFoto(m).nrm, m.special, m.emit, m.sheen])).join(',')});
const vec4 MC[${MATS.length}]=vec4[](${MATS.map((m) => vec(m.p)).join(',')});
const bool TH[${MATS.length}]=bool[](${MATS.map((m) => !!m.thin).join(',')}); // folha e cortina: o sol atravessa
${casa.sois.length > 1 ? 'uniform vec3 SD;' : `const vec3 SD=${vec(casa.sois[0].dir)};`} // para onde está o sol
// Integra o arco visível em fatias do hemisfério (GTAO). Distâncias em metros.
uniform highp sampler2D uProf;
uniform highp sampler2DArray uMomentos;
uniform highp sampler2DArray uBloqueios;
uniform bool uCupula;
uniform int uCamadaCupula[${casa.grupos}];
uniform float uCargaCupula;
uniform vec3 uPotencia[${casa.grupos}];
uniform bool uHibrida,uDirecional,uNatural,uGravarDifusa;
uniform highp sampler2D uDifusa;
uniform vec4 uFontes[16];
uniform int uTotalFontes;
uniform mat3 uCamera;
uniform vec3 uFonte;
uniform float uFocal,uDia;
uniform vec2 uCentro;
uniform vec2 uLMY;

float profundidade(vec2 pixel){
 vec2 uv=pixel/uRes;
 if(any(lessThan(uv,vec2(0)))||any(greaterThanEqual(uv,vec2(1))))return 1e3;
 float z=texelFetch(uProf,ivec2(pixel),0).r;
 return 2.4/(60.-z*59.96);
}
float arcoVisivel(float h,float a){
 return .25*(cos(a)+2.*h*sin(a)-cos(2.*h-a));
}
float horizonte(vec3 P,vec3 N,out vec3 retorno){
 retorno=vec3(0.);
 float pesoTotal=0.;
 vec3 V=normalize(-P);
 float raio=uNatural?.21:.125, pixels=min(uNatural?320.:180.,uFocal*raio/-P.z);
 float soma=0.,total=0.;
 float giro=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
 int fatias=uNatural?6:4, passos=uNatural?9:6;
 for(int i=0;i<fatias;i++){
  float ang=(float(i)+giro)*3.14159265/float(fatias);
  vec2 eixo=vec2(cos(ang),sin(ang));
  vec3 T=normalize(vec3(eixo,0.)-V*dot(V.xy,eixo));
  vec2 n=vec2(dot(N,V),dot(N,T));
  float a=atan(n.y,max(n.x,.0001));
  vec2 h=vec2(-1.);
  for(int lado=0;lado<2;lado++){
   vec2 dir=lado==0?-eixo:eixo;
   for(int j=1;j<=passos;j++){
    float t=(float(j)-.4*giro)/float(passos);
    vec2 pixel=floor(gl_FragCoord.xy+dir*(1.+t*t*pixels))+.5;
    float z=profundidade(pixel);
    vec3 D=vec3((pixel-uCentro)*z/uFocal,-z)-P;
    float d=length(D);
    float c=dot(D,V)/max(d,.0001);
    float limite=cos(min(3.14159,1.5707963+(lado==0?-a:a)));
    float peso=(1.-smoothstep(.035,raio,d))*smoothstep(.001,.005,d);
    h[lado]=max(h[lado],mix(limite,c,peso));
    // A luz chega apenas de superfícies próximas, acima do plano tangente.
    // A janela de distâncias descarta autoiluminação e descontinuidades de fundo.
    if(uNatural&&d>.009&&d<.34&&z<60.){
     float coseno=max(0.,dot(N,D)/d-.05);
     float k=coseno*smoothstep(.009,.04,d)*(1.-smoothstep(.14,.34,d));
     retorno+=texelFetch(uDifusa,ivec2(pixel),0).rgb*k;
     pesoTotal+=k;
    }
   }
  }
  float l=max(-acos(clamp(h.x,-1.,1.)),a-1.5707963);
  float r=min(acos(clamp(h.y,-1.,1.)),a+1.5707963);
  soma+=length(n)*(arcoVisivel(l,a)+arcoVisivel(r,a));
  total+=length(n)*(arcoVisivel(a-1.5707963,a)+arcoVisivel(a+1.5707963,a));
 }
 retorno/=max(pesoTotal,5.);
 return clamp(1.-soma/max(total,.001),0.,1.);
}
// Marcha curta até a fonte. Rejeita silhuetas de objetos distantes no primeiro plano.
float contato(vec3 P,vec3 N,vec3 D){
 if(dot(N,D)<.05)return 0.;
 float sombra=0.;
 for(int i=1;i<=12;i++){
  float t=float(i)/12.;
  vec3 Q=P+N*.002+D*(.115*t*t);
  if(Q.z>=-.04)break;
  vec2 uv=uCentro-Q.xy*uFocal/Q.z;
  float dz=-Q.z-profundidade(uv);
  float peso=smoothstep(.001,.004,dz)*(1.-smoothstep(.015,.035,dz));
  sombra=max(sombra,peso*(1.-t*t));
 }
 return sombra;
}
const vec2 PD[12]=vec2[](vec2(-.326,-.406),vec2(-.84,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.48),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
// rente à parede (rodapé, moldura) a folga do mapa deixa o sol vazar: testa um pouco mais para dentro. Com vários sóis, vale para as quatro paredes
// rente ao teto também: sem moldura, o canto de cima ficava com um ponto de sol
float sunVis(vec3 n){float c=dot(n,SD);if(c<=0.){if(!TH[vM])return 0.;n=-n;c=-c;}vec3 o=vP+n*(MB[vM].w>.2?.012:.004)+SD*.003;vec2 a0=o.xz-uB0.xz,a1=uB1.xz-o.xz;o.xz+=mix(vec2(0),.03-a0,vec2(greaterThan(a0,vec2(-.02)))*vec2(lessThan(a0,vec2(.03))))-mix(vec2(0),.03-a1,vec2(greaterThan(a1,vec2(-.02)))*vec2(lessThan(a1,vec2(.03))));o.y=min(o.y,uB1.y-.012);vec4 q=uSunM*vec4(o,1);vec3 s=q.xyz*.5+.5;
 if(any(lessThan(s.xy,vec2(0)))||any(greaterThan(s.xy,vec2(1))))return 0.;
 // Busca bloqueadores no mapa ortográfico. O raio aparente do sol é de 0,27 grau.
 float penumbra=1.;
 if(uDirecional){
  float distancia=0.,quantidade=0.;
  for(int i=0;i<12;i++){
   float z=textureLod(uBloqueios,vec3(s.xy+PD[i]*uSunS*2.,uSunL),0.).r;
   float d=(s.z-z)*28.;
   if(d>.009){distancia+=d;quantidade++;}
  }
  penumbra=clamp(.47*distancia/max(quantidade,1.),.38,2.8);
 }
 float a=0.;for(int i=0;i<${q.taps};i++)a+=texture(uSun,vec4(s.xy+penumbra*${q.taps > 1 ? 'PD[i]*uSunS' : 'vec2(0)'},uSunL,s.z));
 if(MB[vM].w>.2)c*=min(pow(c/max(SD.y,.1),.6),1.2); // tecido: o fio faz sombra em si mesmo, e a dobra que foge do sol escurece mais depressa. Deitado, recebe o mesmo de antes
 return a/${q.taps}.*c;}
void main(){
 vec4 A=MA[vM],B=MB[vM];int sp=int(B.y+.5);vec3 V=normalize(uEye-vP),Ng=normalize(vN);
 if(sp==${SP.MIRROR}&&uMirOn==1&&!uGravarDifusa){vec3 m=dec(texture(uMir,gl_FragCoord.xy/uRes).rgb)/uExp;oC=vec4(enc(m*vec3(.9,.93,.915)),0);return;} // o zero avisa a soma dos quadros que ali o que se move é o reflexo
 if(dot(Ng,V)<0.&&!gl_FrontFacing)Ng=-Ng;
 vec2 sentido=vec2(1),inclina=vec2(0),uv=vUV*A.y;vec3 tint=vT.rgb;float bevel=1.,layer=A.x,gap=0.,espalha=0.;vec2 gN=vec2(0);vec2 dx=dFdx(uv),dy=dFdy(uv);
 if(sp==${SP.FLOOR}){ // réguas de madeira: cada uma com veio, tom e desgaste próprios
  const vec2 S=vec2(1.32,.192);vec2 p=vP.xz+7.;float row=floor(p.y/S.y);p.x+=h21(vec2(row,3.))*S.x;vec2 id=vec2(floor(p.x/S.x),row),l=vec2(p.x-id.x*S.x,p.y-row*S.y);
  float r=h21(id),r2=h21(id+37.);uv=(l+vec2(r*13.,r2*17.))*A.y;if(r2>.5){uv.x=-uv.x;sentido.x=-1.;}
  vec2 e=min(l,S-l),w=max(fwidth(vP.xz),vec2(.0004));vec2 gp=smoothstep(vec2(.0009)+w,vec2(0),e)*min(vec2(1),.0022/w);gap=max(gp.x,gp.y);
  bevel=1.-.72*gap;gN=(smoothstep(vec2(.0045),vec2(.001),e)*sign(S*.5-l))*.22*smoothstep(.006,.001,max(w.x,w.y));tint*=mix(.76,1.2,r)*mix(vec3(1.04,.99,.92),vec3(.97,1.,1.06),r2);}
 if(sp==${SP.TILE}){ // cerâmica: rejunte rebaixado, tom e desenho próprios por peça
  vec4 t=MC[vM];vec2 S=t.xy,p=vUV;float row=floor(p.y/S.y);p.x+=fract(row*.5)*2.*t.z*S.x;vec2 id=vec2(floor(p.x/S.x),row),l=p-id*S;float r=h21(id+3.),r2=h21(id+41.);
  uv=(l+vec2(r*11.,r2*13.))*A.y;if(r>.5){uv=-uv;sentido=-sentido;}vec2 e=min(l,S-l),w=max(fwidth(vUV),vec2(.0003));vec2 gp=smoothstep(vec2(t.w)+w,vec2(t.w*.4),e)*min(vec2(1),t.w*2./w);gap=max(gp.x,gp.y);
  // O chanfro tem poucos milímetros. O que não cabe no pixel deixa de inclinar a normal e vira aspereza (espalha):
  // com uma amostra só, o reflexo da lâmpada saía em pontos soltos junto ao rejunte.
  vec2 c0=smoothstep(vec2(t.w*3.5),vec2(t.w),e-w),c1=smoothstep(vec2(t.w*3.5),vec2(t.w),e),c2=smoothstep(vec2(t.w*3.5),vec2(t.w),e+w);
  vec2 media=.25*c0+.5*c1+.25*c2,quadrado=.25*c0*c0+.5*c1*c1+.25*c2*c2,nitido=1.-smoothstep(.12,.5,w/(t.w*2.5));
  float some=.3*smoothstep(.006,.001,max(w.x,w.y));gN=media*nitido*sign(S*.5-l)*some;
  vec2 sobra=max(quadrado-media*media*nitido*nitido,0.);espalha=(sobra.x+sobra.y)*some*some;tint*=mix(.94,1.05,r2);
  inclina=(vec2(r,r2)-.5)*(vM==${M.subway}?.03:.01)*(1.-gap);} // nenhuma peça assenta no mesmo plano: cada uma pega a luz de um jeito
 // O relevo e os gradientes acompanham o espelhamento da foto, sem inverter o chanfro.
 dx*=sentido;dy*=sentido;
 // As distâncias à bainha são simétricas. Deslocar só a amostra da felpa
 // com ruído contínuo no espaço da peça montada, preservando as linhas de costura.
 vec2 localFelpa=vec2(vP.x+vP.z,vP.y);
 if(vM==${M.toalhaBarra}){
  vec2 desvio=vec2(vn(localFelpa*18.),vn(localFelpa*21.+11.))-.5;
  uv+=A.y*.009*desvio;
 }
 vec4 ta=textureGrad(uAlb,vec3(uv,layer),dx,dy);
 ${casa.camadas.length ? `bool modelo=sp==${SP.MODELO};vec3 rel=vec3(.5);if(modelo){vec3 k=vec3(vUV,float(vG));rel=textureGrad(uModRel,k,dx,dy).xyz;ta=vec4(textureGrad(uModCor,k,dx,dy).rgb,rel.z);}` : ''}
 vec3 alb=clamp(tint*ta.rgb*2.*bevel,0.,.92);float rough=clamp(A.z*ta.a*2.,.04,1.);
 float transmissao=.39;
 if(vM==${M.leaf}){
  float idade=fract(dot(tint,vec3(31.,27.,17.)));
  float x=abs(vUV.x*2.-1.);
  float pinta=vn(vUV*vec2(17.,37.)+idade*83.);
  float seca=smoothstep(.71,.98,idade)*smoothstep(.82,1.,vUV.y+.09*pinta);
  seca+=smoothstep(.86,.98,pinta)*smoothstep(.62,1.,x)*idade;
  alb=mix(alb,vec3(.27,.119,.029),clamp(seca,0.,1.));
  rough=clamp(rough+.12+.12*idade+.1*seca,.42,.83);
  transmissao*=mix(1.24,.76,idade)*(1.-.4*(1.-smoothstep(0.,.06,x)));
 }
 if(sp==${SP.TILE}){alb=mix(alb,mix(vec3(.42,.41,.39),tint,.35)*.8,gap);rough=mix(max(rough,min(max(abs(gN.x),abs(gN.y))*2.2,.5)),.9,gap);}
 // A bainha é tecida rente, com um pesponto e duas nervuras antes da felpa.
 // Todas as larguras estão em metros. Filtrar os pontos quando ficam subpixel.
 float faixa=0., peloToalha=0.;
 vec2 inclinacaoFio=vec2(0);
 if(vM==${M.toalhaBarra}){
  vec2 pixel=abs(dx/A.y)+abs(dy/A.y);
  float passo=max(pixel.x,pixel.y);
  vec2 local=localFelpa;
  vec2 tufos=vec2(vn(local*55.),vn(local*72.+7.))-.5;
  vec2 fio=uv/A.y+.0014*tufos;
  float perto=1.-smoothstep(.00045,.0016,passo);
  vec2 laco=vec2(vn(fio*vec2(840.,475.)),vn(fio*vec2(510.,920.)+17.))-.5;
  inclinacaoFio=.21*tufos+.45*perto*laco;
  peloToalha=.19*tufos.x+.36*perto*laco.y;
  float lateral=vUV.x-.008, barra=vUV.y-.014;
  float d=min(lateral,barra)+.00055*tufos.y;
  float aa=max(.00032,lateral<barra?pixel.x:pixel.y);
  float orla=1.-smoothstep(-aa,aa,d);
  float y=vUV.y+.0003*tufos.x;
  float fita=1.-smoothstep(.008-pixel.y,.008+pixel.y+.0001,abs(y-.044));
  float nervura=1.-smoothstep(.0006,.0015+pixel.y,abs(abs(y-.044)-.012));
  nervura*=1.-smoothstep(.001,.005,pixel.y);
  faixa=max(orla,max(fita,nervura));
  float eixo=lateral<barra?vUV.y:vUV.x;
  float linha=1.-smoothstep(.00023,.00056+aa,abs(d+.0021));
  float ponto=smoothstep(-.6,.1,sin(1963.5*eixo+1.5*tufos.x));
  float costura=linha*mix(.5,ponto,perto)*(1.-smoothstep(.0008,.003,aa));
  float sulco=(1.-smoothstep(.0003,.0013+aa,abs(d)))*(1.-smoothstep(.001,.006,aa));
  float tramaBaixa=sin(4800.*y)*perto;
  // Fios de urdume na barra e pequenos pontos de fixação entre as caneluras.
  float urdume=sin(5450.*eixo+.45*tufos.y)*perto;
  float friso=abs(abs(y-.044)-.0055);
  float canelura=(1.-smoothstep(.00035,.00085+pixel.y,friso))*(1.-smoothstep(.001,.004,pixel.y));
  vec3 tecido=tint*(.89+.055*tramaBaixa+.035*urdume+.07*tufos.x+.11*nervura-.12*canelura);
  alb=mix(mix(alb,tint,.21)*(1.+peloToalha),tecido,faixa);
  alb*=1.-.24*sulco+.40*costura;
  rough=mix(rough,.82,faixa);
 }
 bool madeira=A.x==${f(LAYER.GRAIN)},semipolido=vM==${M.inoxSemipolido},inox=semipolido||vM==${M.inox};
 // Mantém o verniz contínuo sobre o veio. O rejunte e as juntas ficam foscos.
 if(madeira)rough=mix(clamp(A.z+(ta.a-.5)*.52,.27,.64),.78,gap);
 vec3 N=Ng,escova=vec3(0);vec2 lustro=vec2(0); // lustro: força e desfoque da camada polida da pedra e do cimento
 ${q.bumps ? `if(B.x>0.){vec3 px=dFdx(vP),py=dFdy(vP);vec2 ux=dFdx(vUV),uy=dFdy(vUV);vec3 a=cross(py,Ng),b=cross(Ng,px);vec3 T=a*ux.x+b*uy.x,Bt=a*ux.y+b*uy.y;float m=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-20));
  vec2 n=(textureGrad(uNrm,vec3(uv,layer),dx,dy).xy*2.-1.)*B.x*1.6*sentido;${casa.camadas.length ? 'if(modelo)n=rel.xy*2.-1.;' : ''}
  // A trama desaparece antes de ficar menor que dois pixels. UV em metros.
  vec2 largura=abs(ux)+abs(uy);
  if(vM==${M.toalhaBarra}){
   n=mix(.78*n+inclinacaoFio,.18*n,faixa);
  }else if(B.w>.1){
   vec2 passo=vM==${M.rug}?vec2(.004,.006):vec2(.002,.0025);
   vec2 trama=sin(6.2831853*vUV/passo)*(1.-smoothstep(vec2(.18),vec2(.5),largura/passo));
   n+=.055*trama;rough=clamp(rough+.045*trama.x*trama.y,.5,1.);
   // Entre os fios entra menos luz: o vão escurece e o fio de cima clareia. A foto borrada em três pixels não cintila.
   alb*=clamp(1.+(lum(textureGrad(uAlb,vec3(uv,layer),dx*3.,dy*3.).rgb)-.5)*1.1,.7,1.14);
   // O uso tomba os fios em manchas largas, que aparecem também de longe. Lençol e algodão lisos não têm pelo para tombar.
   vec2 pelo=vec2(vn(vUV*7.)*.6+vn(vUV*19.+5.)*.4,vn(vUV*7.+31.)*.6+vn(vUV*19.+47.)*.4)-.5;
   float tomba=A.x==${f(LAYER.PERCAL)}||A.x==${f(LAYER.LINHO)}?0.:1.;n+=.16*tomba*pelo;alb*=1.+.18*tomba*pelo.x;
  }
  if(inox){
   escova=semipolido?normalize(Bt*m+vec3(1e-8)):Bt*m;
   // Riscos finos, que somem antes de virar listra; de longe fica só o reflexo alargado.
   float risco=(vn(vUV*vec2(23.,2100.))-.5)*(1.-smoothstep(.00012,.00045,largura.y)),faixa=(vn(vUV*vec2(5.,640.))-.5)*(1.-smoothstep(.0004,.0014,largura.y));
   float larga=(vn(vUV*vec2(1.7,210.))-.5)*(1.-smoothstep(.0012,.0042,largura.y));
   if(semipolido){
    float fio=(vn(vUV*vec2(9.,1260.))-.5)*(1.-smoothstep(.00025,.001,largura.y));
    float estria=.32*(.36*risco+.33*fio+.19*faixa+.12*larga);
    n.y+=.16*estria;
    rough=.135+.24*estria;
    alb*=vec3(.98,1.,1.025)*(1.+.47*estria);
   }else{
    rough=.29+.4*(rough-.36);
    n.y+=.075*risco+.045*faixa+.032*larga;rough+=.12*risco+.08*faixa+.065*larga;
   }
  }
  float passada=max(largura.x,largura.y);
  if(vM==${M.wall}||vM==${M.paint}){ // tinta: casca de laranja do rolo na parede, mais lisa na laca dos móveis
   bool rolo=vM==${M.wall};float some=1.-smoothstep(.0012,.004,passada);vec2 q=vUV*(rolo?170.:240.),g=mat2(.8,.6,-.6,.8)*q*1.37; // duas camadas giradas escondem a grade do ruído
   vec2 casca=(vec2(vn(q)+vn(g),vn(q+vec2(19.,7.))+vn(g+vec2(5.,23.)))*.5-.5)*some;
   n+=casca*(rolo?.11:.04);rough+=casca.x*(rolo?.1:.09);
  }
  float mancha=lum(ta.rgb)-.5;
  if(vM==${M.stone}){
   // Grãos minerais em duas escalas, filtrados pela área de cada pixel.
   float veio=smoothstep(.025,.13,abs(mancha));
   float grao=(vn(vUV*330.)-.5)*(1.-smoothstep(.001,.003,passada));
   float cristal=(vn(vUV*950.+17.)-.5)*(1.-smoothstep(.00035,.0011,passada));
   float mineral=grao+.65*cristal;
   alb*=clamp(1.+1.35*mancha+.22*mineral,.74,1.16);
   rough=clamp(.19+.14*veio+.08*mineral,.12,.38);
   n*=.45;
   lustro=vec2((1.-.62*veio)*(1.-gap),.85+.65*veio);
  }
  if(vM==${M.tileWall}){ // pedra polida: os veios são mais escuros, porosos e perdem brilho
   float veio=smoothstep(.015,.11,abs(mancha));
   alb*=clamp(1.+mancha*1.3,.66,1.15);rough+=.24*veio;lustro=vec2((1.-.75*veio)*(1.-gap),.6);
  }
  if(vM==${M.tileFloor}||vM==${M.tileDeck})alb*=clamp(1.+mancha*1.1,.62,1.2); // porcelanato: só as manchas do desenho, a superfície é fechada
  if(vM==${M.concrete}){ // cimento: poros abertos, escuros e foscos; o selador assenta mais nas manchas claras
   // bolhas de ar: raras, em grupos e mais nas manchas escuras; quase todas miúdas, poucas de 3 a 4 mm, de contorno torto
   vec2 pc=vUV*62.+1.1*vec2(vn(vUV*21.),vn(vUV*21.+17.)),pi=floor(pc),pd=fract(pc)-.5-(vec2(h21(pi+7.),h21(pi+13.))-.5)*.72;
   float acaso=h21(pi+3.),grupo=smoothstep(.5,.85,vn(vUV*5.5+9.)-mancha*1.5),tam=h21(pi+29.),raio=.022+.1*tam*tam*tam*tam,borda=.018+passada*62.;
   float d=length(pd*vec2(1.,.75+.5*h21(pi+41.)))+(vn(vUV*900.)-.5)*raio*.7;
   float poro=step(1.-.04-.4*grupo,acaso)*smoothstep(raio+borda,raio-borda*.5,d)*(.45+.55*h21(pi+53.))*(1.-smoothstep(.001,.003,passada));
   rough=min(1.,clamp(rough-.34-mancha*1.6,.26,.9)+.25*poro);lustro=vec2(smoothstep(-.09,.03,mancha)*(1.-poro),1.7);
   alb*=clamp(1.+mancha*2.4,.62,1.2)*(1.-.38*poro);
  }
  if(vM==${M.subway})n+=(vec2(vn(uv*13.),vn(uv*13.+31.))-.5)*.022*(1.-gap); // esmalte: ondula de leve
  n+=inclina;
  if(madeira)n*=.76*(1.-gap);
  if(sp==${SP.FLOOR}){N=normalize(Ng+vec3(n.x-gN.x,0.,n.y-gN.y));}else if(sp==${SP.TILE})N=normalize(Ng+(T*(n.x-gN.x)+Bt*(n.y-gN.y))*m);else N=normalize(Ng+(T*n.x+Bt*n.y)*m);}` : `if(sp==${SP.FLOOR})N=normalize(Ng-vec3(gN.x,0.,gN.y));`}
 float metal=A.w;${casa.camadas.length ? 'if(modelo)metal=MO[vG];' : ''}if(sp==${SP.MIRROR}){alb=vec3(.88,.91,.9);rough=.05;metal=1.;} // sem o espelho de verdade, reflete a sonda do cômodo
 float dk=A.z>.3&&A.z<.78&&B.w==0.${casa.camadas.length ? '&&!modelo' : ''}?smoothstep(.075,.02,lum(alb)):0.;rough=mix(rough,min(rough,.5),dk);alb+=.014*dk; // tinta preta tem um brilho largo e fraco: sem ele torneira e perfis viram silhueta
 // O polarizador escurece o painel, mas o vidro continua refletindo com a TV ligada.
 if(sp==${SP.TV}){rough=.072;alb*=.22;}
 if(vM==${M.metal})rough=clamp(rough*.68,.135,.32);
 vec3 dN=fwidth(Ng);rough=sqrt(clamp(rough*rough+min(dot(dN,dN)*.5,.18),0.,1.));
 ${q.bumps ? 'if(espalha>0.)rough=sqrt(sqrt(min(rough*rough*rough*rough+2.*espalha,1.)));' : ''}
 float NV=max(dot(N,V),.02);
 vec3 L=texture(uSum,vLM).rgb;if(uTVG.x>0.)L+=texture(uLM,vec3(vLM,${casa.layers - 1}.)).rgb*uTVG;
 // Reforça só a parcela da luminária que alcançou o receptor no cálculo.
 // A abertura vista da lâmpada delimita o facho. A transição angular
 // acompanha o tamanho aparente do bulbo, sem clarear o cômodo inteiro.
 if(uCupula && abs(Ng.y)<.25 && metal<.1 && sp!=${SP.SHADE}){
  vec3 reforco=vec3(0.);
  ${casa.lights.filter(l=>l.shade).map(l=>`
  if(uCamadaCupula[${l.g}]>=0 && uPotencia[${l.g}].g>0.){
   vec3 d=vP-vec3(${l.p.map(v=>v.toFixed(7)).join(',')});
   vec2 abertura=d.y>0.?vec2(${l.shade.r1.toFixed(7)},${(l.shade.y1-l.p[1]).toFixed(7)}):vec2(${l.shade.r0.toFixed(7)},${(l.p[1]-l.shade.y0).toFixed(7)});
   float altura=max(abs(d.y),.001);
   float largura=${l.r.toFixed(7)}*2.5;
   float feixe=1.-smoothstep(abertura.x-largura,abertura.x+largura,length(d.xz)*abertura.y/altura);
   float peso=(.13+.54*feixe)*(1.-smoothstep(.32,1.22,length(d)));
   vec3 parcela=textureLod(uLM,vec3(vLM,float(uCamadaCupula[${l.g}])),0.).rgb*uPotencia[${l.g}];
   reforco=max(reforco,parcela*peso);
  }`).join('')}
  L+=reforco*uCargaCupula*(1.-smoothstep(.08,.25,abs(Ng.y)));
 }
 // relevo fino reage à direção da luz usando a sonda da sala
 vec2 cq=(vP.xz-uConR.xy)*uConR.zw,cx=dFdx(cq),cy=dFdy(cq);if(Ng.y>.9&&vP.y<(B.w>.3?.036:.002))L*=1.-.8*textureGrad(uCon,cq,cx,cy).r; // pés finos: a luz calculada não tem pontos para eles
 vec3 eg=textureLod(uEnv,Ng,5.).rgb;float le=lum(eg)+1e-5,occ=clamp(lum(L)/le,0.,1.);${q.bumps ? 'vec3 en=textureLod(uEnv,N,5.).rgb;L*=clamp(pow((lum(en)+1e-5)/le,1.25),.55,1.6);' : ''}
 L+=vec3(1.,1.13,1.35)*1.6e-3*(.75+.25*N.y); // resto de luz a que o olho se acostuma: com tudo apagado ainda dá para se orientar
 float sombraLocal=0.;
 vec2 oclusao=vec2(0.);
 float sv=uSunC.x>0.?sunVis(Ng):0.;vec3 sunL=vec3(0);float snl=max(dot(N,SD),0.);
 if(uDirecional){
  vec2 uvL=vec2(vLM.x,(vLM.y-uLMY.y)/uLMY.x);
  vec4 ceu=texture(uMomentos,vec3(uvL,0.)), lampadas=texture(uMomentos,vec3(uvL,1.));
  oclusao=vec2(ceu.a,lampadas.a);
  vec3 momento=mix(lampadas.rgb,ceu.rgb,uDia)*2.-1.;
  L*=clamp(1.+1.6*dot(momento,N-Ng),.72,1.28);
 }
 if(uHibrida){
  vec3 P=uCamera*(vP-uEye), normal=uCamera*Ng;
  vec3 rebatida;
  float ao=horizonte(P,normal,rebatida);
  vec3 direcao=sv>.001?SD:normalize(uFonte-vP);
  if(uNatural&&sv<=.001){
   // Estima a fonte dominante na superfície, sem depender de onde está a câmera.
   float melhor=0.;
   direcao=vec3(0.);
   for(int i=0;i<uTotalFontes;i++){
    vec3 delta=uFontes[i].xyz-vP;
    float d2=max(dot(delta,delta),.001);
    vec3 dir=delta*inversesqrt(d2);
    float energia=uFontes[i].w*max(0.,dot(Ng,dir))/d2;
    if(energia>melhor){melhor=energia;direcao=dir;}
   }
  }
  float perto=contato(P,normal,uCamera*direcao);
  if(uNatural){
   float abertura=smoothstep(.02,.78,occ);
   // As duas estimativas cobrem parte dos mesmos contatos. Conservar o máximo
   // mantém o contato fora da tela sem escurecer duas vezes as quinas.
   float curta=oclusao.x, ampla=max(0.,oclusao.y-curta);
   float volume=.78*curta+.40*ampla;
   float detalhe=max(max(.76*ao,.34*perto),volume);
   sombraLocal=min(.57,detalhe)*mix(.40,1.,abertura);
   // Compensa a oclusão com luz difusa de vizinhos. Limita o ganho por
   // canal para não espalhar o brilho solar ou colorir uma parede inteira.
   vec3 limite=.6*L+.025*eg;
   vec3 vizinha=min(rebatida,limite);
   // Uma superfície aberta recebe mais luz rebatida que uma cavidade.
   float acesso=1.-smoothstep(.06,.60,oclusao.y);
   float difusa=mix(.08,.16,1.-uDia)*acesso*(1.-smoothstep(.18,1.1,lum(L)*uExp));
   L=L*(1.+difusa-sombraLocal)+vizinha*(.13+.28*ao);
   sv*=1.-.83*perto;
  }else{
   float detalhe=max(.54*ao,.27*perto)*smoothstep(.08,.85,occ);
   L*=1.-min(.42,detalhe);
   sv*=1.-.7*perto;
  }
 }
 if(sv>0.&&dot(Ng,SD)<=0.){ // só material fino chega aqui: o que atravessa sai com a cor dele, e sem brilho direto
  vec3 filtro=mix(vec3(1),alb/max(max(alb.r,max(alb.g,alb.b)),1e-3),.5);L+=uSunC*sv*transmissao*filtro/3.14159;sv=0.;} // .39 = .28/.72, a mesma proporção do bake
 if(sv>0.){float r=clamp(snl/max(dot(Ng,SD),.08),.3,1.7);sunL=uSunC*sv*r;L+=sunL/3.14159;}
 if(uGravarDifusa){oC=vec4(alb*L*(1.-metal),1.);return;}
 vec3 F0=mix(vec3(.04),alb,metal)+.04*dk;vec3 R=reflect(-V,N);R=mix(R,N,rough*rough*.5);
 vec3 env=textureLod(uEnv,boxDir(vP,R),rough*5.).rgb*mix(1.,occ,.85-.45*dk);
 // Inox escovado: alarga o reflexo na direção perpendicular às estrias.
 if(inox){
  vec3 eixo=escova*(semipolido?.07:.28);
  vec3 lados=textureLod(uEnv,boxDir(vP,R+eixo),rough*5.).rgb+textureLod(uEnv,boxDir(vP,R-eixo),rough*5.).rgb;
  env=mix(env,lados*.5*mix(1.,occ,.85-.45*dk),.62);
 }
 // A sonda distante não capta a iluminação de perto sob os armários.
 // A luz local entra na parcela larga do reflexo, tingida pelo metal em FE.
 if(inox||vM==${M.metal}||vM==${M.escovado}||vM==${M.cromo}){
  // A projeção na caixa do cômodo comprime o reflexo junto à parede.
  // Recupera parte da variação angular da sonda, em especial nas curvas.
  vec3 angular=textureLod(uEnv,R,rough*4.).rgb*sqrt(occ);
  env=mix(env,angular,inox?.36:.28);
  float larga=clamp(rough*rough*2.5,.025,.32);
  env=mix(env,L,larga);
 }
 // O inox semipolido conserva o contorno refletido e parte da cor da luz local.
 if(semipolido){
  vec3 retorno=mix(textureLod(uEnv,R,rough*3.6).rgb,env,.58);
  vec3 neutro=mix(vec3(lum(retorno)),retorno,.52);
  float luz=lum(L),local=sqrt(max(luz,.00001)/max(le,.0001));
  env=neutro*clamp(local,.83,1.9)*1.13+mix(vec3(luz),L,.52)*.08;
  env*=mix(1.,.67,smoothstep(.15,.8,luz*uExp));
  F0=vec3(.57,.58,.59)*clamp(alb/.60,.6,1.25);
 }
 if(sp==${SP.TV}){
  vec3 vidro=textureLod(uEnv,boxDir(vP,reflect(-V,Ng)),.12).rgb;
  env=mix(env,vidro*sqrt(occ),.78);
  F0=vec3(.037,.041,.046);
 }
 vec4 r4=rough*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04);float a4=min(r4.x*r4.x,exp2(-9.28*NV))*r4.x+r4.y;vec2 ab=vec2(-1.04,1.04)*a4+r4.zw;vec3 FE=F0*ab.x+ab.y;
 env*=1.-sombraLocal*rough*.56;
 vec3 c=alb*L*(1.-metal)*(1.-FE)+env*FE;
 if(sv>0.){vec3 H=normalize(V+SD);float a=rough*rough,a2=a*a,nh=max(dot(N,H),0.),d=nh*nh*(a2-1.)+1.;float D=a2/(3.14159*d*d),k=a*.5,vv=.25/((NV*(1.-k)+k)*(snl*(1.-k)+k));c+=sunL*(F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.))*min(D*vv,20.);}
 if(madeira){
  float verniz=(1.-gap)*(.023+.19*pow(1.-NV,5.));
  vec3 polido=textureLod(uEnv,boxDir(vP,reflect(-V,Ng)),1.25).rgb;
  c=mix(c,polido*occ,verniz);
 }
 if(lustro.x>0.)c=mix(c,textureLod(uEnv,boxDir(vP,reflect(-V,N)),lustro.y).rgb*occ,lustro.x*(.03+.5*pow(1.-NV,4.)));
 // Fibras vistas de raspão recebem parte da cor da luz, inclusive nos tecidos escuros.
 if(B.w>0.)c+=mix(alb,sqrt(alb),.42)*L*B.w*pow(1.-NV,2.5)*2.1*(1.-.58*faixa+peloToalha);
 if(sp==${SP.EMIT}||sp==${SP.SHADE}){
  vec3 e=uE[B.z<0.?0:vG];
  if(sp==${SP.SHADE}){
   // Duas cúpulas podem compartilhar o interruptor. Só a lâmpada interna
   // ilumina o tecido por trás. A luz externa já entra pelo atlas.
   vec3 raio=vec3(0.);
   float d2=1e8, potencia=0.;
   ${casa.lights.filter(l=>l.shade).map(l=>`
   if(uCupula && vG==${l.g}){
    vec3 d=vP-vec3(${l.p.map(v=>v.toFixed(7)).join(',')});
    if(dot(d,d)<d2){raio=d;d2=dot(d,d);potencia=${(l.k??1).toFixed(7)};}
   }`).join('')}
   if(potencia>0.){
    // Transmissão difusa de 35% e emissão do tecido conforme a referência.
    // O cosseno e o inverso da distância ao quadrado dão o perfil vertical.
    d2=max(d2,.001);
    float incid=abs(dot(Ng,raio))*inversesqrt(d2);
    vec3 transmitida=uPotencia[vG]*(.35*potencia*incid/(3.14159*d2));
    // A trama filtra a emissão, com menos pigmento na luz transmitida.
    c+=transmitida*sqrt(vT.rgb)*ta.rgb*2.;
    e=.16*e;
   }else e*=.62+.6*exp(-pow((vT.a-.42)*2.4,2.));
  }
  c+=e*vT.rgb*ta.rgb*2.;
 }
 if(sp==${SP.TV}){if(uE[vG].x>0.)c+=tvPic(vUV,uTime+float(vG)*31.)*uE[vG];}
 oC=vec4(enc(c),1);}`;

// Com vários sóis há sol baixo, que passaria por baixo da parede: a base dela desce 10 cm, só no mapa de sombra
export const DEPTH_VS = (desce) => `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP${desce ? '-vec3(0,step(aP.y,.0005)*.1,0)' : ''},1);}`;
export const DEPTH_FS = `#version 300 es
precision mediump float;void main(){}`;

// mapa de contato: cada cômodo visto de baixo para cima, uma vez. Vermelho: quão perto do chão está o que fica em cima
export const CON_VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=4) in uvec2 aM;layout(location=5) in vec4 aT;uniform vec4 uR;out float vY;flat out int vM,vB;void main(){vY=aP.y;vB=aT.a>.5?1:0;vM=int(aM.x);gl_Position=vec4((aP.xz-uR.xy)*uR.zw*2.-1.,(aP.y+.01)/.3-1.,1);}`;
export const CON_FS = `#version 300 es
precision highp float;in float vY;flat in int vM,vB;out vec4 oC; // por dentro do sólido (o pé sem tampa embaixo), conta como encostado se a peça chega ao chão (vB); tapetes recebem a sombra, não a fazem
const float SH[${MATS.length}]=float[](${MATS.map((m) => f(m.sheen)).join(',')});const bool FO[${MATS.length}]=bool[](${MATS.map((m) => !!m.two).join(',')}); // FO: folha de um lado só, sem lado de dentro
void main(){bool dentro=!gl_FrontFacing&&!FO[vM];if(vY<.036&&(!gl_FrontFacing||SH[vM]>.3))discard;
 gl_FragDepth=gl_FragCoord.z+(gl_FrontFacing?0.:.002); // na silhueta as duas faces empatam, e quem ganha é a de baixo
 oC=vec4(dentro&&vB==1?1.:exp(-max(vY-.006,0.)/.03));}`;
export const CON_BLUR = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;uniform sampler2D uT;uniform vec2 uS;
void main(){float m=0.; // lê a média de 2 × 2 pontos, que é um ponto do resultado: fresta de um ponto só, entre duas chapas, não é pé
 for(int i=0;i<128;i++){float r=sqrt((float(i)+.5)/128.),a=float(i)*2.399963;m=max(m,smoothstep(.12,.5,textureLod(uT,vUV+vec2(cos(a),sin(a))*r*uS,1.).r)*pow(1.-r,3.));}oC=vec4(m);}`;

export const SKY_VS = `#version 300 es
out vec2 vN;void main(){vN=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(vN,1,1);}`;
export const GLASS_VS = `#version 300 es
uniform mat4 uVP;uniform vec4 uQ;uniform vec2 uC;out vec3 vP;void main(){vec2 q=mix(uQ.xz,uQ.yw,vec2(gl_VertexID&1,gl_VertexID>>1));vP=uC.y<.5?vec3(uC.x,q.y,q.x):vec3(q.x,q.y,uC.x);gl_Position=uVP*vec4(vP,1);}`;
// vidro: reflexo das duas faces por ângulo, tom esverdeado que cresce com o caminho dentro da chapa e filete claro na borda
export const GLASS_FS = `#version 300 es
precision highp float;in vec3 vP;out vec4 oC;uniform highp vec4 uQ;uniform vec2 uC;uniform float uK;${ENV}${OUTPUT}
uniform sampler2D uPlano,uFundo;
uniform vec2 uRes;
uniform float uPeso;
uniform int uLinear,uRefrata;
void main(){vec3 V=normalize(uEye-vP),N=uC.y<.5?vec3(1,0,0):vec3(0,0,1);if(dot(N,V)<0.)N=-N;float c=dot(N,V),f=.04+.96*pow(1.-c,5.),F=2.*f/(1.+f),k=uK*(.6+.4/max(c,.25));
 vec3 p=clamp(vP+N*.06,uB0+.02,uB1-.02),d=boxDir(p,reflect(-V,N)),r=textureLod(uEnv,d,.8).rgb,g=textureLod(uEnv,-V,5.).rgb;
 vec2 q=uC.y<.5?vP.zy:vP.xy,e=min(q-uQ.xz,uQ.yw-q);float w=length(fwidth(q))+1e-5,b=(1.-smoothstep(.004,.004+w,min(e.x,e.y)))*min(1.,.005/w)*.55;
 if(uLinear==0){oC=vec4(enc(r)*F+enc(g*vec3(.3,.46,.38))*k*(1.-F),F+k*(1.-F));return;}
 vec2 uv=gl_FragCoord.xy/uRes;
 if(uPeso>0.)r=mix(r,dec(texture(uPlano,uv).rgb)/uExp,uPeso);
 // Deslocamento subpixel na direção da normal projetada, nulo de frente e nas bordas.
 vec2 incl=vec2(dFdx(c),dFdy(c));
 float margem=smoothstep(0.,2.*w,min(e.x,e.y));
 if(uRefrata==1)uv+=incl/max(length(incl),1e-6)*(.85*(1.-c)*margem)/uRes;
 vec3 fundo=dec(texture(uFundo,uv).rgb)/uExp;
 vec3 transmissao=exp(-k*vec3(1.5,.52,.92));
 vec3 cor=mix(fundo*transmissao,r,F);
 oC=vec4(enc(mix(cor,g*vec3(.62,.95,.8),b*.42)),1.);}`;

// vidro curvo, como o dos carros: a película escurece o que está atrás, e o reflexo cresce de raspão
export const CURVO_VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=3) in vec3 aN;layout(location=5) in vec4 aT;uniform mat4 uVP;out vec3 vP;out vec3 vN;out float vK;void main(){vP=aP;vN=aN;vK=aT.r*aT.r;gl_Position=uVP*vec4(aP,1);}`;
export const CURVO_FS = `#version 300 es
precision highp float;in vec3 vP;in vec3 vN;in float vK;out vec4 oC;${ENV}${OUTPUT}
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);float c=max(dot(N,V),.02),f=.04+.96*pow(1.-c,5.),F=2.*f/(1.+f);
 vec3 r=textureLod(uEnv,boxDir(vP,reflect(-V,N)),.9).rgb;float k=1.-pow(1.-vK,.55+.45/max(c,.3));
 oC=vec4(enc(r)*F,F+k*(1.-F));}`;

// soma as camadas de luz em uma só textura; só roda quando alguma luz muda (a TV pisca, então fica à parte)
export const SUM_FS = (layers) => `#version 300 es
precision highp float;precision highp sampler2DArray;out vec4 oC;uniform sampler2DArray uLM;uniform vec3 uG[${layers}];uniform vec3 uAvg;uniform float uK; // uAvg: luz média, usada até o cômodo carregar
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=vec3(0);for(int g=0;g<${layers - 1};g++)if(uG[g].x>0.)c+=texelFetch(uLM,ivec3(p,g),0).rgb*uG[g];oC=vec4(mix(uAvg,c,uK),1);}`;

// pré-filtragem GGX da sonda
export const FILTER_FS = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;uniform samplerCube uSrc;uniform int uFace;uniform float uR;uniform float uSz;
void main(){vec2 p=vUV*2.-1.;vec3 N;if(uFace==0)N=vec3(1,-p.y,-p.x);else if(uFace==1)N=vec3(-1,-p.y,p.x);else if(uFace==2)N=vec3(p.x,1,p.y);else if(uFace==3)N=vec3(p.x,-1,-p.y);else if(uFace==4)N=vec3(p.x,-p.y,1);else N=vec3(-p.x,-p.y,-1);
 N=normalize(N);if(uR<.01){oC=vec4(textureLod(uSrc,N,0.).rgb,1);return;}
 vec3 T=normalize(cross(abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0),N)),B=cross(N,T);vec3 s=vec3(0);float w=0.,a=uR*uR;const int K=40;
 for(int i=0;i<K;i++){float u=(float(i)+.5)/float(K),v=fract(float(i)*.61803399)*6.2831853;float c=uR>.99?sqrt(1.-u*.98):sqrt((1.-u)/(1.+(a*a-1.)*u)),n=sqrt(1.-c*c);
  vec3 H=T*(cos(v)*n)+B*(sin(v)*n)+N*c,L;float nl,pdf;
  if(uR>.99){L=H;nl=1.;pdf=c/3.1416;}else{L=2.*c*H-N;nl=dot(N,L);if(nl<=0.)continue;float d=c*c*(a*a-1.)+1.;pdf=a*a/(3.1416*d*d)*.25;}
  float lod=max(0.,.5*log2(6.*uSz*uSz/(12.566*float(K)*max(pdf,1e-4)))-.0+.8);s+=min(textureLod(uSrc,L,lod).rgb,vec3(12))*nl;w+=nl;}
 oC=vec4(s/w,1);}`;

export const DOWN_FS = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;uniform sampler2D uT;uniform vec2 uPx;uniform int uFirst;
vec3 s(vec2 o){vec3 c=texture(uT,vUV+o*uPx).rgb;if(uFirst==1){c*=c;}if(uFirst==1)c=min(c/max(1.-max(c.r,max(c.g,c.b)),.004),vec3(40));return c;}
void main(){oC=vec4((s(vec2(0))*4.+s(vec2(-1))+s(vec2(1))+s(vec2(-1,1))+s(vec2(1,-1)))/8.,1);}`;
export const UP_FS = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;uniform sampler2D uT;uniform vec2 uPx;
void main(){vec3 c=vec3(0);c+=texture(uT,vUV+vec2(-2,0)*uPx).rgb+texture(uT,vUV+vec2(2,0)*uPx).rgb+texture(uT,vUV+vec2(0,2)*uPx).rgb+texture(uT,vUV+vec2(0,-2)*uPx).rgb;
 c+=2.*(texture(uT,vUV+vec2(-1,1)*uPx).rgb+texture(uT,vUV+vec2(1,1)*uPx).rgb+texture(uT,vUV+vec2(1,-1)*uPx).rgb+texture(uT,vUV+vec2(-1,-1)*uPx).rgb);oC=vec4(c/12.,1);}`;
export const LUM_FS = `#version 300 es
precision highp float;out vec4 oC;uniform sampler2D uT;
void main(){float s=0.,w=0.;for(int y=0;y<12;y++)for(int x=0;x<16;x++){vec2 p=(vec2(x,y)+.5)/vec2(16,12);float k=1.-.6*length(p-.5);s+=k*log(dot(texture(uT,p).rgb,vec3(.2126,.7152,.0722))+1e-3);w+=k;}oC=vec4(exp(s/w));}`;
// Antialiasing temporal. Cada quadro é desenhado com um desvio menor que um pixel e somado aos anteriores,
// levados para a posição de agora pela profundidade. A cor antiga só vale perto do que a vizinhança mostra hoje: é isso que evita rastros.
// Trabalha na cor codificada por enc(), em que um reflexo forte não domina a média.
export const TAA_FS = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 vUV;out vec4 oC;
uniform sampler2D uT,uH,uZ,uZe;uniform mat4 uInv,uVPn,uVPa,uInvE,uVPnE,uVPaE;uniform vec2 uPx; // E: a cena vista pelo espelho
uniform float uPeso,uFolga,uGanho; // parte do quadro novo; folga da cor antiga, em desvios; exposição de agora sobre a anterior
vec3 ycocg(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),-.25*c.r+.5*c.g-.25*c.b);}
vec3 rgb(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
// Catmull-Rom em cinco leituras: a bilinear borraria um pouco mais a cada quadro
vec3 historico(vec2 uv){
 vec2 p=uv/uPx,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),m=w1+w2;
 vec2 a=(c-1.)*uPx,b=(c+w2/m)*uPx,d=(c+2.)*uPx;
 vec4 s=vec4(textureLod(uH,b,0.).rgb,1.)*m.x*m.y
  +vec4(textureLod(uH,vec2(b.x,a.y),0.).rgb,1.)*m.x*w0.y+vec4(textureLod(uH,vec2(b.x,d.y),0.).rgb,1.)*m.x*w3.y
  +vec4(textureLod(uH,vec2(a.x,b.y),0.).rgb,1.)*w0.x*m.y+vec4(textureLod(uH,vec2(d.x,b.y),0.).rgb,1.)*w3.x*m.y;
 vec3 v=clamp(s.rgb/s.a,0.,.998);if(abs(uGanho-1.)<1e-4)return v;
 v*=v;v=v/(1.-max(v.r,max(v.g,v.b)))*uGanho;return sqrt(v/(1.+max(v.r,max(v.g,v.b))));}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),fim=textureSize(uT,0)-1;vec4 ponto=texelFetch(uT,p,0);vec3 cor=ponto.rgb;oC=vec4(cor,1);if(uPeso>=1.)return;
 vec3 m=vec3(0),q=vec3(0);float z=1.;vec2 perto=vec2(0);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=clamp(p+ivec2(x,y),ivec2(0),fim);vec3 v=ycocg(texelFetch(uT,k,0).rgb);m+=v;q+=v*v;float d=texelFetch(uZ,k,0).r;if(d<z){z=d;perto=vec2(x,y);}}
 // o movimento é o do ponto mais próximo ao redor: a borda do móvel anda com o móvel, e não com o fundo
 bool espelho=ponto.a<.5;vec4 P=espelho?uInvE*vec4(vUV*2.-1.,textureLod(uZe,vUV,0.).r*2.-1.,1):uInv*vec4((vUV+perto*uPx)*2.-1.,z*2.-1.,1);P/=P.w;
 vec4 a=(espelho?uVPnE:uVPn)*P,b=(espelho?uVPaE:uVPa)*P;vec2 uv=vUV+.5*(b.xy/b.w-a.xy/a.w);
 if(b.w<=0.||any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return;
 m/=9.;vec3 e=sqrt(max(q/9.-m*m,0.))*uFolga+.002,d=ycocg(historico(uv))-m,u=abs(d/e);
 oC=vec4(max(rgb(mix(m+d/max(1.,max(u.x,max(u.y,u.z))),ycocg(cor),uPeso)),0.),1);}`;
// ajustes da imagem final. branco: quanto a câmera se adapta à cor da luz do cômodo (0 = nada, 1 = branco puro)
export const IMAGEM = { branco: 0.5, contraste: 1.06, saturacao: 1.05 };
// Apenas na saída da imagem. Não altera a luminância usada na adaptação da câmera.
export const TRATAMENTO_PADRAO = 'aces';
export const TRATAMENTOS = Object.freeze(['atual', 'agx', 'aces']);
/*
 * AgX de Troy Sobotka. Matrizes e aproximação da curva adaptadas da implementação
 * https://github.com/mrdoob/three.js/blob/dev/src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js
 * The MIT License
 * Copyright © 2010-2026 three.js authors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
export const POST_FS = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;uniform sampler2D uT,uBl,uLoc;uniform float uSeed;uniform float uAsp;uniform vec3 uWB;
uniform int uTratamento;uniform float uNitidez,uVinheta;uniform vec2 uPx;
const vec3 pesosY = vec3(.2126,.7152,.0722);
vec3 agx(vec3 rgb) {
 // sRGB linear para Rec.2020, compressão de gama e distribuição em 16,5 pontos.
 const mat3 rec2020 = mat3(.6274,.0691,.0164, .3293,.9195,.0880, .0433,.0113,.8956);
 const mat3 entrada = mat3(.856627,.137319,.111898, .095121,.761242,.076799, .048252,.101439,.811302);
 const mat3 saida = mat3(1.127101,-.141330,-.141330, -.110607,1.157824,-.110607, -.016494,-.016494,1.251936);
 const mat3 srgb = mat3(1.6605,-.1246,-.0182, -.5876,1.1329,-.1006, -.0728,-.0083,1.1187);
 vec3 ev = log2(max(entrada*rec2020*rgb, vec3(1e-10)));
 vec3 x = clamp((ev+12.47393)/16.5, 0., 1.);
 vec3 sigmoide = (((((15.5*x-40.14)*x+31.96)*x-6.868)*x+.4298)*x+.1191)*x-.00232;
 // Voltar ao espaço linear antes da conversão sRGB compartilhada no final.
 return srgb*pow(max(saida*sigmoide,vec3(0.)),vec3(2.2));
}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
// Nitidez que se adapta ao contraste (método CAS, da AMD): realça o detalhe fraco e poupa a borda forte, para não criar halo.
// O resultado nunca passa dos valores vizinhos.
vec3 nitida(vec3 c){if(uNitidez<=0.)return c;
 vec3 a=texture(uT,vUV+vec2(0,uPx.y)).rgb,b=texture(uT,vUV-vec2(0,uPx.y)).rgb,d=texture(uT,vUV+vec2(uPx.x,0)).rgb,e=texture(uT,vUV-vec2(uPx.x,0)).rgb;
 vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
 float w=-uNitidez*sqrt(clamp(min(lo.g,1.-hi.g)/max(hi.g,1e-3),0.,1.));
 return clamp((c+(a+b+d+e)*w)/(1.+4.*w),lo,hi);}
void main(){vec3 c=nitida(texture(uT,vUV).rgb);c*=c;c/=max(1.-max(c.r,max(c.g,c.b)),.004);c=mix(c,texture(uBl,vUV).rgb,.055);
 vec2 q=(vUV-.5)*vec2(uAsp,1);c*=1.-uVinheta*smoothstep(.25,1.15,length(q));
 float l=dot(texture(uLoc,vUV).rgb,vec3(.236,.795,.08));c*=pow(1.+l*l*l,-.24); // a região clara desce inteira, como em uma foto bem exposta: as dobras dentro dela mantêm o contraste
 if(uTratamento==0){
  // Referência preservada para comparar a mesma entrada HDR.
 c=aces(c*uWB*1.42);
 float y=dot(c,vec3(.2126,.7152,.0722)),g=y>1e-4?.18*pow(y/.18,${IMAGEM.contraste.toFixed(3)})/y:1.;
 c=clamp(mix(vec3(y),c,${IMAGEM.saturacao.toFixed(3)})*mix(g,1.,smoothstep(.5,1.,y)),0.,1.); // os claros ficam fora do contraste
 }else{
  vec3 rgb=c*uWB*1.42;
  if(uTratamento==1){
   c=agx(rgb);
  }else{
   // ACES para interiores: abrir as sombras e comprimir suavemente os
   // claros antes da curva. O mesmo fator nos três canais mantém o matiz.
   float intensidade=dot(rgb,pesosY);
   float ganho=1.+.2*exp(-intensidade*6.);
   float ombro=pow(1.+.15*intensidade,.39);
   c=min(aces(rgb*(ganho/ombro))*1.04,1.); // a curva sozinha para antes do branco: o ganho leva sol e lâmpadas até lá
   float y=dot(c,pesosY);
   c=mix(vec3(y),c,1.+.13*(1.-smoothstep(.35,.86,y)));
  }
  c=clamp(c,0.,1.);
 }
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));float n=h(gl_FragCoord.xy+uSeed)+h(gl_FragCoord.yx+uSeed+7.)-1.;c+=n*(1.6/255.);oC=vec4(c,1);}`;
