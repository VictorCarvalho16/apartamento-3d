// A paisagem das janelas usa uma captura cadastrada ou uma simulação de céu, serra, cidade e árvores.
import { NOISE, OUTPUT } from './shaders.js';

// número de 0 a 100, sempre o mesmo para o mesmo imóvel
export const sementeDe = (id) => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 100; };

// altura do olho acima da rua, em metros: sem o piso do imóvel, a de um 6º ou 7º andar
const OLHO_PADRAO = 26, OLHO = 1.6, PISO_MAX = 60;
export const alturaDoOlho = (piso) => (Number.isFinite(piso) ? Math.min(PISO_MAX, Math.max(0, piso)) + OLHO : OLHO_PADRAO);

// ---------------------------------------------------------------- vista da janela
// Três planos, do longe para o perto: horizonte (serra e silhuetas pintadas), prédios (caixas de verdade, achadas por raio em uma malha de quadras)
// e copas (discos em anéis de distância). Medidas em metros, com o olho na origem; x é a frente da fachada, z a direita, e "el" é altura/distância.
const OUTSIDE = (semente, eco, raios) => `${NOISE}
const float SEM=${semente.toFixed(4)}; // muda a cidade de um imóvel para outro
const float ALT0=${OLHO_PADRAO.toFixed(1)},QD=34.,LONGE=700.; // altura para a qual a cidade foi desenhada, lado da quadra, onde a malha de prédios termina
uniform float uAlt; // altura do olho acima da rua
#define ALT uAlt
uniform vec3 uMode; // dia, entardecer, noite
uniform vec3 uSol; // direção do sol vista da fachada, quando a planta tem data e lugar; zero = a de cada horário
uniform sampler2D uCeuDia,uCeuTarde;uniform vec2 uTemCeu; // foto do céu do dia e da tarde; 0 = sem ela
uniform sampler2D uCopas;uniform float uTemCopa; // árvores fotografadas em 3D (tools/preparar-copas.py); 0 = copas por fórmula
vec3 SOL,LS,LA,HZ; // direção do sol, luz do sol, luz do céu e cor da névoa
float D,T,N; // peso de cada horário
float faixa(float x,float a,float b,float e){return clamp((x-a)/e+.5,0.,1.)*clamp((b-x)/e+.5,0.,1.);}
vec3 ar(vec3 c,float t){float k=1.-exp(-t/mix(1800.,2350.,N));c=mix(c,vec3(dot(c,vec3(.25,.65,.1))),.45*k);return mix(c,HZ,k);} // o ar apaga contraste e cor com a distância
vec3 lampada(float r){return r<.62?vec3(1.,.6,.26):r<.88?vec3(1.,.78,.5):r<.965?vec3(.85,.92,1.):vec3(.45,.6,1.);} // quente, neutra, fria, TV

// ---------- céu, serra e cidade distante
vec3 ceu(float az,float el,vec2 px){
 float up=clamp(el,0.,1.);
 vec3 day=mix(vec3(1.02,1.25,1.5),vec3(.2,.46,1.05),pow(up,.55)),dusk=mix(vec3(2.1,.92,.36),vec3(.3,.32,.62),pow(up,.45)),ngt=mix(vec3(.024,.021,.026),vec3(.003,.005,.013),pow(up,.4));
 vec2 cp=vec2(az*2.2,el*5.)/(1.+el*.8)+SEM;float cl=smoothstep(.46,.82,fbm(cp*1.5+vec2(3.,1.)+.6*fbm(cp*2.)))*smoothstep(.02,.2,el);
 day=mix(day,vec3(1.6,1.6,1.62),cl*.7);dusk=mix(dusk,vec3(1.8,.75,.45)*(1.-.5*up),cl*.7);ngt+=cl*vec3(.0055,.005,.0062);
 ${eco ? '' : 'vec2 st=vec2(az,el)*30.,si=floor(st);float sr=h21(si+SEM),sb=fract(sr*173.);vec2 sp=(fract(st)-.2-.6*vec2(fract(sr*31.),fract(sr*57.)))/(30.*min(px.x,px.y));if(N>0.)ngt+=step(.95,sr)*exp(-1.6*dot(sp,sp))*(.004+.022*sb*sb)*(1.-cl)*smoothstep(.12,.4,el);'} // poucas estrelas, do tamanho de um ponto do panorama
 // a foto cobre 180° de largura e 75° de altura, com o sol à direita: espelha quando o sol de verdade está à esquerda
 vec2 u=vec2((uSol.z<0.?-az:az)/3.14159265+.5,1.-atan(el)/radians(75.));vec3 fd=textureLod(uCeuDia,u,0.).rgb,ft=textureLod(uCeuTarde,u,0.).rgb;
 float k=smoothstep(0.,.12,el);day=mix(day,fd*fd*2.,k*uTemCeu.x);dusk=mix(dusk,ft*ft*2.,k*uTemCeu.y); // perto do horizonte fica a cor da névoa, para a serra não descolar
 return day*D+dusk*T+ngt*N;}
vec3 horizonte(vec3 c,float az,float el,vec2 px){
 if(el>.16)return c;
 for(int L=0;L<${eco ? 2 : 3};L++){float f=float(L),a=az*(1.6+f*1.3)+SEM+f*23.,r=fbm(vec2(a,f+.5)),s=1.-abs(2.*vn(vec2(a*2.7,f+9.))-1.); // serra: a mais distante é mais alta e mais azul
  float hl=mix(.052,.014,f*.5)+(.07*r+.026*s*r+.007*fbm(vec2(a*14.,3.)))*mix(1.,.6,f*.5);if(el>hl+px.y*2.)continue;
  float rel=fbm(vec2(a*9.+el*26.,el*70.*(1.-.25*f)+r*3.))-.5+.5*(fbm(vec2(a*30.-el*60.,el*150.))-.5); // vincos das encostas
  vec3 g=mix(vec3(.05,.1,.05),vec3(.12,.17,.08),r)*(LA*.8+LS*clamp(.42+1.5*rel,0.,1.2));float k=mix(.8,.5,f*.5);g=mix(g,HZ*mix(vec3(.8,.9,1.),vec3(1.-.38*N),N+T*.6),k);
  if(L==${eco ? 1 : 2}){vec2 q=vec2(az*260.,el*330.),i=floor(q);float h=h21(i+SEM);g+=N*lampada(fract(h*37.))*step(.965-.05*vn(q*.05),h)*smoothstep(.45,.1,length(fract(q)-.5))*(1.-smoothstep(.0015,.004,px.y))*.12*smoothstep(hl,hl*.3,el);}
  c=mix(c,g,clamp((hl-el)/px.y+.5,0.,1.));}
 float el0=el;for(int L=0;L<${eco ? 2 : 3};L++){float f=float(L);el=el0+(ALT-ALT0)/mix(2600.,1100.,f*.5);float fr=mix(62.,30.,f*.5),x=az*fr+f*7.7+SEM*3.; // silhuetas da cidade distante; de mais alto, ficam mais abaixo do horizonte
  for(int j=0;j<2;j++){float y=x+float(j)*.47,i=floor(y),r=h21(vec2(i,f+float(j)*5.+61.)),r2=h21(vec2(i,f+float(j)*5.+83.)),bairro=vn(vec2(i*.13+f*9.,SEM));
   float top=mix(-.012,-.018,f*.5)+mix(.034,.062,f*.5)*(.25+r*r)*(.35+1.3*bairro)*(.6+.5*float(j)),w=.18+.3*r2,u=fract(y)-.5,e=px.x*fr;
   if(el>top+.012)continue;float cob=clamp((w-abs(u))/e+.5,0.,1.)*clamp((top-el)/px.y+.5,0.,1.),caixa=clamp((w*.35-abs(u-w*.2))/e+.5,0.,1.)*clamp((top+.004*r2+.001-el)/px.y+.5,0.,1.);
   vec3 b=mix(vec3(.62,.6,.56),mix(vec3(.6,.45,.37),vec3(.42,.47,.52),step(.5,r2)),fract(r*7.)*.8);float luz=smoothstep(-e,e,u-w*(.1+.5*fract(r2*9.)));
   b*=LA*.7+LS*.75*luz;vec2 q=vec2((u+.5)*mix(11.,15.,f*.5),(top-el)*mix(520.,330.,f*.5)),qe=vec2(e*15.,px.y*mix(520.,330.,f*.5)),i2=floor(q);
   float jan=faixa(fract(q.x),.2,.8,max(qe.x,.1))*faixa(fract(q.y),.25,.8,max(qe.y,.1)),some=1.-smoothstep(.3,.7,max(qe.x,qe.y));b*=1.-.38*mix(.35,jan,some);
   b=ar(b,mix(2600.,1100.,f*.5));float h=h21(i2+i*17.);b+=mix(.05,jan*step(.66,h)*(.2+.8*fract(h*51.)),some)*lampada(fract(h*113.))*(N*.3+T*.45)*mix(.45,1.,f*.5);
   c=mix(c,b,max(cob,caixa));}
  float tp=mix(-.013,-.02,f*.5)+.009*fbm(vec2(x*2.3,f));vec3 g=ar(mix(vec3(.07,.11,.05),vec3(.36,.29,.24),smoothstep(.45,.6,vn(vec2(x*5.,el*600.))))*(LA+LS*.45),mix(2600.,1000.,f*.5)); // casario e árvores ao pé
  g+=(N*.1+T*.12)*vec3(1.,.62,.28)*smoothstep(.72,.95,vn(vec2(x*8.,el*700.)));c=mix(c,g,clamp((tp-el)/px.y+.5,0.,1.));}
 return c;}

// ---------- prédios
float bT,bTopo,bTipo;vec2 bC,bH,bId;int bFace; // o que o raio acertou; bTipo: 0 torre, 1 casa de máquinas, 2 casa com telhado, 3 cobertura recuada
void caixa(vec2 inv,float el,vec2 c,vec2 h,float topo,float tipo,vec2 id){
 vec2 a=c*inv,b=h*abs(inv);float n=max(a.x-b.x,a.y-b.y),f=min(a.x+b.x,a.y+b.y),t;int face;if(f<=max(n,0.))return;
 if(el*n<topo){t=n;face=a.x-b.x>a.y-b.y?0:1;}else{if(el>=0.)return;t=topo/el;if(t>f)return;face=2;}
 if(t<bT){bT=t;bTopo=topo;bTipo=tipo;bC=c;bH=h;bId=id;bFace=face;}}
struct Lote{vec2 c,h;float r,r2,r3,r4,d,torre;}; // c: centro, contado do olho; h: metade dos lados (0 = sem prédio); d: distância
const vec2 ORI=vec2(${(semente * 37.7).toFixed(2)},${(semente * 19.3).toFixed(2)}); // onde o imóvel fica na malha
Lote lote(vec2 id){
 vec2 c=(id+.5)*QD-ORI;float d=length(c),r=h21(id),r2=h21(id+31.7),r3=h21(id+57.1),r4=h21(id+83.9),torre=step(r,mix(.1,.62*smoothstep(.25,.7,vn(id*.31+SEM))+.1,smoothstep(130.,230.,d)));
 vec2 h=torre>.5?mix(vec2(6.5,5.5),vec2(11.,8.),vec2(r3,r4)):mix(vec2(4.5),vec2(9.,7.),vec2(r3,r4));if(r2>.86)h=vec2(12.5,6.);if(r4>.5)h=h.yx;
 if(d<84.||(torre<.5&&r2>.72))h=vec2(0);return Lote(c+(vec2(r2,fract(r3*13.))-.5)*max(vec2(QD-7.)-2.*h,0.),h,r,r2,r3,r4,d,torre);}
void cidade(vec2 org,float alt,vec2 rd,float el,float ini,float fim,int passos){ // sai de org, a alt metros do chão
 bT=1e9;vec2 inv=1./(rd+vec2(1e-5)),id=floor((org+rd*ini)/QD),s=sign(rd),tn=((id+max(s,0.))*QD-org)*inv,dt=abs(inv)*QD;
 for(int i=0;i<passos;i++){
  Lote l=lote(id);
  if(l.h.x>0.){vec2 c=l.c+ORI-org,h=l.h;float r=l.r,r2=l.r2,r3=l.r3,r4=l.r4,d=l.d;vec2 sg=vec2(r3>.5?1.:-1.,fract(r4*7.)>.5?1.:-1.);
   if(l.torre>.5){float an=3.*floor(mix(7.,27.,fract(r2*19.)*mix(1.,fract(r3*23.),.5))),tp=floor(min(an,ALT0+d*mix(.09,.2,fract(r4*11.)))/3.)*3.+1.2-alt;float q=fract(r*71.);
    if(q<.34)caixa(inv,el,c+sg*h*vec2(.42,.3),h*vec2(.72,.86),tp-3.*floor(2.+r3*5.),0.,id); // volume vizinho mais baixo
    else if(q<.68){caixa(inv,el,c,h*.8,tp,3.,id);tp-=3.*floor(1.+r3*2.9);} // cobertura recuada
    caixa(inv,el,c,h*(q<.34?vec2(.8,.8):vec2(1)),tp,0.,id);
    caixa(inv,el,c-sg*h*.18,vec2(2.2+r3*2.,2.4)*(q<.34?.9:1.),tp+(q>=.34&&q<.68?3.*floor(1.+r3*2.9):0.)+2.6+2.8*r4,1.,id);}
   else caixa(inv,el,c,h,(d<205.&&r3<.86?3.4+3.2*floor(r4*2.):7.+3.*floor(r4*3.))-alt,d<205.&&r3<.86?2.:0.,id);}
  float t=min(tn.x,tn.y);if(bT<t||t>fim)break;if(tn.x<tn.y){tn.x+=dt.x;id.x+=s.x;}else{tn.y+=dt.y;id.y+=s.y;}}
 if(bT>fim)bT=1e9;}
float sombra(vec2 w,float y);
vec3 pintura(vec2 id){float r=h21(id+11.3),k=.86+.2*h21(id+5.9);return k*(r<.3?vec3(.76,.72,.64):r<.46?vec3(.72,.6,.44):r<.56?vec3(.6,.61,.61):r<.68?vec3(.56,.33,.23):r<.8?vec3(.68,.53,.36):r<.88?vec3(.45,.53,.52):vec3(.8,.79,.76));}
// cor do ponto acertado. rd: direção na malha; px: tamanho do ponto do panorama, em altura/distância
vec3 predio(vec2 rd,float el,float px){
 float t0=bT,topo=bTopo,tipo=bTipo;vec2 C=bC,H=bH,id=bId;int face=bFace;vec2 P=rd*t0-C; // cópias: a sombra lança outro raio e troca o acerto
 float y=el*t0,v=y+ALT,fp=px*t0,r=h21(id+3.3),r2=h21(id+47.),r3=h21(id+71.);vec3 tinta=pintura(id),acento=mix(tinta*.62,pintura(id+90.),.4);
 if(face==2){ // de cima: telhado cerâmico de duas águas, ou laje
  if(tipo==2.){float ag=H.x>H.y?P.y/H.y:P.x/H.x,ndl=max(dot(normalize(H.x>H.y?vec3(0.,.86,sign(ag)*.5):vec3(sign(ag)*.5,.86,0.)),SOL),0.);
   float on=vn(P*.9+r*50.);vec3 te=mix(vec3(.42,.17,.09),vec3(.5,.26,.16),on)*mix(.75,1.15,r);if(r3>.75)te=vec3(.4,.39,.37)*(.8+.4*on);te*=.86+.14*sin((H.x>H.y?P.x:P.y)*9.)*(1.-smoothstep(.1,.3,fp));
   return te*(LA*.8+LS*ndl*sombra(ORI+rd*t0,v+.2))*(1.-.4*faixa(abs(ag),.93,1.2,.05));}
  float bd=max(abs(P.x)-H.x,abs(P.y)-H.y);return mix(vec3(.4,.39,.37)*(.75+.4*vn(P*.5+r*9.)),tinta,smoothstep(-.7,-.4,bd)*(1.-smoothstep(.1,.3,fp)))*(LA*.9+LS*SOL.y*sombra(ORI+rd*t0,v+.2));}
 vec3 n=face==0?vec3(-sign(rd.x),0.,0.):vec3(0.,0.,-sign(rd.y));float ndl=max(dot(n,SOL),0.),w=2.*(face==0?H.y:H.x),u=(face==0?P.y:P.x)+w*.5,co=abs(face==0?rd.x:rd.y);if(ndl>.01)ndl*=sombra(ORI+rd*t0+n.xz*.3,v);
 vec3 luz=LA*(.62-.18*n.x)*mix(.72,1.,smoothstep(0.,22.,v))+LS*ndl;
 if(tipo==1.)return tinta*.9*luz*(1.-.5*faixa(u/w,.25,.45,fp/w/co)*faixa(y-topo,-1.9,-.9,fp)); // casa de máquinas e caixa-d'água
 float nb=max(1.,floor(w/3.3+.5)),bw=w/nb,cx=u/bw,col=floor(cx),m=min(col,nb-1.-col),an=floor(v/3.);vec2 c=vec2(fract(cx),fract(v/3.)),e=vec2(fp/(bw*max(co,.12)),fp/3.);
 if(col>m)c.x=1.-c.x; // a planta do andar é espelhada
 float lado=float(face),est=r2,curto=step(w,2.*min(H.x,H.y)+.1),cego=curto*step(.45,r3)*step(tipo,.5)*step(20.,topo+ALT),t=h21(vec2(m+lado*13.,r*97.)),alto=step(y,topo-1.25); // alto: sem janela na platibanda
 float vidro=0.,sac=0.,gr=0.;vec3 cor=tinta;
 if(cego>.5){vidro=step(abs(col-floor(nb*.5)),.1)*step(.6,r)*faixa(c.x,.3,.7,e.x)*faixa(c.y,.42,.72,e.y);cor=mix(cor,cor*.93,vn(vec2(u*.35,v*.12)+r*40.));} // empena cega, manchada pela chuva
 else if(tipo==2.)vidro=faixa(c.x,.25,.7,e.x)*faixa(c.y,.3,.72,e.y)*step(.35,t);
 else if(est<.2){sac=1.;gr=faixa(c.y,.03,.35,e.y);vidro=faixa(c.y,.35,.9,e.y);} // varanda corrida
 else if(est>.9){vidro=faixa(c.x,.03,.97,e.x)*faixa(c.y,.08,.97,e.y);cor*=.6;} // vidro inteiro
 else if(t<.42){sac=faixa(c.x,.05,.95,e.x);gr=sac*faixa(c.y,.03,.36,e.y);vidro=sac*faixa(c.y,.36,.9,e.y);}
 else if(t<.82)vidro=faixa(c.x,.2,.8,e.x)*faixa(c.y,.33,.78,e.y);
 else vidro=faixa(c.x,.34,.66,e.x)*faixa(c.y,.5,.76,e.y);
 if(t>.42&&t<.62&&r>.45&&cego<.5)cor=acento; // prumada de outra cor
 vidro*=alto;gr*=alto;sac*=alto;cor*=1.-(est>.55?.16:.05)*faixa(c.y,-.04,.05,e.y)*step(e.y,.6)-.1*step(alto,.5)*faixa(topo-y,.0,.16,fp);
 if(tipo<.5&&est<=.9){float idade=h21(id+131.),perto1=1.-smoothstep(.12,.5,fp),risco=vn(vec2(u*5.+r*60.,v*.22))*.6+vn(vec2(u*15.,v*.5+r*9.))*.4;
  cor*=1.-(.1+.3*idade)*smoothstep(.45,.85,risco)*perto1*(.45+.55*smoothstep(3.5,0.,topo-y)+.35*faixa(c.y,.02,.33,e.y));
  cor*=.93+.14*vn(vec2(u*.11+r*30.,v*.05))-.16*idade*smoothstep(9.,0.,v);cor=mix(cor,vec3(dot(cor,vec3(.3,.6,.1))),.12+.22*idade);}
 vec2 ap=vec2(floor(col*.5)+lado*20.,an)+r*113.;float a=h21(ap),a2=h21(ap+7.7),jr=h21(vec2(col,an)+r*41.);
 // de dia o vidro devolve o céu; na sacada, fundo na sombra da laje
 vec3 vd=mix(vec3(.05,.065,.08)*(LA+.25*LS),HZ,.05+.2*jr*jr+(est>.9?.2:0.));vd=mix(vd,vec3(.5,.48,.44)*LA*.7,step(.72,jr)*.55);
 if(sac>0.)vd=mix(vd*.6,cor*LA*.28,.4+.35*faixa(c.x,-.2,.22,e.x+.05))+cor*LS*ndl*.35*smoothstep(.72,.45,c.y);
 vec3 o=mix(cor*luz,vd,vidro);vec3 gc=r3<.4?mix(vec3(.2,.27,.27)*luz,HZ,.14):r3<.75?tinta*1.08*luz:mix(vec3(.12),cor,.4)*luz;o=mix(o,gc,gr);
 // apartamentos acesos: cada um com a sua lâmpada; o que é menor que o ponto do panorama vira brilho médio, e não pisca
 float acesa=step(N>.5?.58:.72,a)*step(.22,jr),fo=(.035+.58*a2*a2)*(.4+.6*jr)*mix(.53,1.,smoothstep(.15,.8,c.y)),some=1.-smoothstep(.35,.85,max(e.x,e.y)),fresta=smoothstep(2.,6.,w*co/fp)*mix(1.,mix(.1,1.,smoothstep(3.,14.,v)),N); // parede vista de quina não acende; os andares baixos, vistos por entre as folhas, acendem menos
 // Recuo sob a laje, montantes, persianas, jardineiras e reflexos do céu.
 float meio=faixa(c.x,.466,.534,e.x),ladoVidro=faixa(c.x,.08,.19,e.x);
 float peitoril=faixa(c.y,.305,.36,e.y),piso=faixa(c.y,.0,.075,e.y);
 float brise=faixa(c.x,.0,.1,e.x)*step(.56,r3)*step(.25,est);
 float detalhe=1.-smoothstep(.16,.62,max(e.x,e.y));
 float cortina=faixa(c.x,.0,.16+.56*jr,e.x)*step(.57,a2);
 float caixilho=max(meio*.8,brise)*vidro;
 float planta=sac*faixa(c.y,.28,.48,e.y)*faixa(c.x,.08,.38,e.x)*step(.74,jr);
 if(cego<.5 && tipo!=2.){
  vec3 reflexo=mix(vec3(.19,.28,.35),vec3(.47,.54,.59),smoothstep(-.03,.19,el+.055*vn(P*.06+r)));
  o=mix(o,reflexo*LA,vidro*(1.-sac)*(.22+.27*jr));
  o=mix(o,vec3(.55,.49,.39)*LA*.75,cortina*vidro*detalhe*.65);
  o*=1.-detalhe*(.43*caixilho+.44*sac*faixa(c.y,.66,.92,e.y)+.46*sac*ladoVidro);
  vec3 vidroSacada=mix(vec3(.12,.19,.2)*LA,HZ,.075+.085*jr);
  o=mix(o,vidroSacada,gr*(r3>.7?.47:.83));
  o=mix(o,luz*vec3(.15,.13,.1),peitoril*sac*detalhe);
  o=mix(o,tinta*luz*1.20,piso*sac);
  o=mix(o,vec3(.06,.13,.035)*luz,planta);
  // Ritmo vertical em concreto, cerâmica, madeira ou pintura escura.
  vec3 painel=r>.52 ? vec3(.42,.21,.11) : vec3(.19,.22,.24);
  o=mix(o,painel*luz,brise*(1.-sac)*detalhe*.85);
  if(est>.9)o=mix(o,reflexo*LA*.67,vidro*.42);
 }
 if(cego>.5)acesa*=step(.5,jr);
 vec3 lamp=mix(lampada(fract(a*57.)),vec3(1.,.48,.17),T*.8);
 float anteparo=1.-detalhe*(.76*caixilho+.46*cortina+.30*planta);
 o+=mix(vec3(1.,.62,.28)*.022*(1.-cego),lamp*(vidro*anteparo+gr*.06)*acesa*fo,some)*fresta*(N*.25+T*.72);
 o+=lamp*(N*.016+T*.033)*acesa*fo*sac*detalhe;
 // Luz dos comércios e reflexo da rua nos primeiros andares.
 o+=vec3(1.,.47,.16)*(N*.013+T*.025)*exp(-v*.185)*(.15+vidro*jr+gr*.4);
 return o;}

float sombra(vec2 w,float y){${eco ? 'return 1.;' : 'if(N>.5)return 1.;vec2 q=SOL.xz;float l=length(q);cidade(w,y,q/l,SOL.y/l,0.,110.,5);return bT<1e8?0.:1.;'}} // 0 onde outro prédio tapa o sol

// ---------- chão e copas
vec3 chao(vec2 rd,float el,float px){float t=ALT/-el,fp=px*t*t/ALT;vec2 w=ORI+rd*t,g=(fract(w/(2.*QD)+.5)-.5)*2.*QD,a=abs(g);float n=fbm(w*.35),n2=vn(w*2.1),r=min(a.x,a.y);
 vec3 c=mix(vec3(.05,.075,.028),vec3(.12,.15,.055),n)*(.75+.4*n2)*.8,as=vec3(.1,.1,.105)*(.85+.3*n);float e=fp+.05;
 c=mix(vec3(.36,.34,.31)*(.8+.3*n2),c,smoothstep(6.6-e,6.6+e,r));c=mix(as,c,smoothstep(4.6-e,4.6+e,r));
 vec2 s=a.x<a.y?g:g.yx;c=mix(c,vec3(.5),faixa(abs(s.x),-1.,.08,e)*step(.5,fract(s.y*.25))*step(8.,max(a.x,a.y)));
 vec2 k=vec2(abs(s.x)-3.5,(fract(s.y/5.6)-.5)*5.6);float h=h21(vec2(floor(s.y/5.6),sign(s.x))+floor(w/(2.*QD)+.5)*7.); // carros parados junto ao meio-fio
 float car=faixa(k.x,-.85,.85,e)*faixa(k.y,-2.1,2.1,e)*step(.5,h)*step(9.,max(a.x,a.y));vec3 cc=h<.66?vec3(.6):h<.8?vec3(.05):h<.95?vec3(.25,.26,.28):vec3(.09,.022,.02);cc=mix(cc,vec3(.04,.05,.06),faixa(abs(k.y+.2),.7,1.35,e)*faixa(k.x,-.7,.7,e));c=mix(c,cc,car);
 vec3 o=c*(LA*.6+LS*SOL.y*.75*sombra(w,.1)*mix(1.,smoothstep(.62,.38,vn(w*.17+3.)+.35*n2-.17),smoothstep(3.,7.5,r)*.8));float p=length(vec2(r-5.,(fract(max(a.x,a.y)/22.)-.5)*22.));
 vec3 poste=vec3(1.,.51,.18)*(N+.24*T)*(.26+.74*vn(w*.11));
 return o+poste*(c*.11*exp(-p*p*.044)+.07*exp(-p*p/(.32+fp*fp))/(1.+fp*fp));}
vec3 folhas(vec2 q,vec2 pm,float R,float fp,vec3 S,float esp,float s){ // uma copa: bola de tufos, clara do lado do sol e escura por baixo e nos vãos
 float z=sqrt(max(1.-dot(q,q),0.)),esc=1.9/R+.55;vec2 g=pm*esc+s*37.,i=floor(g),bd=vec2(0);float dm=9.,hv=0.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);float h=h21(i+o);vec2 d=i+o+vec2(h,fract(h*57.3))*.8+.1-g;float l=dot(d,d);if(l<dm){dm=l;bd=d;hv=h;}}
 float viz=1.-smoothstep(.25,.8,fp*esc),fino=1.-smoothstep(.07,.24,fp);vec2 g2=pm*3.1+s*11.,i2=floor(g2),b2=vec2(0);float m2=9.;
 if(fino>0.)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);float h=h21(i2+o+9.);vec2 d=i2+o+vec2(h,fract(h*57.3))-g2;float l=dot(d,d);if(l<m2){m2=l;b2=d;}}
 // Tufos irregulares em duas escalas, para quebrar o aspecto esférico das copas.
 float miudo=vn(pm*7.8+s*47.)-.5;
 float fol=(.38-m2)*fino*.66+miudo*fino*.88+(vn(pm*3.7+hv*5.)-.5)*.5;
 bd+=.27*vec2(miudo,vn(pm*4.1)-.5);
 vec3 n=normalize(vec3(-z-.25,q.y*.9+.25,q.x)+vec3(0.,-bd.y,-bd.x)*.64*viz+vec3(0.,-b2.y,-b2.x)*.7*fino);
 float dif=max(dot(n,S)*.85+.15,0.),oc=mix(.8,smoothstep(.75,.05,dm)*.9+.22,viz)*smoothstep(-1.25,.35,q.y);
 vec3 c=esp<.38?vec3(.041,.087,.027):esp<.62?vec3(.096,.132,.043):esp<.84?vec3(.05,.087,.052):esp<.96?vec3(.124,.151,.051):s<.5?vec3(.34,.25,.045):vec3(.27,.145,.21); // às vezes, um ipê
 c*=(.85+.4*hv*viz)*(max(.28,1.+1.25*fol));return c*(LA*.62*oc+LS*1.25*dif*dif*mix(.35,1.,oc))+c*LS*.07*vec3(.9,1.,.3);}
// Copa do atlas: cobertura, luz do céu e luz do sol, as duas já divididas pela cobertura. lin: 0 vista de cima, 1 quase de lado
vec3 copaReal(vec2 q,float col,float lin,float lod){
 vec2 u=(vec2(col,lin)+clamp(vec2(q.x,-q.y)*vec2(.37,.31)+vec2(.5,.47),.012,.988))/vec2(4.,6.);
 vec3 m=vec3(textureLod(uCopas,u,lod).r,textureLod(uCopas,u+vec2(0.,1./3.),lod).r,textureLod(uCopas,u+vec2(0.,2./3.),lod).r);m*=m;
 return vec3(m.x,m.yz/max(m.x,.04));}
vec3 corDaCopa(float esp,float s){return esp<.34?vec3(.052,.092,.028):esp<.58?vec3(.086,.118,.038):esp<.8?vec3(.05,.084,.042):esp<.985?vec3(.108,.134,.05):s<.5?vec3(.3,.22,.05):vec3(.24,.14,.19);} // às vezes, um ipê
// A e B: copas na frente e atrás do prédio que está a tb metros. Alfa = quanto cobrem
void copas(float az,float el,float px,mat2 M,float tb,bool perto,out vec4 A,out vec4 B){
 A=B=vec4(0);float sob=ALT-16.;if(el>(sob>0.?-.0013*sob:-sob/22.))return;const float LR=${eco ? '.105' : '.078'};float k=sob>0.?max(0.,floor(log(sob/-el/22.)/LR)):0.; // começa onde o raio chega aos 16 m, a altura da maior copa; dos andares baixos, já está entre elas
 vec2 a=M*SOL.xz;vec3 S=vec3(a.x*cos(az)+a.y*sin(az),SOL.y,a.y*cos(az)-a.x*sin(az)); // sol visto por quem olha a copa de frente
 for(int i=0;i<${eco ? 36 : 48};i++,k++){float r=22.*exp(k*LR);if(r>LONGE*1.05||el*r<(ALT<20.?-1.06*ALT:-ALT+1.)||(el>0.&&el*r>-sob))break;
  if(perto && r>60.)break;if(!perto && r<=60.)continue;
  float x=az*r/5.6+h21(vec2(k,SEM))*61.;
  for(int j=0;j<2;j++){float id=floor(x-.5)+float(j),h=h21(vec2(id,k+SEM)),h2=h21(vec2(id,k+SEM+41.)),h3=fract(h*61.7),da=(x-id-.5-(h2-.5)*.6)*5.6/r,t=r*(1.+(h3-.5)*LR*1.4);
   float az2=az-da;vec2 w=ORI+transpose(M)*vec2(cos(az2),sin(az2))*t,g=abs(fract(w/(2.*QD)+.5)-.5)*2.*QD;float mata=vn(w*.021+SEM);
   if(min(g.x,g.y)<5.6+2.*h||h2>mix(1.15,.45,smoothstep(.75,.3,mata)*smoothstep(35.,90.,t)))continue; // rua, ou clareira
   if(t>70.){Lote l=lote(floor(w/QD));vec2 f=abs(w-ORI-l.c)-l.h;if(l.h.x>0.&&max(f.x,f.y)<1.5)continue;} // dentro de um prédio
   float R=mix(2.1,5.3,h*h3+.35*h2),ht=R*1.35+2.5+5.5*fract(h2*17.),ac=.68+.5*fract(h*29.)*step(R,3.8),yc=ht-ALT-R*ac;
   vec2 q=vec2(da*t/R,(el*t-yc)/(R*ac));vec2 pm=vec2(da,el)*t;
   if(ALT<20.&&q.y<-.45&&pm.y>-ALT){ // tronco: só dos andares baixos se vê por baixo da copa
    float l=.1+.045*R+.12*smoothstep(1.2,0.,pm.y+ALT),b=px*t+.02,x=pm.x-.12*sin(pm.y*.7+h*40.),a=smoothstep(l+b,l-b,abs(x))*smoothstep(-.45,-.8,q.y);vec3 c=ar(vec3(.13,.1,.07)*(.7+.6*vn(vec2(x*9.,pm.y*2.)+h*50.))*(LA*.5+LS*.3*clamp(.5+x/l*sign(S.z),0.,1.)+vec3(1.,.62,.26)*N*.045*smoothstep(12.,6.,min(g.x,g.y))),t);
    if(t<tb)A+=vec4(c,1)*a*(1.-A.a);else B+=vec4(c,1)*a*(1.-B.a);}
   if(dot(q,q)>1.8)continue;
   if(uTemCopa>.5){ // o sol do atlas vem da esquerda: espelhar a copa o leva para o outro lado
    vec2 qe=vec2(S.z>0.?-q.x:q.x,q.y)*mix(.94,1.1,h3);float lod=clamp(log2(px*t/R*.34*float(textureSize(uCopas,0).x)*.25)-.35,0.,4.5);
    vec3 m=copaReal(qe,floor(h21(vec2(id+7.,k))*4.),step(t,ALT*2.6)<.5?1.:0.,lod);float al=smoothstep(.12,.8,m.x);if(al<.004)continue;
    float contra=smoothstep(-.35,.65,S.x),base=smoothstep(.1,-.7,q.y);vec3 c=corDaCopa(fract(h2*7.7),h3)*(.78+.5*h);
    c=mix(c,vec3(.07,.058,.042),.35*base*base)*(LA*(.18+1.1*m.y*m.y)*(1.-.45*base)+LS*(1.75*m.z*mix(1.,.3,contra)+.1*m.y*contra)*vec3(1.05,1.,.8));c=ar(c,t);
    c+=c*vec3(1.,.62,.26)*N*3.5*smoothstep(.5,-1.,q.y)*smoothstep(13.,6.,min(g.x,g.y));
    if(t<tb)A+=vec4(c,1)*al*(1.-A.a);else B+=vec4(c,1)*al*(1.-B.a);continue;}
   float dd=length(q)+.55*(vn(pm*.95+h*90.)-.5)+.3*(vn(pm*2.6+h2*50.)-.5),ff=px*t,e=ff/R*(1.+.8*N)+.02;if(ff<.2)dd+=.2*(vn(pm*6.3+h*31.)-.5);float al=smoothstep(1.+e,1.-e,dd);if(al<.004)continue;
   vec3 c=ar(folhas(q*.92,pm+h*30.,R,px*t,S,fract(h2*7.7),h3)*mix(1.,.8+.4*h,.8),t);
   c+=c*vec3(1.,.62,.26)*N*6.*smoothstep(.5,-1.,q.y)*smoothstep(13.,6.,min(g.x,g.y)); // a luz dos postes sobe pelas copas da rua
   if(t<tb)A+=vec4(c,1)*al*(1.-A.a);else B+=vec4(c,1)*al*(1.-B.a);}
  if(A.a>.985||(r>tb*1.1&&B.a>.985))break;}}

vec3 outside(vec3 d,bool perto){
 D=uMode.x;T=uMode.y;N=uMode.z;float el=d.y/max(length(d.xz),.05),az=atan(d.z,d.x);vec2 px=vec2(fwidth(az),fwidth(el))+1e-5;
 LS=vec3(1.7,1.5,1.2)*D+vec3(1.5,.6,.24)*T;LA=vec3(.42,.52,.68)*D+vec3(.42,.3,.33)*T+vec3(.011,.013,.022)*N;HZ=vec3(.68,.83,1.07)*D+vec3(1.3,.66,.4)*T+vec3(.018,.018,.026)*N;
 float gi=radians(${(24 + (semente * 7.3) % 14).toFixed(2)});mat2 M=mat2(cos(gi),sin(gi),-sin(gi),cos(gi)),Mi=transpose(M); // a malha fica torta em relação à fachada: aparecem dois lados de cada prédio
 vec3 sv=uSol.y>0.?uSol:normalize(vec3(.05,.62,.8)*D+vec3(.35,.22,.9)*T+vec3(0,1,0)*N);SOL=vec3(Mi*sv.xz,sv.y).xzy;
 // Na faixa inferior, gravar o vermelho e o verde pré-multiplicados e a
 // cobertura das copas. O azul da folhagem é reconstruído conforme o horário.
 if(perto){
  vec4 copa,fundo;copas(az,el,mix(px.x,px.y,.18),M,1e9,true,copa,fundo);
  return vec3(copa.rg,copa.a);
 }
 vec4 P=vec4(0);float tb=1e9,ns=0.;
 for(int s=0;s<${raios};s++){float f=float(s);vec2 o=${raios > 1 ? `(vec2(f+.5,mod(f*${raios === 4 ? 2 : 1}.+${raios === 4 ? 'floor(f*.5)+' : ''}.5,${raios}.))/${raios}.-.5)` : 'vec2(0)'}*px*(1.+.9*N);float e2=el+o.y,a2=az+o.x;vec2 rd=Mi*vec2(cos(a2),sin(a2));bT=1e9;if(e2<.32+max(0.,ALT0-ALT)/70.)cidade(ORI,ALT,rd,e2,70.,e2<0.?min(LONGE,ALT/-e2):LONGE,${eco ? 22 : 26});float t=bT;if(t<1e8){P+=vec4(ar(predio(rd,e2,px.y),t),1);tb=min(tb,t);}ns++;}
 P/=ns;vec4 A,B;copas(az,el,px.y,M,tb,false,A,B);float falta=(1.-A.a)*(1.-P.a)*(1.-B.a);vec3 c=A.rgb+(1.-A.a)*(P.rgb+(1.-P.a)*B.rgb);
 if(falta>.003){vec3 f=vec3(0);float ch=smoothstep(-.036,-.044,el*ALT0/ALT);if(ch<1.){f=horizonte(ceu(az,el,px),az,el,px);}if(ch>0.)f=mix(f,ar(chao(Mi*vec2(cos(az),sin(az)),el,px.y),ALT/-el),ch);c+=falta*f;}
 return c;}`;

