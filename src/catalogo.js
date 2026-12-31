// Biblioteca de móveis: junta todas as peças. A chave é o "tipo" usado na planta.
import luzes from './moveis/luzes.js';
import decoracao from './moveis/decoracao.js';
import quarto from './moveis/quarto.js';
import escritorio from './moveis/escritorio.js';
import sala from './moveis/sala.js';
import jantar from './moveis/jantar.js';
import cozinha from './moveis/cozinha.js';
import banheiro from './moveis/banheiro.js';
import varanda from './moveis/varanda.js';
import academia from './moveis/academia.js';
import garagem from './moveis/garagem.js';
import importados from './moveis/importados.js';

export const CATALOGO = { ...luzes, ...decoracao, ...quarto, ...escritorio, ...sala, ...jantar, ...cozinha, ...banheiro, ...varanda, ...academia, ...garagem, ...importados };
// ajustes de fábrica de uma peça, no formato da planta
export const padroes = (tipo) => Object.fromEntries(Object.entries(CATALOGO[tipo].campos).map(([k, c]) => [k, structuredClone(c.padrao)]));
// modelos 3D que uma planta usa, sem repetir, na ordem em que aparecem (ver modelos.js)
export const modelosDe = (planta) => [...new Set((planta.comodos ?? []).flatMap((c) => c.itens ?? []).map((i) => CATALOGO[i.tipo]?.modelo).filter(Boolean))];
