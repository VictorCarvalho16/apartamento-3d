// Peças feitas de modelos 3D de fora. A malha e as texturas ficam em assets/modelos/ e só são baixadas pela planta que usa a peça.
// Para acrescentar uma: node tools/importar-modelo.mjs, e depois registrar aqui. Origem e licença em docs/texturas.md.
import { M } from '../materials.js';
import { porModelo } from '../modelos.js';
import INDICE from './modelos-indice.js';
import { peca, cor } from './campos.js';

// partes: { nome do material no modelo: 'como aparece no painel' }. Sem escolha, vale a cor original
const importada = (nome, grupo, modelo, partes, def) => {
  const { largura, fundo } = INDICE[modelo], x = largura / 2 - 0.02, z = fundo / 2 - 0.02;
  return peca(nome, grupo, {
    modelo, campos: Object.fromEntries(Object.entries(partes).map(([k, t]) => [k, cor(t, null)])), ocupa: () => [[-x, -z, x, z]],
    monta: (b, p) => porModelo(b, modelo, M.modelo, p), ...def,
  });
};

export default {
  'poltrona-couro': importada('Poltrona de couro e madeira', 'Sala', 'poltrona-couro', { couro: 'Cor do couro', madeira: 'Madeira' }, { topo: () => 0.44 }),
};
