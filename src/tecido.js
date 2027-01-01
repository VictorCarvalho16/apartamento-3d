// Relaxação XPBD na montagem. A grade final é compartilhada pela malha, bainha e bake.
import { V, lerp, smooth } from './geometry.js';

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
  // faixas de 2 cm em x: a consulta só olha os triângulos da faixa dela
  const faixa=x=>Math.floor(x/.02), faixas=new Map();
  for(const f of faces) for(let k=faixa(f.min);k<=faixa(f.max);k++){
    if(!faixas.has(k))faixas.set(k,[]);
    faixas.get(k).push(f);
  }
  return (x,z) => {
    let y=-Infinity;
    for(const {a,u,v,det,min,max} of faixas.get(faixa(x)) ?? []){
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

// Código da célula em um inteiro pequeno, que o Map acha mais depressa. Só repete a cada 1024 células, bem além de qualquer pano.
const celulaDe = (x,y,z) => (x&1023)<<20 | (y&1023)<<10 | (z&1023);

// Caixas varridas entre dois passos, incluindo a diagonal de cada par de triângulos.
// Cada par é examinado uma vez, na primeira célula comum às duas caixas.
function colisaoArestas(pontos,w,espessura) {
  const grade = new Map(), passo=.026, r=espessura*.5;
  const coluna=Int32Array.from(pontos,(_,k)=>k%w), linha=Int32Array.from(pontos,(_,k)=>Math.floor(k/w));
  let contatos=0;
  function inserir(i,j) {
    const a=pontos[i], b=pontos[j];
    const baixo = k => Math.min(a.p[k],b.p[k],a.anterior[k],b.anterior[k])-r;
    const alto = k => Math.max(a.p[k],b.p[k],a.anterior[k],b.anterior[k])+r;
    const x=baixo(0), y=baixo(1), z=baixo(2), X=alto(0), Y=alto(1), Z=alto(2);
    const cx=Math.floor(x/passo),cy=Math.floor(y/passo),cz=Math.floor(z/passo);
    const e={i,j,x,y,z,X,Y,Z,cx,cy,cz};
    const vizinho = (m,n) => { const c=coluna[m]-coluna[n], l=linha[m]-linha[n]; return c<=1 && c>=-1 && l<=1 && l>=-1; };
    for(let u=cx;u<=X/passo;u++) for(let v=cy;v<=Y/passo;v++) for(let h=cz;h<=Z/passo;h++){
      const id=celulaDe(u,v,h);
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
  const coluna=Int32Array.from(pontos,(_,k)=>k%w), linha=Int32Array.from(pontos,(_,k)=>Math.floor(k/w));
  const indice = x => Math.floor(x / celula);
  let margem = espessura, contatos = 0;
  for (let k=0; k<pontos.length; k++) {
    const {p, anterior} = pontos[k];
    const id = celulaDe(indice(p[0]), indice(p[1]), indice(p[2]));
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
      const lista = grade.get(celulaDe(x,y,z));
      if (!lista) continue;
      for (const l of lista) {
        const vizinho = m => { const c=coluna[l]-coluna[m], d=linha[l]-linha[m]; return c<=1 && c>=-1 && d<=1 && d>=-1; };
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
export function assentar(nu,nv,amostra,{gramatura=380,passo=.014,atrito=.85,espessura=.008,acomodar,superficie}={}){
  const pontos=[], fios=[], w=nu+1, dt=1/90, massa=gramatura*.001*passo*passo;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const {p,n,limite,fixo=false,solto=false}=amostra(i/nu,j/nv);
    const k=pontos.length;
    pontos.push({p,anterior:p.slice(),n,limite,solto,livre:fixo?0:1});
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
      // sobre dobras, ninguém anda mais de 1,2 cm por passo: um salto maior cairia do outro lado de uma prega
      if(superficie) for(const {p,anterior} of pontos) for(let a=0;a<3;a++) p[a]=Math.max(anterior[a]-.012,Math.min(anterior[a]+.012,p[a]));
      if(it===4 && !(superficie && t%2)) autocolisao(pontos,w,espessura);
      for(const {p,n,limite,anterior,livre,solto} of pontos)if(livre && n){
        // solto: o pano pendurado encosta na superfície de baixo como ela ficou, com as dobras dela, e não em um plano
        if(solto){
          const c=superficie(p);
          if(c){
            // o empurrão não pode virar velocidade, senão o pano salta de uma dobra para outra
            for(let a=0;a<3;a++)anterior[a]+=c[0]*c[1][a];
            encostar(p,anterior,0,...c[1],c[0],.5);
          }
          continue;
        }
        const d=limite-V.dot(p,n);
        if(d<=0)continue;
        const v=V.sub(p,anterior),vn=V.dot(v,n);
        for(let a=0;a<3;a++)p[a]+=n[a]*d-atrito*(v[a]-vn*n[a]);
      }
    }
  }
  // Quem ficou preso atrás de uma dobra sai dela depois que os fios param de puxar.
  if (superficie) for (const {p,solto} of pontos) if (solto) for (let i=0;i<4;i++) {
    const c=superficie(p);
    if(!c)break;
    for(let a=0;a<3;a++)p[a]+=c[0]*c[1][a];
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

// ---------- tecido que já nasce perto do lugar: almofadas, edredom e cortinas
// Mesma relaxação XPBD, em vetores simples porque estas malhas têm mais pontos.
// P: x,y,z de cada ponto · livre: 0 prende o ponto · fios: [a, b, comprimento, folga elástica]
// contato(k, P, antes): corrige o ponto k se ele entrou em alguma coisa · cada: restrição extra por passo (volume, autocolisão)
export function relaxar(P, livre, fios, { passos = 40, voltas = 6, inercia = .9, peso = 1, contato, cada } = {}) {
  const n = livre.length, m = fios.length, dt = 1 / 90, queda = 9.81 * dt * dt * peso, antes = Float64Array.from(P);
  const A = Int32Array.from(fios, f => f[0] * 3), B = Int32Array.from(fios, f => f[1] * 3), D = Float64Array.from(fios, f => f[2]), F = Float64Array.from(fios, f => f[3]), L = new Float64Array(m), WA = Uint8Array.from(fios, f => livre[f[0]]), WB = Uint8Array.from(fios, f => livre[f[1]]);
  for (let t = 0; t < passos; t++) {
    for (let k = 0, i = 0; k < n; k++, i += 3) if (livre[k]) for (let e = 0; e < 3; e++) {
      const x = P[i + e]; P[i + e] += (x - antes[i + e]) * inercia - (e === 1 ? queda : 0); antes[i + e] = x;
    }
    L.fill(0);
    for (let v = 0; v < voltas; v++) {
      for (let f = 0; f < m; f++) {
        const a = A[f], b = B[f], wa = WA[f], wb = WB[f]; if (!(wa + wb)) continue;
        const x = P[a] - P[b], y = P[a + 1] - P[b + 1], z = P[a + 2] - P[b + 2], l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-9) continue;
        const dl = (D[f] - l - F[f] * L[f]) / (wa + wb + F[f]), q = dl / l; L[f] += dl;
        P[a] += wa * x * q; P[a + 1] += wa * y * q; P[a + 2] += wa * z * q; P[b] -= wb * x * q; P[b + 1] -= wb * y * q; P[b + 2] -= wb * z * q;
      }
      cada?.(P, antes, t, v);
      if (contato && (v & 1 || v === voltas - 1)) for (let k = 0; k < n; k++) if (livre[k]) contato(k, P, antes);
    }
  }
  return P;
}

// Empurra o ponto para fora ao longo da normal e segura o deslize, como o pano segura no estofado.
export function encostar(P, antes, i, nx, ny, nz, falta, atrito) {
  const x = P[i] - antes[i], y = P[i + 1] - antes[i + 1], z = P[i + 2] - antes[i + 2], v = x * nx + y * ny + z * nz;
  P[i] += nx * falta - atrito * (x - v * nx); P[i + 1] += ny * falta - atrito * (y - v * ny); P[i + 2] += nz * falta - atrito * (z - v * nz);
}

// Fios de uma grade: trama, viés e dobra. Folgas maiores = pano mais mole. comprimento(i, j, di, dj): tamanho em repouso.
export function fiosDaGrade(nu, nv, comprimento, { trama = .001, vies = .02, dobra = .3 } = {}, id = (i, j) => j * (nu + 1) + i) {
  const fios = [], liga = (i, j, di, dj, k) => { const u = i + di, v = j + dj; if (u < 0 || u > nu || v > nv) return; const a = id(i, j), b = id(u, v), l = comprimento(i, j, di, dj); if (a !== b && l > 1e-7) fios.push([a, b, l, k]); };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { liga(i, j, 1, 0, trama); liga(i, j, 0, 1, trama); liga(i, j, 1, 1, vies); liga(i, j, -1, 1, vies); liga(i, j, 2, 0, dobra); liga(i, j, 0, 2, dobra); }
  return fios;
}

// Triângulos já montados perto de uma caixa, para um objeto mole assentar neles. alcance: até onde procurar a superfície mais próxima.
export function apoiosPerto(b, min, max, alcance = .02) {
  const tri = [];
  for (const p of b.patches) {
    if (p.tri || p.zone !== b.zone) continue; const { P, N, nu, nv } = p, w = nu + 1;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const e = i % 3; if (P[i] < lo[e]) lo[e] = P[i]; if (P[i] > hi[e]) hi[e] = P[i]; }
    if (lo.some((v, e) => v > max[e]) || hi.some((v, e) => v < min[e])) continue;
    const face = (i, j, k) => {
      const t = { v: [i, j, k].map(q => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]]), n: [i, j, k].map(q => [N[q * 3], N[q * 3 + 1], N[q * 3 + 2]]), almofada: !!p.almofada, cede: p.cede };
      t.lo = [0, 1, 2].map(e => Math.min(t.v[0][e], t.v[1][e], t.v[2][e])); t.hi = [0, 1, 2].map(e => Math.max(t.v[0][e], t.v[1][e], t.v[2][e]));
      if (t.lo.some((v, e) => v > max[e]) || t.hi.some((v, e) => v < min[e])) return;
      const x = V.cross(V.sub(t.v[1], t.v[0]), V.sub(t.v[2], t.v[0])); if (V.dot(x, x) > 1e-18) tri.push(t);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * w + i; face(k, k + 1, k + w + 1); face(k, k + w + 1, k + w); }
  }
  const grade = new Map(), c = alcance, id = celulaDe, q = (v, e) => Math.floor((v - min[e]) / c);
  for (const t of tri) { const a = [0, 1, 2].map(e => Math.max(0, q(t.lo[e] - alcance, e))), z = [0, 1, 2].map(e => Math.min(q(max[e], e), q(t.hi[e] + alcance, e)));
    for (let x = a[0]; x <= z[0]; x++) for (let y = a[1]; y <= z[1]; y++) for (let w = a[2]; w <= z[2]; w++) { const k = id(x, y, w); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(t); } }
  // menor distância que os pontos andam na direção d até uma superfície virada para eles, em até 60 cm; Infinity se não há nenhuma
  const alcancar = (ps, d) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of ps) for (let e = 0; e < 3; e++) { const q = p[e] + d[e] * .6; lo[e] = Math.min(lo[e], p[e], q); hi[e] = Math.max(hi[e], p[e], q); }
    let perto = Infinity; for (const t of tri) {
      if (t.almofada || V.dot(t.n[0], d) > -.5 || t.lo.some((v, e) => v > hi[e]) || t.hi.some((v, e) => v < lo[e])) continue;
      const [a, p, r] = t.v, e = V.sub(p, a), f = V.sub(r, a), h = V.cross(d, f), k = V.dot(e, h); if (Math.abs(k) < 1e-12) continue;
      for (const o of ps) { const x = o[0] - a[0], y = o[1] - a[1], z = o[2] - a[2], u = (x * h[0] + y * h[1] + z * h[2]) / k; if (u < 0 || u > 1) continue; const g0 = y * e[2] - z * e[1], g1 = z * e[0] - x * e[2], g2 = x * e[1] - y * e[0], w = (d[0] * g0 + d[1] * g1 + d[2] * g2) / k; if (w < 0 || u + w > 1) continue; const l = (f[0] * g0 + f[1] * g1 + f[2] * g2) / k; if (l > 0 && l < perto) perto = l; }
    }
    return perto;
  };
  // superfície mais próxima: [distância com sinal, normal para fora]
  const perto = (x, y, z) => {
    const lista = grade.get(id(q(x, 0), q(y, 1), q(z, 2))); if (!lista) return null; const p = [x, y, z]; let d2 = alcance * alcance, r = null;
    for (const t of lista) { let f = 0; for (let e = 0; e < 3; e++) { const g = Math.max(t.lo[e] - p[e], p[e] - t.hi[e], 0); f += g * g; } if (f >= d2) continue; const s = pesos(p, t.v), c = [0, 1, 2].map(e => t.v[0][e] * s[0] + t.v[1][e] * s[1] + t.v[2][e] * s[2]), g = V.sub(p, c), l = V.dot(g, g); if (l < d2) { d2 = l; r = [t, s, g]; } }
    if (!r) return null; const [t, s, g] = r, n = V.norm([0, 1, 2].map(e => t.n[0][e] * s[0] + t.n[1][e] * s[1] + t.n[2][e] * s[2])), lado = V.dot(g, n) < 0 ? -1 : 1, l = Math.sqrt(d2);
    return [lado * l, l > 1e-5 ? V.mul(g, lado / l) : n, t.cede];
  };
  return { vazio: !tri.length, alcancar, perto };
}
// pesos dos três cantos no ponto do triângulo mais próximo de p
function pesos(p, [a, b, c]) {
  const ab = V.sub(b, a), ac = V.sub(c, a), ap = V.sub(p, a), d1 = V.dot(ab, ap), d2 = V.dot(ac, ap); if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = V.sub(p, b), d3 = V.dot(ab, bp), d4 = V.dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = V.sub(p, c), d5 = V.dot(ab, cp), d6 = V.dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return [0, 1 - w, w]; }
  const k = 1 / (va + vb + vc); return [1 - (vb + vc) * k, vb * k, vc * k];
}

