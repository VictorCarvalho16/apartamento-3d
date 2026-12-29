// Relaxação XPBD na montagem. A grade final é compartilhada pela malha, bainha e bake.
import { V, lerp } from './geometry.js';

// Interseção vertical no referencial da manta com os triângulos reais dos assentos.
export function topoAssento(b) {
  const mundo = p => b.stack.reduceRight((q, f) => f(q), p);
  const o = mundo([0,0,0]), eixos = [[1,0,0],[0,1,0],[0,0,1]].map(v => V.sub(mundo(v),o));
  const local = p => eixos.map(e => V.dot(V.sub(p,o),e) / V.dot(e,e));
  const faces = [];
  for (const { P, nu, nv, assento } of b.patches) {
    if (!assento) continue;
    const pts = Array.from({length:P.length/3}, (_,i)=>local(P.subarray(i*3,i*3+3)));
    const face = (a,b,c) => {
      const u=V.sub(b,a), v=V.sub(c,a), det=u[0]*v[2]-u[2]*v[0];
      if (Math.abs(det)>1e-10 && Math.max(a[1],b[1],c[1])>-.06 && Math.min(a[1],b[1],c[1])<.06)
        faces.push({a,u,v,det,min:Math.min(a[0],b[0],c[0]),max:Math.max(a[0],b[0],c[0])});
    };
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){
      const k=j*(nu+1)+i,l=k+nu+1;
      face(pts[k],pts[k+1],pts[l+1]); face(pts[k],pts[l],pts[l+1]);
    }
  }
  return (x,z) => {
    let y=-Infinity;
    for(const {a,u,v,det,min,max} of faces){
      if(x<min||x>max)continue;
      const dx=x-a[0], dz=z-a[2], s=(dx*v[2]-dz*v[0])/det,t=(u[0]*dz-u[2]*dx)/det;
      if(s>=0 && t>=0 && s+t<=1)y=Math.max(y,a[1]+s*u[1]+t*v[1]);
    }
    return Number.isFinite(y) ? y : null;
  };
}

// Contato entre interiores de segmentos. As pontas já são tratadas por vértice/face.
export function separarArestas(A, B, C, D, espessura) {
  const ab = V.sub(B.p,A.p), cd = V.sub(D.p,C.p), ac = V.sub(C.p,A.p);
  let normal = V.cross(ab,cd), s, t;
  const det = V.dot(normal,normal);
  if (det < 1e-18) {
    // Paralelas: usar o meio do intervalo comum projetado sobre a primeira.
    const l2=V.dot(ab,ab), proj=V.dot(ab,cd);
    if (l2<1e-16 || Math.abs(proj)<1e-16) return false;
    const x=V.dot(ac,ab)/l2, y=x+proj/l2;
    const de=Math.max(0,Math.min(x,y)), ate=Math.min(1,Math.max(x,y));
    if (ate<=de) return false;
    s=(de+ate)/2;
    t=(s-x)/(y-x);
    normal=V.sub(V.mul(ab,s),V.add(ac,V.mul(cd,t)));
  } else {
    s = V.dot(V.cross(ac,cd),normal)/det;
    t = V.dot(V.cross(ac,ab),normal)/det;
  }
  if (s<=0 || s>=1 || t<=0 || t>=1) return false;
  // Usar os mesmos pontos materiais no passo anterior, inclusive se
  // segmentos quase paralelos inverterem a orientação da normal.
  const antes = V.add(V.sub(A.anterior,C.anterior),
    V.sub(V.mul(V.sub(B.anterior,A.anterior),s),V.mul(V.sub(D.anterior,C.anterior),t)));
  if (V.dot(normal,normal)<1e-22) normal=V.sub(antes,V.mul(ab,V.dot(antes,ab)/V.dot(ab,ab)));
  if (V.dot(normal,normal)<1e-22) return false;
  const lado = V.dot(antes,normal);
  const n = V.mul(normal,(lado<0 ? -1 : 1)/V.len(normal));
  const falta = espessura + V.dot(ac,n);
  if (falta<=0) return false;
  const peso = (1-s)**2*A.livre + s*s*B.livre + (1-t)**2*C.livre + t*t*D.livre;
  if (!peso) return false;
  for (let k=0;k<3;k++) {
    const d = falta*n[k]/peso;
    if(A.livre) A.p[k] += (1-s)*d;
    if(B.livre) B.p[k] += s*d;
    if(C.livre) C.p[k] -= (1-t)*d;
    if(D.livre) D.p[k] -= t*d;
  }
  return true;
}

