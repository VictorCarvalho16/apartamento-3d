// Grava em tools/ies/ os perfis de luz do projeto, no formato IES (LM-63-2002). Uso: node tools/gerar-ies.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { PERFIS, intensidade } from '../src/fotometria.js';
const pasta = new URL('./ies/', import.meta.url), LUMENS = 600; mkdirSync(pasta, { recursive: true });
for (const [id, p] of Object.entries(PERFIS)) {
  const graus = Array.from({ length: 91 }, (_, i) => i); let fluxo = 0; for (let k = 0; k < 9e3; k++) { const a = (k + 0.5) / 100; fluxo += intensidade(p, a) * 2 * Math.PI * Math.sin(a * Math.PI / 180) * Math.PI / 18e3; }
  const linhas = (l) => Array.from({ length: Math.ceil(l.length / 10) }, (_, i) => l.slice(i * 10, i * 10 + 10).join(' '));
  writeFileSync(new URL(`${id}.ies`, pasta), ['IESNA:LM-63-2002', '[TEST] calculado por formula, sem medicao', '[TESTLAB] tools/gerar-ies.mjs', '[ISSUEDATE] 31-DEC-2026', '[MANUFAC] perfil proprio do projeto', `[LUMINAIRE] ${id}: facho ${p.facho} graus, campo ${p.campo} graus`, 'TILT=NONE', `1 -1 1 ${graus.length} 1 1 2 -0.1 0 0`, '1 1 7', ...linhas(graus), '0', ...linhas(graus.map((g) => (intensidade(p, g) * LUMENS / fluxo).toFixed(3))), ''].join('\r\n'));
  console.log(`tools/ies/${id}.ies: facho ${p.facho}, campo ${p.campo}, ${LUMENS} lm, ${(LUMENS / fluxo).toFixed(0)} cd no centro`);
}