// Almofada solta: desenha com desenhar(b), desce até o assento, recosta até o encosto e só então o recheio cede onde encosta.
// Vertical (menos de 3 graus), não há lado para recostar: mantém a orientação, mas desce, sai do braço e do encosto e cede igual.
// Sem nada embaixo, ou inclinada e sem nada atrás, fica como foi desenhada.
export function assentarAlmofada(b, desenhar, inclina) {
  const antes = b.patches.length, semente = b.seed, desenha = () => { b.patches.length = antes; b.seed = semente; desenhar(); return b.patches.slice(antes); };
  let malhas = desenha(); const [F, G] = malhas, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const { P } of [F, G]) for (let i = 0; i < P.length; i++) { const e = i % 3; lo[e] = Math.min(lo[e], P[i]); hi[e] = Math.max(hi[e], P[i]); }
  const obj = { patches: b.patches.slice(0, antes), zone: b.zone }, reta = Math.abs(inclina) < 3, folga = reta ? .8 : .3, ap = apoiosPerto(obj, lo.map((v, e) => v - (e === 1 ? .12 : folga)), hi.map(v => v + folga)); if (ap.vazio) return;
  for (const m of malhas) m.almofada = true;
  // para onde a parte de cima pende, na horizontal
  const o = b.stack.reduceRight((p, f) => f(p), [0, 0, 0]), topo = b.stack.reduceRight((p, f) => f(p), [0, 1, 0]), frente = b.stack.reduceRight((p, f) => f(p), [0, 0, 1]); let d = V.sub(frente, o); d[1] = 0; if (Math.abs(V.len(V.sub(topo, o)) - 1) > .5) return; d = V.mul(V.norm(d), Math.sign(inclina) || 1);
  const pontos = [F, G].flatMap(({ P }) => Array.from({ length: Math.ceil(P.length / 21) }, (_, i) => [P[i * 21], P[i * 21 + 1], P[i * 21 + 2]])), recuo = .08;
  const menor = (ps, dir, r = recuo) => ap.alcancar(ps.map(p => V.sub(p, V.mul(dir, r))), dir) - r;
  const base = Math.min(...pontos.map(p => p[1])), pe = pontos.filter(p => p[1] < base + .06), cai = menor(pe, [0, -1, 0]); if (!(cai < .1)) return;
  const ponta = pe.reduce((a, p) => (p[1] < a[1] ? p : a)), lado = [d[2], 0, -d[0]], graus = Math.PI / 180, limite = Math.max(0, 31 - Math.abs(inclina)) * graus;
  let braco = 0; const pose = (ang, x, y) => { const s = Math.sin(ang), c = Math.cos(ang), vira = (v) => { const h = V.dot(v, d), l = V.dot(v, lado); return V.add(V.add(V.mul(d, h * c + v[1] * s), [0, v[1] * c - h * s, 0]), V.mul(lado, l)); }, f = (p) => V.add(V.add(ponta, vira(V.sub(p, ponta))), [d[0] * x + lado[0] * braco, y, d[2] * x + lado[2] * braco]); f.n = vira; return f; };
  let ang = 0, x = 0, y = -cai;
  const afastar = (q) => { // do braço do sofá, se ela nasceu dentro dele
    const alto = q.filter(p => p[1] > base + .06), meio = alto.reduce((s, p) => s + V.dot(p, lado), 0) / alto.length, a = menor(alto.filter(p => V.dot(p, lado) >= meio), lado, .16), c = menor(alto.filter(p => V.dot(p, lado) <= meio), V.mul(lado, -1), .16); // cada metade só procura o braço do seu lado
    // pontos do outro lado do braço dão uma folga falsa, sempre maior; sem espaço dos dois lados, fica no meio
    if (a < 0 && !(c < 0 && c > a)) braco += c < 0 || c > -a ? a - .012 : (a - c) / 2; else if (c < 0) braco += a < 0 || a > -c ? .012 - c : (a - c) / 2;
  };
  if (reta) { // sem lado para recostar: o menor passo que a tira do encosto e do braço, e desce. Na base, tocar o assento não conta
    const todos = [F, G].flatMap(({ P }) => Array.from({ length: P.length / 3 }, (_, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])), passos = []; // todos os pontos: o contato só enxerga 2 cm além da superfície
    for (let i = -25; i <= 25; i++) for (let j = -25; j <= 25; j++) if (i * i + j * j <= 625) passos.push([i * .02, j * .02]);
    passos.sort((p, q) => Math.hypot(...p) - Math.hypot(...q) || p[0] - q[0] || p[1] - q[1]);
    const cabe = passos.find(([u, v]) => todos.every(([px, py, pz]) => { const c = ap.perto(px + d[0] * u + lado[0] * v, py + y, pz + d[2] * u + lado[2] * v); return !c || c[0] > -.003 || (py < base + .06 && c[1][1] > .6); }));
    if (cabe) [x, braco] = cabe; const desce = menor(pe.map(pose(0, x, y)), [0, -1, 0]); if (Number.isFinite(desce)) y -= desce;
  } else for (let i = 0; i < 7; i++) { // gira até o encosto; o que faltar depois do limite, desliza
    afastar(pontos.map(pose(ang, x, y)));
    const f = pose(ang, x, y), q = pontos.map(f), alto = q.filter(p => p[1] > base + .12), falta = menor(alto, d); if (!Number.isFinite(falta)) { if (!i) return; break; }
    const giro = Math.max(-ang, Math.min(limite - ang, Math.atan(falta / (hi[1] - lo[1] - .1)))); ang += giro; if (Math.abs(giro) < .002) x += falta * .9;
    const g = pose(ang, x, y), desce = menor(pe.map(g), [0, -1, 0]); if (Number.isFinite(desce)) y -= desce; if (Math.abs(giro) < .004 && Math.abs(falta) < .004) break;
  }
  // o peso afunda a base; o contato devolve o que passar do assento e do encosto
  const pilha = b.stack; b.stack = [pose(ang, reta ? x : x + .01, y - .025), ...pilha]; try { malhas = desenha(); } finally { b.stack = pilha; }
  for (const m of malhas) m.almofada = true;

  // as duas faces dividem os pontos da borda; por dentro, o recheio liga uma à outra
  const [A, B, vivo] = malhas, { nu, nv } = A, w = nu + 1, n = w * (nv + 1), id = [], borda = (k) => { const i = k % w, j = k / w | 0; return !i || !j || i === nu || j === nv; };
  let total = n; for (let k = 0; k < n; k++) id[k] = borda(k) ? k : total++;
  const P = new Float64Array(total * 3); for (let k = 0; k < n; k++) for (let e = 0; e < 3; e++) { P[id[k] * 3 + e] = B.P[k * 3 + e]; P[k * 3 + e] = A.P[k * 3 + e]; }
  const longe = (a, c) => Math.hypot(P[a * 3] - P[c * 3], P[a * 3 + 1] - P[c * 3 + 1], P[a * 3 + 2] - P[c * 3 + 2]), malha = { trama: .01, vies: .06, dobra: .15 };
  const fios = [(k) => k, (k) => id[k]].flatMap(de => { const g = (i, j) => de(j * w + i); return fiosDaGrade(nu, nv, (i, j, di, dj) => longe(g(i, j), g(i + di, j + dj)), malha, g); });
  for (let k = 0; k < n; k++) if (!borda(k)) fios.push([k, id[k], longe(k, id[k]), .2]);
  const R = Float64Array.from(P), livre = new Uint8Array(total).fill(1), pano = .0035;
  // O recheio amassa e tende a voltar à forma, e uma face não atravessa a outra: senão o canto dobra do avesso e fica sem luz.
  const pares = []; for (let k = 0; k < n; k++) if (!borda(k)) { const c = id[k], l = longe(k, c), d = [0, 1, 2].map(e => (R[k * 3 + e] - R[c * 3 + e]) / (l || 1)); pares.push([k * 3, c * 3, l * .5, d]); }
  const forma = new Float64Array(total); for (let k = 0; k < n; k++) { const u = Math.abs(2 * (k % w) / nu - 1), v = Math.abs(2 * (k / w | 0) / nv - 1); forma[k] = forma[id[k]] = .012 + .08 * smooth(.45, .9, Math.min(u, v)); } // o canto, com pouco enchimento, é o que mais segura a forma
  const separar = (P) => { for (let i = 0; i < P.length; i++) P[i] += (R[i] - P[i]) * forma[i / 3 | 0]; for (const [a, c, l, d] of pares) { const f = (l - (P[a] - P[c]) * d[0] - (P[a + 1] - P[c + 1]) * d[1] - (P[a + 2] - P[c + 2]) * d[2]) / 2; if (f > 0) for (let e = 0; e < 3; e++) { P[a + e] += f * d[e]; P[c + e] -= f * d[e]; } } };
  const fora = (k) => { const c = ap.perto(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); return c && c[0] < pano ? c : null; };
  relaxar(P, livre, fios, { passos: 20, voltas: 6, inercia: .8, cada: separar, contato(k, P, a) { const c = fora(k); if (c) encostar(P, a, k * 3, ...c[1], pano - c[0], .9); } });
  if (vivo) { // a costura acompanha o ponto da borda mais próximo de cada anel
    const Q = vivo.P, anel = vivo.nu + 1, beira = []; for (let k = 0; k < n; k++) if (borda(k)) beira.push(k);
    for (let j = 0; j <= vivo.nv; j++) { const m = [0, 0, 0]; for (let i = 0; i < anel; i++) for (let e = 0; e < 3; e++) m[e] += Q[(j * anel + i) * 3 + e] / anel; let s = 0; const mv = [0, 0, 0]; for (const k of beira) { const l = Math.hypot(R[k * 3] - m[0], R[k * 3 + 1] - m[1], R[k * 3 + 2] - m[2]), c = 1 / (l * l * l * l + 1e-10); s += c; for (let e = 0; e < 3; e++) mv[e] += c * (P[k * 3 + e] - R[k * 3 + e]); } for (let i = 0; i < anel; i++) for (let e = 0; e < 3; e++) Q[(j * anel + i) * 3 + e] += mv[e] / s; }
  }
  for (const [m, de] of [[A, (k) => k], [B, (k) => id[k]]]) { for (let k = 0; k < n; k++) for (let e = 0; e < 3; e++) m.P[k * 3 + e] = P[de(k) * 3 + e]; normaisDaGrade(m); }
  b.stack = []; try { b.patches.length = antes; for (const m of [A, B]) { b.emit(nu, nv, m.P, m.N, m.UV, m.mat, m.tint, 90); b.patches.at(-1).almofada = true; } if (vivo) b.patches.push(vivo); } finally { b.stack = pilha; } // o tamanho no mapa de luz sai da forma final
  pesar(b, b.patches.slice(antes), ap);
}
// recalcula as normais pela malha final, do mesmo lado em que estavam
export function normaisDaGrade({ P, N, nu, nv }) {
  const w = nu + 1, g = (i, j) => { const k = (Math.min(nv, Math.max(0, j)) * w + Math.min(nu, Math.max(0, i))) * 3; return [P[k], P[k + 1], P[k + 2]]; }; let lado = 0; const novas = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = (j * w + i) * 3, m = V.norm(V.cross(V.sub(g(i + 1, j), g(i - 1, j)), V.sub(g(i, j + 1), g(i, j - 1)))); lado += V.dot(m, [N[k], N[k + 1], N[k + 2]]); novas.push(m); }
  novas.forEach((m, k) => { if (V.dot(m, m) > .5) N.set(lado < 0 ? V.mul(m, -1) : m, k * 3); });
}

