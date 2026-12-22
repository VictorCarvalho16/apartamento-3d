// Descrição dos ajustes de cada peça. Os mesmos dados servem para conferir a planta e, no futuro, para montar o painel de edição.
import { C } from '../parts.js';
import { M } from '../materials.js';

// medidas em metros
export const medida = (nome, padrao, min, max) => ({ tipo: 'medida', nome, padrao, min, max });
export const numero = (nome, padrao, min, max, inteiro = false) => ({ tipo: 'numero', nome, padrao, min, max, inteiro });
export const cor = (nome, padrao) => ({ tipo: 'cor', nome, padrao }); // nome da paleta (parts.js) ou [r, g, b] em espaço linear, de 0 a 1
export const liga = (nome, padrao) => ({ tipo: 'liga', nome, padrao });
export const opcao = (nome, padrao, opcoes) => ({ tipo: 'opcao', nome, padrao, opcoes }); // opcoes: { valor: 'texto para mostrar' }
export const material = (nome, padrao, opcoes) => ({ tipo: 'material', nome, padrao, opcoes }); // chega à peça já como número de M
export const lista = (nome, padrao, item) => ({ tipo: 'lista', nome, padrao, item }); // item: texto que descreve cada elemento
export const interno = (nome, padrao) => ({ tipo: 'interno', nome, padrao }); // detalhe técnico: fica fora do painel de edição

export const rgb = (v) => (typeof v === 'string' ? C[v] : v);
const triple = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x) && x >= 0 && x <= 1);

// devolve o problema de um valor, ou null
export function problema(campo, v) {
  switch (campo.tipo) {
    case 'medida': case 'numero':
      if (!Number.isFinite(v)) return 'precisa ser um número'; if (campo.inteiro && !Number.isInteger(v)) return 'precisa ser um número inteiro';
      return v < campo.min - 1e-9 || v > campo.max + 1e-9 ? `vai de ${campo.min} a ${campo.max}` : null;
    case 'cor': return (typeof v === 'string' && Object.hasOwn(C, v)) || triple(v) ? null : 'precisa ser uma cor da paleta ou [r, g, b] de 0 a 1';
    case 'liga': return typeof v === 'boolean' ? null : 'precisa ser true ou false';
    case 'opcao': return Object.hasOwn(campo.opcoes, v) ? null : `aceita ${Object.keys(campo.opcoes).join(', ')}`;
    case 'material': return campo.opcoes.includes(v) ? null : `aceita ${campo.opcoes.join(', ')}`;
    case 'lista': return Array.isArray(v) ? null : 'precisa ser uma lista';
    default: return null;
  }
}
// junta os ajustes da planta com os valores padrão e converte cores e materiais para o formato que as peças usam
export function resolver(campos, ajustes = {}) {
  const p = {}; for (const [k, c] of Object.entries(campos)) { const v = ajustes[k] ?? c.padrao; p[k] = c.tipo === 'cor' && v !== null ? rgb(v) : c.tipo === 'material' ? M[v] : v; } return p;
}

export const GRAUS = { sul: 0, leste: 90, norte: 180, oeste: 270 }; // sul = +Z, leste = +X
// Registra uma peça. Ver docs/moveis.md para o significado de cada parte.
export const peca = (nome, grupo, def) => ({ nome, grupo, frente: 'sul', apoio: 'chao', campos: {}, ...def });
