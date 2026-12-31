// Fora do navegador, os modelos importados saem direto do disco. Basta importar este arquivo.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { lerModelosCom } from '../src/modelos.js';

lerModelosCom((caminho) => gunzipSync(readFileSync(new URL(`../${caminho}`, import.meta.url))));
