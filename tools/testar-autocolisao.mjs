import assert from 'node:assert/strict';
import { autocolisao, separarArestas } from '../src/tecido.js';

// Dobra em U com um lado fixo. A ponta livre tenta atravessar a camada inferior.
function dobra(altura, sentido) {
  const pontos=[];
  for(const [y,z] of [[0,0],[0,.04],[.02,.06],[.02,.04],[altura,.012]]) {
    for(const x of [0,.02,.04]) {
      const livre = pontos.length>=12 ? 1 : 0;
      pontos.push({livre,p:[x,y*sentido,z],anterior:[x,livre?.012*sentido:y*sentido,z]});
    }
  }
  return pontos;
}
for(const lado of [1,-1]) {
  const livre=dobra(.014,lado);
  assert.equal(autocolisao(livre,3,.006),0);
  for(const altura of [.002,-.003]) {
    const pontos=dobra(altura,lado);
    assert.ok(autocolisao(pontos,3,.006)>0);
    for (const {p,livre,anterior} of pontos) {
      if (!livre) assert.deepEqual(p,anterior);
      else assert.ok(Math.abs(p[1]*lado-.006)<1e-9);
    }
  }
}
console.log('Autocolisão aprovada nos dois sentidos, com contato, travessia e camadas afastadas.');

// Duas arestas em cruz, sem vértices próximos. A segunda atravessa a primeira.
const ponta = (x,y,z,antes=y,livre=1) => ({p:[x,y,z], anterior:[x,antes,z], livre});
for (const lado of [1,-1]) for (const fixo of [0,1]) {
  const a=ponta(-.05,0,0,0,1-fixo), b=ponta(.05,0,0,0,1-fixo);
  const c=ponta(0,-.003*lado,-.05,.012*lado), d=ponta(0,-.003*lado,.05,.012*lado);
  assert.ok(separarArestas(a,b,c,d,.006));
  assert.ok(Math.abs((c.p[1]-a.p[1])*lado-.006)<1e-9);
  assert.equal(a.p[1],b.p[1]);
  assert.equal(c.p[1],d.p[1]);
  if (fixo) assert.deepEqual(a.p,a.anterior);
}
const a=ponta(-.05,0,0), b=ponta(.05,0,0);
assert.equal(separarArestas(a,b,ponta(.1,0,-.05),ponta(.1,0,.05),.006),false);
assert.equal(separarArestas(a,b,ponta(0,.01,-.05),ponta(0,.01,.05),.006),false);
console.log('Arestas aprovadas com travessia, apoio fixo, afastamento e cruzamento fora do segmento.');
const c=ponta(.04,0,0,.009), d=ponta(-.04,0,0,.009);
assert.ok(separarArestas(a,b,c,d,.006));
assert.ok(Math.abs(c.p[1]-a.p[1]-.006)<1e-9);
