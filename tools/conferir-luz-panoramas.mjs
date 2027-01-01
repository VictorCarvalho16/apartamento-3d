// Regressões das duas partes, também executáveis separadamente.
import { execFileSync } from 'node:child_process';
for (const teste of ['testar-luzes', 'testar-panoramas', 'testar-links']) {
  execFileSync(process.execPath, ['tools/' + teste + '.mjs'], { stdio: 'inherit' });
}

// As fotos de demonstração continuam ilustrativas mesmo se alguém mudar o cadastro.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selecionarPanorama } from '../src/panoramas.js';
import { alturaDoPiso } from '../visita/predio.js';
const { panoramas } = JSON.parse(readFileSync('visita/apartamento.json', 'utf8'));
const arquivos = new Set();
for (const andar of [1, 12]) {
  const r = selecionarPanorama(panoramas, andar, alturaDoPiso(andar), 'Dia');
  assert(r?.amostra && r.autorizacao === 'CC0', 'Amostra inválida no ' + andar + 'º andar');
  assert.equal(readFileSync(r.arquivo).readUInt16BE(0), 0xffd8);
  arquivos.add(r.arquivo);
}
assert.equal(arquivos.size, 2);
if (process.argv.includes('--navegador')) {
  for (const args of [['testar-panoramas', '--webgl'], ['revisar-panoramas'], ['revisar-luzes']]) {
    execFileSync(process.execPath, ['tools/' + args[0] + '.mjs', ...args.slice(1)], { stdio: 'inherit' });
  }
}
