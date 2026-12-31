// Revisão da #54. Não altera a branch nem o índice do projeto em edição.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const python = process.env.PYTHON_CYCLES ||
  (existsSync('/tmp/cycles60/bin/python') ? '/tmp/cycles60/bin/python' : 'python3');
const falhas = [];
function executar(nome, programa, ...args) {
  console.log('\n— '+nome);
  const r = spawnSync(programa, args, {stdio:'inherit'});
  if (r.status === 0) return true;
  falhas.push(nome);
  console.error(nome, r.error?.message ?? r.signal ?? r.status);
  return false;
}
const rodar = (nome,...args) => executar(nome,process.execPath,'tools/'+nome+'.mjs',...args);
const servidor = await new Promise(resolve => {
  const s = createServer();
  s.once('error', erro => {
    console.error('Servidor local indisponível.',erro.message);
    falhas.push('servidor local');
    resolve(false);
  });
  s.listen(0,'127.0.0.1',()=>s.close(()=>resolve(true)));
});
const planta = rodar('conferir','apartamento');
const testes = rodar('conferir-fotografia',...(servidor ? ['--navegador'] : []));
const cycles = executar('Verificar Cycles',python,'-c',
  'import bpy, numpy; print("Blender", bpy.app.version_string)');
if (process.argv.includes('--recompor')) {
  const originais = rodar('comparar-fotografia','--recompor','--verificar');
  if (servidor && planta && testes && originais && rodar('comparar-fotografia','--recompor')) {
    console.log('Comparador em fotos/recomposicao54/index.html');
    if (cycles && rodar('exportar-referencia','fotos/cena54b','fotos/recomposicao54/3840x2160')) {
      const completas = ['3840x2160','390x844','1366x768'].every(formato =>
        executar('Cycles '+formato,python,'tools/referencia-cycles.py','fotos/cena54b',
          '--fotografia','fotos/recomposicao54/'+formato));
      if (completas && rodar('comparar-fotografia','--recompor','--zip')) console.log('Originais em fotos/recomposicao54.zip');
    }
  }
} else if (servidor && planta) {
  const temporaria = mkdtempSync(join(tmpdir(),'referencia54-'));
  const base = join(temporaria,'main');
  try {
    const baixou = executar('Obter main para comparação','git','clone','--depth','1',
      '--single-branch','--branch','main','https://github.com/VictorCarvalho16/apartamento-3d.git',base);
    rodar('conferir-imagem',...(baixou ? ['--base',base] : ['--so','F1,F2,F3,F6,F7,F8,F9']));
    rodar('conferir-imagem','--fotos','fotos/revisao54');
    rodar('conferir-visita','--fotos');
    if (baixou && testes && rodar('comparar-fotografia',base)) {
      console.log('Comparador WebGL2 em fotos/fotografia54/index.html');
      if (cycles && rodar('exportar-referencia','fotos/cena54','fotos/fotografia54/3840x2160')) {
        const formatos = ['3840x2160','390x844','1366x768'];
        const completas = formatos.every(formato =>
          executar('Cycles '+formato,python,'tools/referencia-cycles.py','fotos/cena54',
            '--fotografia','fotos/fotografia54/'+formato));
        if (completas && rodar('comparar-fotografia','--zip')) console.log('Originais em fotos/fotografia54.zip');
      }
    }
  } finally {
    rmSync(temporaria,{recursive:true,force:true});
  }
}
if (falhas.length) {
  console.error('\nRevisão incompleta. Verifique as etapas com falha — '+falhas.join(', '));
  process.exitCode=1;
}