// Caixas varridas entre dois passos, incluindo a diagonal de cada par de triângulos.
// Cada par é examinado uma vez, na primeira célula comum às duas caixas.
function colisaoArestas(pontos,w,espessura) {
  const grade = new Map(), passo=.026, r=espessura*.5;
  let contatos=0;
  function inserir(i,j) {
    const a=pontos[i], b=pontos[j];
    const baixo = k => Math.min(a.p[k],b.p[k],a.anterior[k],b.anterior[k])-r;
    const alto = k => Math.max(a.p[k],b.p[k],a.anterior[k],b.anterior[k])+r;
    const x=baixo(0), y=baixo(1), z=baixo(2), X=alto(0), Y=alto(1), Z=alto(2);
    const cx=Math.floor(x/passo),cy=Math.floor(y/passo),cz=Math.floor(z/passo);
    const e={i,j,x,y,z,X,Y,Z,cx,cy,cz};
    const vizinho = (m,n) => Math.abs(m%w-n%w)<=1 && Math.abs(Math.floor(m/w)-Math.floor(n/w))<=1;
    for(let u=cx;u<=X/passo;u++) for(let v=cy;v<=Y/passo;v++) for(let h=cz;h<=Z/passo;h++){
      const id=(u*4096+v)*4096+h;
      let lista=grade.get(id);
      if(!lista) grade.set(id,lista=[]);
      for(const f of lista){
        if(f.X<x||f.x>X||f.Y<y||f.y>Y||f.Z<z||f.z>Z) continue;
        if(u!==Math.max(cx,f.cx)||v!==Math.max(cy,f.cy)||h!==Math.max(cz,f.cz)) continue;
        if(vizinho(i,f.i)||vizinho(i,f.j)||vizinho(j,f.i)||vizinho(j,f.j)) continue;
        if(separarArestas(a,b,pontos[f.i],pontos[f.j],espessura)) contatos++;
      }
      lista.push(e);
    }
  }
  for(let k=0;k<pontos.length;k++){
    if((k+1)%w) inserir(k,k+1);
    if(k+w<pontos.length){
      inserir(k,k+w);
      if((k+1)%w) inserir(k,k+w+1);
    }
  }
  return contatos;
}

// Busca espacial por célula. Só entram no teste fino vértices de outra região
// da grade que podem tocar a face durante este passo.
export function autocolisao(pontos, w, espessura) {
  const celula = .032, grade = new Map();
  const chave = (x,y,z) => (x * 4096 + y) * 4096 + z;
  const indice = x => Math.floor(x / celula);
  let margem = espessura, contatos = 0;
  for (let k=0; k<pontos.length; k++) {
    const {p, anterior} = pontos[k];
    const id = chave(indice(p[0]), indice(p[1]), indice(p[2]));
    if (!grade.has(id)) grade.set(id, []);
    grade.get(id).push(k);
    for (let t=0; t<3; t++) margem = Math.max(margem, espessura + 2*Math.abs(p[t]-anterior[t]));
  }
  function face(i,j,k) {
    const A=pontos[i], B=pontos[j], C=pontos[k], a=A.p, b=B.p, c=C.p;
    const min = t => indice(Math.min(a[t],b[t],c[t])-margem);
    const max = t => indice(Math.max(a[t],b[t],c[t])+margem);
    const x1=max(0), y1=max(1), z1=max(2), y0=min(1), z0=min(2);
    for (let x=min(0); x<=x1; x++) for(let y=y0; y<=y1; y++) for(let z=z0; z<=z1; z++) {
      const lista = grade.get(chave(x,y,z));
      if (!lista) continue;
      for (const l of lista) {
        const vizinho = m => Math.abs(l%w-m%w)<=1 && Math.abs(Math.floor(l/w)-Math.floor(m/w))<=1;
        if (vizinho(i)||vizinho(j)||vizinho(k)) continue;
        const P=pontos[l], p=P.p;
        if (p[0]<Math.min(a[0],b[0],c[0])-margem || p[0]>Math.max(a[0],b[0],c[0])+margem ||
            p[1]<Math.min(a[1],b[1],c[1])-margem || p[1]>Math.max(a[1],b[1],c[1])+margem ||
            p[2]<Math.min(a[2],b[2],c[2])-margem || p[2]>Math.max(a[2],b[2],c[2])+margem) continue;
        const ab=V.sub(b,a), ac=V.sub(c,a), ap=V.sub(p,a), normal=V.cross(ab,ac);
        const area2=V.dot(normal,normal);
        if (area2<1e-18) continue;
        const v=V.dot(V.cross(ap,ac),normal)/area2, u=V.dot(V.cross(ab,ap),normal)/area2;
        const r=1-v-u;
        if (Math.min(r,v,u)<-1e-7) continue;
        // Conservar o lado da camada anterior mesmo se o vértice já passou pelo plano.
        const lado = V.dot(V.sub(P.anterior,A.anterior),V.cross(V.sub(B.anterior,A.anterior),V.sub(C.anterior,A.anterior)));
        const n=V.mul(normal,(lado<0?-1:1)/Math.sqrt(area2));
        const falta=espessura-V.dot(n,ap);
        const peso=P.livre+A.livre*r*r+B.livre*v*v+C.livre*u*u;
        if (falta<=0 || !peso) continue;
        contatos++;
        for (let t=0;t<3;t++) {
          const d=n[t]*falta/peso;
          if (P.livre) p[t]+=P.livre*d;
          if (A.livre) a[t]-=A.livre*r*d;
          if (B.livre) b[t]-=B.livre*v*d;
          if (C.livre) c[t]-=C.livre*u*d;
        }
      }
    }
  }
  for(let i=0; i<pontos.length-w; i++) if ((i+1)%w) {
    face(i,i+1,i+w+1);
    face(i,i+w+1,i+w);
  }
  return contatos + colisaoArestas(pontos,w,espessura);
}

