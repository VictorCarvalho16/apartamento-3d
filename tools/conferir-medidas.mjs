// Na varanda, olha de frente para uma folha da porta da sala.
import assert from 'node:assert/strict';
import { abrir } from './conferir.mjs';
import { montarCasa } from '../src/planta.js';
import { buildScene } from '../src/scene.js';
import { distancia, geometria, projetor } from '../visita/geometria.js';
import './modelos.mjs';

const planta = abrir('apartamento');
const raio = geometria(buildScene(montarCasa(planta)));
const cam = { p:[3.5,1.14,3.605], x:[0,0,-1], y:[0,1,0], z:[1,0,0], fov:1.85 };
const { selecionar, projetar } = projetor({cam},1280,800,raio);
assert.equal(projetar([-4.899,1.85,0.85]), undefined, 'parede oculta do banheiro');
const exterior = { ...cam, p:[3.5,1.62,4.85], x:[0,0,1], z:[-1,0,0] };
assert.equal(projetor({cam:exterior},1280,800,raio).selecionar(640,400), undefined, 'céu da varanda');
const cantos = [[2.51,2.27,3.18],[2.51,2.27,4.03],[2.51,0.01,4.03]];
const medidas = cantos.map(([x,y,z]) => {
  const escala = 400/Math.tan(cam.fov/2)/(cam.p[0]-x);
  // Toque ligeiramente deslocado para dentro do perfil arredondado.
  return selecionar(Math.round(640+(cam.p[2]-z)*(escala-5)),Math.round(400+(cam.p[1]-y)*(escala-2)));
});
for (const [i, alvo] of medidas.entries()) {
  assert.ok(alvo?.encaixe && distancia(alvo.ponto,cantos[i]) <= 0.02, 'encaixe na quina '+i);
}
console.log('De | Até | Esperado (m) | Medido (m) | Erro (cm)');
for (const [a,b] of [[0,1],[1,2],[0,2]]) {
  const esperado = distancia(cantos[a],cantos[b]), medido = distancia(medidas[a].ponto,medidas[b].ponto);
  console.log([cantos[a],cantos[b],esperado.toFixed(4),medido.toFixed(4),(100*Math.abs(esperado-medido)).toFixed(2)].join(' | '));
  assert.ok(Math.abs(esperado-medido)<=0.02);
}