// ---------- estofado que cede
// Divide cada quadrado da grade em k x k sem mudar a forma nem o tamanho no mapa de luz: só dá pontos para o estofado poder ceder.
function refinar(p, k) {
  delete p.refina;
  const { nu, nv } = p, w = nu + 1, U = nu * k, W = nv * k, grade = (A, c) => {
    const R = new Float32Array((U + 1) * (W + 1) * c);
    for (let j = 0, q = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const x = Math.min(nu - 1, i / k | 0), y = Math.min(nv - 1, j / k | 0), a = i / k - x, d = j / k - y, o = y * w + x; for (let e = 0; e < c; e++) R[q++] = lerp(lerp(A[o * c + e], A[(o + 1) * c + e], a), lerp(A[(o + w) * c + e], A[(o + w + 1) * c + e], a), d); }
    return R;
  }, linha = (s, n) => Array.from({ length: n * k + 1 }, (_, i) => { const x = Math.min(n - 1, i / k | 0); return lerp(s[x], s[x + 1], i / k - x); });
  const N = grade(p.N, 3); for (let i = 0; i < N.length; i += 3) N.set(V.norm([N[i], N[i + 1], N[i + 2]]), i);
  Object.assign(p, { P: grade(p.P, 3), N, UV: grade(p.UV, 2), su: linha(p.su, nu), sv: linha(p.sv, nv), nu: U, nv: W });
}