// a paisagem é cara de calcular, então vira um panorama por momento (dia, entardecer e noite, ou as horas da planta) desenhado uma vez
export const PANO_FS = (Q, semente) => `#version 300 es
precision highp float;in vec2 vUV;out vec4 oC;${OUTSIDE(semente, Q.pano[0] <= 1280, Q.pano[0] > 2048 ? 4 : 2)}
void main(){
 bool perto=vUV.y<.3125;
 float t=perto?vUV.y/.3125:(vUV.y-.3125)/.6875;
 vec2 q=vec2(vUV.x*2.-1.,t*2.-1.)*vec2(5.,4.);
 q=sign(q)*(exp2(abs(q))-1.)*vec2(.32,.224);
 if(perto)q.y=tan((t*2.-1.)*1.105-.436);
 oC=vec4(outside(normalize(vec3(1.,q.y*sqrt(1.+q.x*q.x),q.x)),perto),1);
}`;
export const SKY_FS = (momentos) => `#version 300 es
precision highp float;precision highp sampler2DArray;in vec2 vN;out vec4 oC;uniform mat4 uInv;uniform vec3 uEye;uniform float uSkyK;uniform float uMode[${momentos}];uniform vec2 uDir;uniform sampler2DArray uPano;${OUTPUT} // uDir: para onde a fachada olha
uniform sampler2D uFotoVista;
uniform vec2 uCalibracao; // coluna do norte e linha do horizonte. Zero na linha indica simulação.
// Duas projeções rígidas evitam interpolar profundidades na silhueta dos prédios.
vec2 coord(vec3 d,bool perto){
 vec2 q=vec2(d.z/max(d.x,.001),d.y/max(length(d.xz),.001));
 q=sign(q)*log2(abs(q)/vec2(.32,.224)+1.)/vec2(5.,4.);
 if(perto)q.y=(atan(d.y,max(length(d.xz),.001))+.436)/1.105;
 vec2 u=clamp(q*.5+.5,.008,.992);
 u.y=perto?u.y*.3125:.3125+u.y*.6875;
 return u;
}
void main(){
 vec4 p=uInv*vec4(vN,1,1);vec3 d=p.xyz/p.w-uEye;
 // Foto equiretangular em coordenadas do mundo, contínua entre fachadas.
 if(uCalibracao.y>0.){
  vec2 uv=uCalibracao+vec2(atan(d.x,-d.z)/6.28318531,-atan(d.y,length(d.xz))/3.14159265);
  // Evita que a costura no sul pareça um salto de uma volta inteira no cálculo do mip.
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  oC=vec4(enc(textureGrad(uFotoVista,uv,dx,dy).rgb*uSkyK),1);
  return;
 }
 vec2 lateral=vec2(-uDir.y,uDir.x);
 d=vec3(dot(d.xz,uDir),d.y,dot(d.xz,lateral))/max(length(d.xz),1e-3*length(d));
 vec3 olho=vec3(dot(uEye.xz,uDir),uEye.y-1.6,dot(uEye.xz,lateral));
 vec2 fundo=coord(d+olho/180.,false),perto=coord(d+olho/42.,true);
 vec3 c=vec3(0);
 for(int i=0;i<${momentos};i++)if(uMode[i]>.001){
  vec3 f=texture(uPano,vec3(fundo,float(i))).rgb;
  vec3 a=texture(uPano,vec3(perto,float(i)),-.75).rgb;
  vec3 copa=vec3(a.rg,a.g*(i==${momentos-1}?.91:.54));
  copa.r=mix(copa.r,copa.g,.14);
  c+=(copa+f*(1.-clamp(a.b,0.,1.)))*uMode[i];
 }
 oC=vec4(enc(c*uSkyK),1);
}`;
