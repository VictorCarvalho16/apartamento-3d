const sub = (a, b) => a.map((v, i) => v - b[i]);
const produto = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cruz = ([x,y,z], [u,v,w]) => [y*w-z*v, z*u-x*w, x*v-y*u];
export const distancia = (a,b) => Math.hypot(...sub(a,b));

// Agrupa triângulos vizinhos na ordem do desenho. Descarta blocos inteiros antes
// da interseção de Möller–Trumbore, sem copiar a malha do motor.
export function geometria({ vertices, indices, stride }) {
  const f = new Float32Array(vertices), passo = stride / 4, blocos = [];
  const vertice = i => {
    const j = indices[i]*passo;
    return [f[j], f[j+1], f[j+2]];
  };
  for (let inicio = 0; inicio < indices.length; inicio += 192) {
    const fim = Math.min(inicio+192, indices.length);
    const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
    for (let i = inicio; i < fim; i++) for (let k = 0; k < 3; k++) {
      const v = f[indices[i]*passo+k];
      min[k] = Math.min(min[k],v);
      max[k] = Math.max(max[k],v);
    }
    blocos.push({inicio,fim,min,max});
  }
  return (origem, direcao, limite = 60) => {
    let alvo;
    bloco: for (const {inicio,fim,min,max} of blocos) {
      let entrada = 0.04, saida = limite;
      for (let k = 0; k < 3; k++) {
        const d = direcao[k], o = origem[k];
        if (!d) {
          if (o < min[k] || o > max[k]) continue bloco;
          continue;
        }
        const a = (min[k]-o)/d, b = (max[k]-o)/d;
        entrada = Math.max(entrada,Math.min(a,b));
        saida = Math.min(saida,Math.max(a,b));
        if (entrada > saida) continue bloco;
      }
      for (let i = inicio; i < fim; i += 3) {
        const a = vertice(i), b = vertice(i+1), c = vertice(i+2);
        const e = sub(b,a), g = sub(c,a), h = cruz(direcao,g), det = produto(e,h);
        if (Math.abs(det) < 1e-10) continue;
        const s = sub(origem,a), u = produto(s,h)/det;
        if (u < 0 || u > 1) continue;
        const q = cruz(s,e), v = produto(direcao,q)/det;
        if (v < 0 || u+v > 1) continue;
        const t = produto(g,q)/det;
        if (t < 0.04 || t >= limite) continue;
        limite = t;
        alvo = { ponto: origem.map((x,k) => x+t*direcao[k]), cantos:[a,b,c] };
      }
    }
    return alvo;
  };
}

export function projetor({cam}, largura, altura, raio) {
  const escala = altura/(2*Math.tan(cam.fov/2)), centro = [largura/2,altura/2];
  function projetar(p) {
    const v = sub(p,cam.p), z = -produto(v,cam.z);
    if (z < 0.04) return;
    const x = centro[0]+escala*produto(v,cam.x)/z, y = centro[1]-escala*produto(v,cam.y)/z;
    if (x < 0 || x >= largura || y < 0 || y >= altura) return;
    const d = Math.hypot(...v);
    if (!raio(cam.p,v.map(n => n/d),d-0.003)) return [x,y];
  }
  function selecionar(x,y) {
    const dir = cam.z.map((n,i) => -n+((x-centro[0])*cam.x[i]-(y-centro[1])*cam.y[i])/escala);
    const alvo = raio(cam.p,dir);
    if (!alvo) return;
    let melhor = 14, ponto = alvo.ponto;
    for (const canto of alvo.cantos) {
      if (distancia(canto,alvo.ponto) > 0.16) continue;
      const pos = projetar(canto);
      if (!pos) continue;
      const d = Math.hypot(x-pos[0],y-pos[1]);
      if (d < melhor) { melhor = d; ponto = canto; }
    }
    return { ponto, encaixe: ponto !== alvo.ponto };
  }
  return {projetar,selecionar};
}