// Afunda superfícies onde algo as aperta. golpes: [ponto, deslocamento]. Perto do ponto o deslocamento é inteiro; em volta, o pano é puxado junto.
// O deslocamento só depende da posição: faces vizinhas e costuras continuam unidas.
export function ceder(patches, golpes, raio = .05, nucleo = .015) {
  if (!golpes.length) return; for (const p of patches) if (p.refina) refinar(p, p.refina);
  const fim = nucleo + 2.5 * raio, lo = [0, 1, 2].map(e => Math.min(...golpes.map(g => g[0][e])) - fim), hi = [0, 1, 2].map(e => Math.max(...golpes.map(g => g[0][e])) + fim), forca = golpes.map(g => V.len(g[1]));
  for (const m of patches) for (const p of [m, ...(m.detalhes ?? [])]) {
    const { P, N } = p, quanto = new Float32Array(P.length / 3); let mexeu = false;
    for (let i = 0; i < P.length; i += 3) {
      if (P[i] < lo[0] || P[i] > hi[0] || P[i + 1] < lo[1] || P[i + 1] > hi[1] || P[i + 2] < lo[2] || P[i + 2] > hi[2]) continue; let maior = 0, g = null;
      for (let k = 0; k < golpes.length; k++) { if (forca[k] <= maior) continue; const c = golpes[k][0], r = Math.hypot(P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]); if (r > fim) continue; const f = forca[k] * Math.exp(-((Math.max(0, r - nucleo) / raio) ** 2)); if (f > maior) { maior = f; g = k; } }
      if (g === null) continue; const d = golpes[g][1], f = maior / forca[g]; for (let e = 0; e < 3; e++) P[i + e] += d[e] * f; quanto[i / 3] = maior; mexeu = true;
    }
    if (!mexeu || p.nu < 5) continue; // o cordão é fino: a normal dele continua servindo
    const antes = N.slice(); normaisDaGrade(p); // longe da marca, vale a normal desenhada, que combina com a da face vizinha
    for (let k = 0; k < quanto.length; k++) { const f = smooth(0, .002, quanto[k]), i = k * 3; N.set(V.norm([0, 1, 2].map(e => lerp(antes[i + e], N[i + e], f))), i); }
  }
}

