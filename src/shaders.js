import { MATS, SP } from './materials.js';
import { comFoto } from './textures.js';
const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };
const vec = (a) => `vec${a.length}(${a.map(f).join(',')})`;

const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

// ---------------------------------------------------------------- vista da janela
export const OUTSIDE = `${NOISE}
uniform vec3 uMode; // dia, entardecer, noite
vec3 facade(vec2 p,float id,float aa,vec3 base){ // p em "andares"
 vec2 c=fract(p),i=floor(p);float w=smoothstep(.18-aa,.18+aa,c.x)*smoothstep(.82+aa,.82-aa,c.x)*smoothstep(.25-aa,.25+aa,c.y)*smoothstep(.8+aa,.8-aa,c.y);
 w*=1.-smoothstep(.35,.8,aa);float r=h21(i+id*91.);
 vec3 day=mix(base,vec3(.2,.27,.34)*(.6+.9*r),w*.75);
 vec3 dusk=mix(base*vec3(1.1,.62,.42),r>.62?vec3(1.5,.85,.4):vec3(.28,.2,.2),w*.8)*.6;
 vec3 night=base*vec3(.012,.014,.022)+w*step(.68,r)*mix(vec3(.55,.33,.13),vec3(.4,.42,.45),step(.93,r))*.5*(.4+r);
 return day*uMode.x+dusk*uMode.y+night*uMode.z;}
vec3 outside(vec3 d){
 float el=d.y/max(length(d.xz),.05),az=atan(d.z,d.x);
 float up=clamp(el,0.,1.);
 vec3 day=mix(vec3(1.02,1.25,1.5),vec3(.2,.46,1.05),pow(up,.55));
 vec3 dusk=mix(vec3(2.1,.92,.36),vec3(.3,.32,.62),pow(up,.45));
 vec3 ngt=mix(vec3(.034,.03,.036),vec3(.005,.008,.02),pow(up,.4));
 vec2 cp=vec2(az*2.2,el*5.)/(1.+el*.8);float cl=smoothstep(.46,.82,fbm(cp*1.5+vec2(3.,1.)+.6*fbm(cp*2.)));cl*=smoothstep(0.02,.2,el);
 day=mix(day,vec3(1.6,1.6,1.62),cl*.7);dusk=mix(dusk,vec3(1.8,.75,.45)*(1.-.5*up),cl*.7);ngt+=cl*vec3(.012,.011,.013);
 vec2 st=vec2(az,el)*110.;float sr=h21(floor(st));ngt+=step(.988,sr)*smoothstep(.35,.0,length(fract(st)-.5))*(1.-cl)*smoothstep(.05,.3,el)*.35;
 vec3 c=day*uMode.x+dusk*uMode.y+ngt*uMode.z;
 vec3 haze=vec3(.86,1.02,1.18)*uMode.x+vec3(1.5,.75,.4)*uMode.y+vec3(.02,.02,.028)*uMode.z;
 float px=fwidth(el)+1e-4;
 float hl=.055+.05*fbm(vec2(az*3.+2.,1.))+.02*fbm(vec2(az*14.,3.));
 vec3 hill=mix(vec3(.16,.26,.2)*uMode.x+vec3(.2,.13,.14)*uMode.y+vec3(.006,.008,.012)*uMode.z,haze,.45);
 c=mix(c,hill,smoothstep(hl+px,hl-px,el));
 for(int L=0;L<3;L++){
  float fl=float(L),fr=mix(15.,6.5,fl*.5),x=az*fr+fl*3.7+20.,id=floor(x),fx=fract(x),r=h21(vec2(id,fl+5.)),r2=h21(vec2(id,fl+55.));
  float top=mix(.0,-.16,fl*.5)+mix(.13,.24,fl*.5)*r*r2*1.3-.02,wd=.06+.2*r2,e=px*fr;
  float m=smoothstep(wd-e,wd+e,fx)*smoothstep(1.-wd*.5+e,1.-wd*.5-e,fx)*smoothstep(top+px,top-px,el)*step(.22,r2+fl*.05);
  float fls=mix(95.,36.,fl*.5);vec3 b=mix(vec3(.72,.68,.62),mix(vec3(.62,.42,.32),vec3(.5,.56,.6),step(.5,r2)),r*.8);
  b*=.72+.28*smoothstep(.3,.7,fx);
  vec3 fc=facade(vec2((fx-wd)*fls/fr*1.05,(top-el)*fls),id+fl*31.,fwidth(el*fls)*.7,b);
  c=mix(c,mix(fc,haze*(.85*uMode.x+.7*uMode.y+uMode.z),mix(.36,.06,fl*.5)),m);}
 // chão da rua: gramado, calçada e asfalto vistos de cima
 if(el<-.2){vec2 g=vec2(cos(az),sin(az))/max(-el,.2)*14.;float n=fbm(g*1.7),n2=fbm(g*.35+9.);vec3 gr=mix(vec3(.05,.085,.03),vec3(.13,.17,.06),n)*(.7+.6*n2);float rd=abs(g.x-9.-1.2*sin(g.y*.12));vec3 as=vec3(.13,.13,.135)*(.85+.3*n);
  gr=mix(vec3(.42,.4,.37)*(.8+.3*n),gr,smoothstep(3.6,3.7,rd));gr=mix(as,gr,smoothstep(2.5,2.56,rd));gr=mix(gr,vec3(.55),step(rd,.07)*step(.5,fract(g.y*.3)));
  c=mix(c,gr*(uMode.x+vec3(.8,.5,.36)*uMode.y+vec3(.03,.032,.04)*uMode.z),smoothstep(-.6,-.72,el));}
 // copas das árvores: fileiras de trás para frente, cada copa clara em cima e escura embaixo
 float base=-.12;for(int L=0;L<15;L++){float k=float(L)/14.,sz=mix(.05,.34,k*k),fr=1./sz;base-=sz*.36;
  for(int s=0;s<2;s++){float x=az*fr+float(L)*7.31+float(s)*.5,id=floor(x),fx=(fract(x)-.5)*2.,r=h21(vec2(id,float(L*2+s)+9.)),r2=h21(vec2(id,float(L*2+s)+77.));
   vec2 q=vec2(fx*(.8+.35*r2)+.12*(r-.5),(el-base-sz*(r*.55-.25))/(sz*.6));float dd=length(q)+.42*(fbm(vec2(az*fr*4.+id*3.,el*fr*4.+r*9.))-.5);float m=smoothstep(.98,.86,dd);
   float tex=fbm(vec2(az*fr*13.+id,el*fr*15.)),big=fbm(vec2(az*fr*2.6+id*5.,el*fr*3.)),lf=vn(vec2(az*fr*70.,el*fr*80.)),lt=clamp(.4+.62*q.y+.25*q.x+.3*(big-.5),0.,1.)*(.35+.75*smoothstep(.2,.8,tex)+.4*(lf-.3)*k);
   vec3 g=mix(vec3(.02,.042,.018),mix(vec3(.12,.21,.06),vec3(.2,.235,.075),r2*r),lt);
   g=g*uMode.x*1.2+g*vec3(1.1,.55,.3)*uMode.y+g*vec3(.02,.03,.045)*uMode.z;g=mix(g,haze,.3*(1.-k)*(1.-k));c=mix(c,g,m);}}
 return c;}`;

