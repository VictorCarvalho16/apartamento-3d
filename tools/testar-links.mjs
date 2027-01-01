import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerVista, linkDaVista } from '../visita/links.js';
import { momentosDe } from '../src/sol.js';

const dados = nome => JSON.parse(readFileSync(new URL('../' + nome + '.json', import.meta.url)));
const id = 'apartamento', imovel = dados('visita/apartamento'), predio = dados('visita/apartamento-predio');
const vistas = dados('plantas/fotografias/vistas')[id], momentos = momentosDe(dados('plantas/apartamento'));
const ler = p => lerVista(p, id, imovel, predio, vistas, momentos);
const estado = { andar: 7, acabamentos: { piso: 'nogueira', paredes: 'salvia' }, rotina: ['privado'] };
for (const { id: vista } of vistas) for (const { nome: hora } of momentos) {
  const link = linkDaVista({ id, imovel, estado }, vista, hora, 'https://example.org/visita/?nome=privado#privado');
  assert(!link.includes('privado'));
  assert.deepEqual(ler(new URL(link).searchParams), { vista, hora, andar: 7, acabamentos: estado.acabamentos });
  for (const [k,v] of Object.entries({ imovel: 'outro', vista: 'inexistente', hora: 'ontem', andar: '13', 'opcao.piso': 'removida', 'opcao.antiga': 'a' })) {
    const p = new URL(link).searchParams;
    p.set(k,v);
    assert.equal(ler(p), null);
    if (!k.startsWith('opcao.')) {
      p.delete(k);
      assert.equal(ler(p), null);
    }
  }
}
console.log('Links válidos, incompletos e antigos conferidos em todas as vistas e horários.');