// A almofada já assentada pesa: desce um pouco e o estofado (superfícies com "cede") toma a forma dela.
const PESO = .012;
function pesar(b, malhas, ap) {
  const folga = .0015, faces = malhas.slice(0, 2); let embaixo = 0;
  for (const { P } of faces) for (let i = 0; i < P.length; i += 3) { const c = ap.perto(P[i], P[i + 1] - PESO, P[i + 2]); if (c && c[2] !== undefined && c[0] < folga && c[1][1] > .7) embaixo++; }
  if (embaixo < 8) return; // não está sobre um estofado
  for (const { P } of malhas) for (let i = 1; i < P.length; i += 3) P[i] -= PESO;
  const [lo, hi] = caixaDe(faces), moles = b.patches.filter(p => p.cede !== undefined && p.zone === b.zone);
  for (let volta = 0; volta < 4; volta++) { // a malha do estofado é mais aberta que a da almofada: confere de novo depois de ceder
    const { perto } = apoiosPerto({ patches: moles, zone: b.zone }, lo.map(v => v - .02), hi.map(v => v + .02)), golpes = new Map();
    for (const f of faces) for (const p of amostras(f)) {
      const c = perto(...p); if (!c || c[0] >= (volta ? .0005 : folga)) continue; if (!golpes.has(c[2])) golpes.set(c[2], []);
      golpes.get(c[2]).push([p.map((v, e) => v - c[1][e] * c[0]), V.mul(c[1], c[0] - folga)]);
    }
    if (!golpes.size) break; for (const [id, lista] of golpes) ceder(moles.filter(p => p.cede === id), lista);
  }
}
// pontos da malha e centros das faces
function* amostras({ P, nu, nv }) {
  const w = nu + 1, ponto = (k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], meio = (a, c, d) => [0, 1, 2].map(e => (P[a * 3 + e] + P[c * 3 + e] + P[d * 3 + e]) / 3);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * w + i; yield ponto(k); if (i < nu && j < nv) { yield meio(k, k + 1, k + w + 1); yield meio(k, k + w + 1, k + w); } }
}