// ---------------------------------------------------------------- programa principal
export const MAIN_VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec2 aUV;layout(location=2) in vec2 aLM;layout(location=3) in vec3 aN;layout(location=4) in uvec2 aM;layout(location=5) in vec4 aT; // aM: material e circuito de luz; aT: cor e altura relativa
uniform mat4 uVP;uniform vec2 uLMY;out vec3 vP;out vec3 vN;out vec2 vUV;out vec2 vLM;out vec4 vT;flat out int vM;flat out int vG;
void main(){vP=aP;vN=aN;vUV=aUV;vLM=vec2(aLM.x,aLM.y*uLMY.x+uLMY.y);vT=vec4(aT.rgb*aT.rgb,aT.a);vM=int(aM.x);vG=int(aM.y);gl_Position=uVP*vec4(aP,1);}`;

const ENV = `
uniform samplerCube uEnv;uniform vec3 uEye,uB0,uB1,uPR; // caixa e sonda do cômodo
vec3 boxDir(vec3 p,vec3 d){vec3 a=(uB1-p)/d,b=(uB0-p)/d,t=max(a,b);float k=max(min(min(t.x,t.y),t.z),.02);return p+d*k-uPR;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}`;
const OUTPUT = `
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
in vec3 vP;in vec3 vN;in vec2 vUV;in vec2 vLM;in vec4 vT;flat in int vM;flat in int vG;out vec4 oC;
uniform sampler2DArray uLM,uAlb,uNrm;uniform sampler2D uSum;uniform highp sampler2DArrayShadow uSun;uniform sampler2D uMir;uniform mat4 uSunM;uniform vec2 uRes;
uniform vec3 uSunC,uTVG;uniform vec2 uSunS;uniform float uSunL;uniform vec3 uE[${casa.grupos}];uniform float uTime;uniform int uMirOn;
${ENV}${OUTPUT}${NOISE}${TV_GLSL}
const vec4 MA[${MATS.length}]=vec4[](${MATS.map((m) => vec([m.layer, 1 / comFoto(m).tile, m.rough, m.metal])).join(',')});
const vec4 MB[${MATS.length}]=vec4[](${MATS.map((m) => vec([comFoto(m).nrm, m.special, m.emit, m.sheen])).join(',')});
const vec4 MC[${MATS.length}]=vec4[](${MATS.map((m) => vec(m.p)).join(',')});
const vec3 SD=${vec(casa.sunDir)};
const vec2 PD[12]=vec2[](vec2(-.326,-.406),vec2(-.84,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.48),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float sunVis(vec3 n){float c=dot(n,SD);if(c<=0.)return 0.;vec3 o=vP+n*(MB[vM].w>.2?.012:.004)+SD*.003;o.z=clamp(o.z,uB0.z+.012,uB1.z-.012);vec4 q=uSunM*vec4(o,1);vec3 s=q.xyz*.5+.5;
 if(any(lessThan(s.xy,vec2(0)))||any(greaterThan(s.xy,vec2(1))))return 0.;float a=0.;for(int i=0;i<${q.taps};i++)a+=texture(uSun,vec4(s.xy+${q.taps > 1 ? 'PD[i]*uSunS' : 'vec2(0)'},uSunL,s.z));return a/${q.taps}.*c;}
void main(){
 vec4 A=MA[vM],B=MB[vM];int sp=int(B.y+.5);vec3 V=normalize(uEye-vP),Ng=normalize(vN);
 if(sp==${SP.MIRROR}&&uMirOn==1){vec3 m=dec(texture(uMir,gl_FragCoord.xy/uRes).rgb)/uExp;oC=vec4(enc(m*vec3(.9,.93,.915)),1);return;}
 if(dot(Ng,V)<0.&&!gl_FrontFacing)Ng=-Ng;
 vec2 uv=vUV*A.y;vec3 tint=vT.rgb;float bevel=1.,layer=A.x,gap=0.;vec2 gN=vec2(0);vec2 dx=dFdx(uv),dy=dFdy(uv);
 if(sp==${SP.FLOOR}){ // réguas de madeira: cada uma com veio, tom e desgaste próprios
  const vec2 S=vec2(1.32,.192);vec2 p=vP.xz+7.;float row=floor(p.y/S.y);p.x+=h21(vec2(row,3.))*S.x;vec2 id=vec2(floor(p.x/S.x),row),l=vec2(p.x-id.x*S.x,p.y-row*S.y);
  float r=h21(id),r2=h21(id+37.);uv=(l+vec2(r*13.,r2*17.))*A.y;if(r2>.5)uv.x=-uv.x;
  vec2 e=min(l,S-l),w=max(fwidth(vP.xz),vec2(.0004));vec2 gp=smoothstep(vec2(.0009)+w,vec2(0),e)*min(vec2(1),.0022/w);gap=max(gp.x,gp.y);
  bevel=1.-.72*gap;gN=(smoothstep(vec2(.0045),vec2(.001),e)*sign(S*.5-l))*.22*smoothstep(.006,.001,max(w.x,w.y));tint*=mix(.76,1.2,r)*mix(vec3(1.04,.99,.92),vec3(.97,1.,1.06),r2);}
 if(sp==${SP.TILE}){ // cerâmica: rejunte rebaixado, tom e desenho próprios por peça
  vec4 t=MC[vM];vec2 S=t.xy,p=vUV;float row=floor(p.y/S.y);p.x+=fract(row*.5)*2.*t.z*S.x;vec2 id=vec2(floor(p.x/S.x),row),l=p-id*S;float r=h21(id+3.),r2=h21(id+41.);
  uv=(l+vec2(r*11.,r2*13.))*A.y;if(r>.5)uv=-uv;vec2 e=min(l,S-l),w=max(fwidth(vUV),vec2(.0003));vec2 gp=smoothstep(vec2(t.w)+w,vec2(t.w*.4),e)*min(vec2(1),t.w*2./w);gap=max(gp.x,gp.y);
  gN=(smoothstep(vec2(t.w*3.5),vec2(t.w),e)*sign(S*.5-l))*.3*smoothstep(.006,.001,max(w.x,w.y));tint*=mix(.94,1.05,r2);}
 vec4 ta=textureGrad(uAlb,vec3(uv,layer),dx,dy);vec3 alb=clamp(tint*ta.rgb*2.*bevel,0.,.92);float rough=clamp(A.z*ta.a*2.,.04,1.);
 if(sp==${SP.TILE}){alb=mix(alb,mix(vec3(.42,.41,.39),tint,.35)*.8,gap);rough=mix(max(rough,min(max(abs(gN.x),abs(gN.y))*2.2,.5)),.9,gap);}
 vec3 N=Ng;
 ${q.bumps ? `if(B.x>0.){vec3 px=dFdx(vP),py=dFdy(vP);vec2 ux=dFdx(vUV),uy=dFdy(vUV);vec3 a=cross(py,Ng),b=cross(Ng,px);vec3 T=a*ux.x+b*uy.x,Bt=a*ux.y+b*uy.y;float m=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-20));
  vec2 n=(textureGrad(uNrm,vec3(uv,layer),dx,dy).xy*2.-1.)*B.x*1.6;
  if(sp==${SP.FLOOR}){N=normalize(Ng+vec3(n.x-gN.x,0.,n.y-gN.y));}else if(sp==${SP.TILE})N=normalize(Ng+(T*(n.x-gN.x)+Bt*(n.y-gN.y))*m);else N=normalize(Ng+(T*n.x+Bt*n.y)*m);}` : `if(sp==${SP.FLOOR})N=normalize(Ng-vec3(gN.x,0.,gN.y));`}
 float metal=A.w;if(sp==${SP.MIRROR}){alb=vec3(.88,.91,.9);rough=.05;metal=1.;} // sem o espelho de verdade, reflete a sonda do cômodo
 vec3 dN=fwidth(Ng);rough=sqrt(clamp(rough*rough+min(dot(dN,dN)*.5,.18),0.,1.));
 float NV=max(dot(N,V),.02);
 vec3 L=texture(uSum,vLM).rgb;if(uTVG.x>0.)L+=texture(uLM,vec3(vLM,${casa.layers - 1}.)).rgb*uTVG;
 // relevo fino reage à direção da luz usando a sonda da sala
 vec3 eg=textureLod(uEnv,Ng,5.).rgb;float le=lum(eg)+1e-5,occ=clamp(lum(L)/le,0.,1.);${q.bumps ? 'vec3 en=textureLod(uEnv,N,5.).rgb;L*=clamp(pow((lum(en)+1e-5)/le,1.25),.55,1.6);' : ''}
 float sv=uSunC.x>0.?sunVis(Ng):0.;vec3 sunL=vec3(0);float snl=max(dot(N,SD),0.);
 if(sv>0.){float r=clamp(snl/max(dot(Ng,SD),.08),.3,1.7);sunL=uSunC*sv*r;L+=sunL/3.14159;}
 vec3 F0=mix(vec3(.04),alb,metal);vec3 R=reflect(-V,N);R=mix(R,N,rough*rough*.5);
 vec3 env=textureLod(uEnv,boxDir(vP,R),rough*5.).rgb*mix(1.,occ,.85);
 vec4 r4=rough*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04);float a4=min(r4.x*r4.x,exp2(-9.28*NV))*r4.x+r4.y;vec2 ab=vec2(-1.04,1.04)*a4+r4.zw;vec3 FE=F0*ab.x+ab.y;
 vec3 c=alb*L*(1.-metal)*(1.-FE)+env*FE;
 if(sv>0.){vec3 H=normalize(V+SD);float a=rough*rough,a2=a*a,nh=max(dot(N,H),0.),d=nh*nh*(a2-1.)+1.;float D=a2/(3.14159*d*d),k=a*.5,vv=.25/((NV*(1.-k)+k)*(snl*(1.-k)+k));c+=sunL*(F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.))*min(D*vv,20.);}
 if(B.w>0.)c+=alb*L*B.w*pow(1.-NV,3.)*1.6;
 if(sp==${SP.EMIT}||sp==${SP.SHADE}){vec3 e=uE[B.z<0.?0:vG];if(sp==${SP.SHADE})e*=.62+.6*exp(-pow((vT.a-.42)*2.4,2.));c+=e*vT.rgb*ta.rgb*2.;}
 if(sp==${SP.TV}){if(uE[vG].x>0.)c+=tvPic(vUV,uTime+float(vG)*31.)*uE[vG];}
 oC=vec4(enc(c),1);}`;

export const DEPTH_VS = `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP,1);}`;
export const DEPTH_FS = `#version 300 es
precision mediump float;void main(){}`;

export const SKY_VS = `#version 300 es
out vec2 vN;void main(){vN=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(vN,1,1);}`;
// a paisagem é cara de calcular, então vira três panoramas (dia, entardecer, noite) desenhados uma vez
export const PANO_FS = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;${OUTSIDE}
void main(){vec2 q=(vUV*2.-1.)*vec2(5.,3.2);q=sign(q)*(exp2(abs(q))-1.)*vec2(.32,.42);oC=vec4(outside(normalize(vec3(1.,q.y*sqrt(1.+q.x*q.x),q.x))),1);}`;
export const SKY_FS = `#version 300 es
precision highp float;precision highp sampler2DArray;in vec2 vN;out vec4 oC;uniform mat4 uInv;uniform vec3 uEye;uniform float uSkyK;uniform vec3 uMode;uniform vec2 uDir;uniform sampler2DArray uPano;${OUTPUT} // uDir: para onde a fachada olha
void main(){vec4 p=uInv*vec4(vN,1,1);vec3 d=p.xyz/p.w-uEye;d=vec3(dot(d.xz,uDir),d.y,dot(d.xz,vec2(-uDir.y,uDir.x)));d.x=max(d.x,1e-3*length(d));vec2 q=vec2(d.z/d.x,d.y/length(d.xz));q=sign(q)*log2(abs(q)/vec2(.32,.42)+1.)/vec2(5.,3.2);vec2 u=clamp(q*.5+.5,.001,.999);
 vec3 c=vec3(0);for(int i=0;i<3;i++)if(uMode[i]>.001)c+=texture(uPano,vec3(u,float(i))).rgb*uMode[i];oC=vec4(enc(c*uSkyK),1);}`;