// Contato por planos locais. Atrito estático mantém a posição tangencial de apoio.
// Cada amostra fornece a posição inicial, normal externa e limite do lado sólido.
export function assentar(nu,nv,amostra,{gramatura=380,passo=.014,atrito=.85,espessura=.008,acomodar}={}){
  const pontos=[], fios=[], w=nu+1, dt=1/90, massa=gramatura*.001*passo*passo;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const {p,n,limite,fixo=false}=amostra(i/nu,j/nv);
    const k=pontos.length;
    pontos.push({p,anterior:p.slice(),n,limite,livre:fixo?0:1});
    // Tração, cisalhamento nas diagonais e resistência à dobra entre segundos vizinhos.
    const ligar=(l,c)=>fios.push({a:pontos[k],b:pontos[l],d:V.len(V.sub(p,pontos[l].p)),alfa:c*massa/(dt*dt),lambda:0});
    if(i)ligar(k-1,.012);
    if(j)ligar(k-w,.012);
    if(i&&j)ligar(k-w-1,.09);
    if(i<nu&&j)ligar(k-w+1,.09);
    if(i>1)ligar(k-2,.7);
    if(j>1)ligar(k-w*2,.7);
  }
  for(let t=0;t<22;t++){
    for(const {p,anterior,livre} of pontos)if(livre){
      for(let a=0;a<3;a++){
        const x=p[a];p[a]+=(x-anterior[a])*.64;anterior[a]=x;
      }
      p[1]-=9.81*dt*dt;
    }
    for(const f of fios)f.lambda=0;
    for(let it=0;it<5;it++){
      for(const f of fios){
        const {a,b,d,alfa}=f,x=a.p[0]-b.p[0],y=a.p[1]-b.p[1],z=a.p[2]-b.p[2];
        const l=Math.sqrt(x*x+y*y+z*z);
        if(l<1e-10)continue;
        const dl=(d-l-alfa*f.lambda)/(a.livre+b.livre+alfa);
        f.lambda+=dl;
        for(let k=0;k<3;k++){
          const delta=(a.p[k]-b.p[k])*dl/l;
          a.p[k]+=a.livre*delta;b.p[k]-=b.livre*delta;
        }
      }
      if(it===4) autocolisao(pontos,w,espessura);
      for(const {p,n,limite,anterior,livre} of pontos)if(livre && n){
        const d=limite-V.dot(p,n);
        if(d<=0)continue;
        const v=V.sub(p,anterior),vn=V.dot(v,n);
        for(let a=0;a<3;a++)p[a]+=n[a]*d-atrito*(v[a]-vn*n[a]);
      }
    }
  }
  if (acomodar) for (const {p} of pontos) acomodar(p);
  return (u,v)=>{
    const x=u*nu,y=v*nv,i=Math.min(nu-1,Math.floor(x)),j=Math.min(nv-1,Math.floor(y)),k=j*w+i;
    return [0,1,2].map(a=>{
      const linha=l=>lerp(pontos[l].p[a],pontos[l+1].p[a],x-i);
      return lerp(linha(k),linha(k+w),y-j);
    });
  };
}