const caixaDe = (malhas) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const { P } of malhas) for (let i = 0; i < P.length; i++) { const e = i % 3; lo[e] = Math.min(lo[e], P[i]); hi[e] = Math.max(hi[e], P[i]); } return [lo, hi]; };

// Uma peça mole pressionada por outra: o que ficou dentro da segunda recua até a superfície dela.
export function apertar(mole, dura, folga = .001) {
  const [lo, hi] = caixaDe(mole), ap = apoiosPerto({ patches: dura, zone: dura[0].zone }, lo.map(v => v - .03), hi.map(v => v + .03), .03), golpes = [];
  for (const { P, nu } of mole) if (nu > 4) for (let i = 0; i < P.length; i += 3) { const c = ap.perto(P[i], P[i + 1], P[i + 2]); if (c && c[0] < folga) golpes.push([[P[i], P[i + 1], P[i + 2]], V.mul(c[1], folga - c[0])]); }
  ceder(mole, golpes, .03, .004);
}

// Duas almofadas encostadas: o que ficou dentro da outra sai na direção d, metade do trabalho para cada uma.
export function separarAlmofadas(frente, tras, d) {
  const eixo = Math.abs(d[0]) > Math.abs(d[2]) ? 0 : 2, s = Math.sign(d[eixo]), u = 2 - eixo, tri = ({ P, nu, nv }) => { const o = [], w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * w + i; o.push([k, k + 1, k + w + 1], [k, k + w + 1, k + w]); } return o.map(t => t.map(k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]])); };
  const dentro = (quem, outra, sentido) => { // pontos de quem dentro de outra, e quanto falta para saírem
    const A = caixaDe(quem), B = caixaDe(outra), lo = A[0].map((v, e) => Math.max(v, B[0][e])), hi = A[1].map((v, e) => Math.min(v, B[1][e])), golpes = []; if (lo.some((v, e) => v > hi[e])) return golpes; // só interessa onde as duas caixas se cruzam
    const T = outra.slice(0, 2).flatMap(tri).filter(t => [u, 1].every(e => Math.max(t[0][e], t[1][e], t[2][e]) >= lo[e] && Math.min(t[0][e], t[1][e], t[2][e]) <= hi[e]));
    const faixas = new Map(), faixa = (y) => Math.floor(y * 100); for (const f of T) for (let q = faixa(Math.min(f[0][1], f[1][1], f[2][1])), z = faixa(Math.max(f[0][1], f[1][1], f[2][1])); q <= z; q++) { if (!faixas.has(q)) faixas.set(q, []); faixas.get(q).push(f); }
    for (const m of quem.slice(0, 2)) for (const t of amostras(m)) {
      if (t.some((v, e) => v < lo[e] || v > hi[e])) continue;
      const x = t[u] + 1.3e-5, y = t[1] + .7e-5, furos = [];
      for (const [a, p, c] of faixas.get(faixa(y)) ?? []) { if (y < Math.min(a[1], p[1], c[1]) || y > Math.max(a[1], p[1], c[1]) || x < Math.min(a[u], p[u], c[u]) || x > Math.max(a[u], p[u], c[u])) continue; const e = [p[u] - a[u], p[1] - a[1]], f = [c[u] - a[u], c[1] - a[1]], D = e[0] * f[1] - e[1] * f[0]; if (Math.abs(D) < 1e-12) continue; const i = ((x - a[u]) * f[1] - (y - a[1]) * f[0]) / D, j = (e[0] * (y - a[1]) - e[1] * (x - a[u])) / D; if (i >= 0 && j >= 0 && i + j <= 1) furos.push(a[eixo] + i * (p[eixo] - a[eixo]) + j * (c[eixo] - a[eixo])); }
      furos.sort((a, c) => a - c); if (furos.length & 1) continue;
      for (let k = 0; k < furos.length; k += 2) if (t[eixo] > furos[k] && t[eixo] < furos[k + 1]) { const v = [0, 0, 0]; v[eixo] = (sentido > 0 ? furos[k + 1] - t[eixo] : furos[k] - t[eixo]) + sentido * .0005; if (Math.abs(v[eixo]) < .03) golpes.push([t, v]); }
    }
    return golpes;
  };
  for (let i = 0; i < 4; i++) { const a = dentro(frente, tras, s), c = dentro(tras, frente, -s); if (!a.length && !c.length) break; ceder(frente, a, .025, .004); ceder(tras, c, .025, .004); }
}