export const GLASS_VS = `#version 300 es
uniform mat4 uVP;uniform vec4 uQ;uniform vec2 uC;out vec3 vP;void main(){vec2 q=mix(uQ.xz,uQ.yw,vec2(gl_VertexID&1,gl_VertexID>>1));vP=uC.y<.5?vec3(uC.x,q.y,q.x):vec3(q.x,q.y,uC.x);gl_Position=uVP*vec4(vP,1);}`;
export const GLASS_FS = `#version 300 es
precision highp float;in vec3 vP;out vec4 oC;uniform vec2 uC;uniform float uK;${ENV}${OUTPUT}
void main(){vec3 V=normalize(uEye-vP),N=uC.y<.5?vec3(1,0,0):vec3(0,0,1);if(dot(N,V)<0.)N=-N;float F=.05+.95*pow(1.-dot(N,V),5.);vec3 p=clamp(vP+N*.06,uB0+.02,uB1-.02),r=textureLod(uEnv,boxDir(p,reflect(-V,N)),0.).rgb;oC=vec4(enc(r)*F,F+uK);}`;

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
export const POST_FS = `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;uniform sampler2D uT,uBl;uniform float uSeed;uniform float uAsp;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec3 c=texture(uT,vUV).rgb;c*=c;c/=max(1.-max(c.r,max(c.g,c.b)),.004);c=mix(c,texture(uBl,vUV).rgb,.055);
 vec2 q=(vUV-.5)*vec2(uAsp,1);c*=1.-.32*smoothstep(.25,1.15,length(q));c=aces(c*1.35);
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));float n=h(gl_FragCoord.xy+uSeed)+h(gl_FragCoord.yx+uSeed+7.)-1.;c+=n*(1.6/255.);oC=vec4(c,1);}`;
