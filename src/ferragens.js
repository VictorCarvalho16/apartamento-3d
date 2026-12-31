// Ferragens em metros. Todas as peças abaixo usam a luz de uma superfície
// existente e são montadas com o construtor isolado de Builder.detalhe.
import { T, V } from './geometry.js';
import { M } from './materials.js';

const inox = [.59, .58, .55], junta = [.021, .023, .024];

// A cabeça fica no plano XZ, com a chave voltada para +Y. O rebaixo
// sextavado tem fundo próprio e a borda externa recebe um chanfro.
export function parafuso(d, pos, raio = .0035) {
  d.with([T.move(...pos), T.scale(raio)], () => {
    d.lathe([[1, -.06], [1, .19], [.84, .35], [.42, .35]], 12, M.escovado, inox);
    d.lathe([[.49, .35], [.37, .16], [.001, .16]], 6, M.matte, junta);
  });
}

// Canopla, junta de vedação e anel saliente de acabamento.
export function baseTorneira(d, mat, cor) {
  d.lathe([[.029, 0], [.029, .0016], [.026, .002]], 32, M.borracha, junta);
  d.lathe([[.028, .0015], [.028, .004], [.027, .005], [.025, .005]], 32, mat, cor, { crease: .6 });
}

// Saída voltada para baixo. A malha fica recuada dentro da luva.
export function arejador(d, centro, mat, cor) {
  d.with(T.move(...centro), () => {
    d.lathe([[.0091, -.001], [.0098, -.003], [.0121, -.003], [.0129, -.002], [.0129, .006], [.0114, .007]], 24, mat, cor, { crease: .7 });
    d.lathe([[.01295, .003], [.01295, .004]], 24, M.borracha, junta);
    d.lathe([[.0001, -.0005], [.0096, -.0005]], 24, M.matte, junta);
    for (const giro of [0, Math.PI / 2]) d.with(T.rotY(giro), () => {
      for (let i = -5; i <= 5; i++) {
        const x = i * .00165, z = Math.sqrt(.00955 ** 2 - x * x);
        d.quad([x - .0002, giro ? -.0013 : -.0012, -z], [.0004, 0, 0], [0, 0, 2 * z], M.escovado, inox);
      }
    });
  });
}

// O eixo do puxador é Z. As duas bases assentam na face +X da porta.
export function basesPuxador(d, x, y, apoios, cor, mat = M.escovado) {
  for (const z of apoios) d.with([T.move(x, y, z), T.rotZ(-Math.PI / 2)], () => {
    d.lathe([[.0105, 0], [.0105, .002], [.009, .0035], [.006, .0035], [.006, .009], [.005, .01]], 16, mat, cor, { crease: .65 });
    d.lathe([[.0061, .004], [.0061, .005]], 16, M.borracha, junta);
  });
}

// Fita na face de topo da frente, recuada do raio do chanfro. Deixa
// as folgas livres e revela a emenda quando se olha de lado.
export function fitaBorda(d, x, y0, y1, z0, z1, mat, cor) {
  const fita = V.mul(cor, .86);
  for (const lado of [-1, 1]) {
    const z = lado < 0 ? z0 : z1;
    d.box([x - .006, y0 + .002, z - .00035], [x - .002, y1 - .002, z + .00035], mat, fita, { grain: 1, skip: lado < 0 ? '+z' : '-z' });
  }
  d.box([x - .006, y1 - .00035, z0 + .002], [x - .002, y1 + .00035, z1 - .002], mat, fita, { grain: 2, skip: '-y' });
}
