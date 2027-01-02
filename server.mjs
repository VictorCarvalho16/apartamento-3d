// Servidor estático mínimo, sem dependências.
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { readFile, stat } from 'node:fs/promises';
import { extname, posix, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const root = fileURLToPath(new URL('.', import.meta.url)), first = Number(process.env.PORT) || 5173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.bin': 'application/octet-stream', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
// Cache: o nome dos arquivos de luz contém o código do conteúdo, então o navegador pode guardá-los para sempre.
// O resto é reconferido a cada visita pela etiqueta (ETag) e só é baixado de novo se mudou.
const FOREVER = /^\/assets\/(luz\/[a-z0-9-]+|modelos)\/[a-z0-9-]+\.[0-9a-f]{10}\.bin$/, memo = new Map();
async function load(path) {
  const file = join(root, path), s = await stat(file), id = `${s.mtimeMs}-${s.size}`, old = memo.get(path); if (old?.id === id) return old;
  const body = await readFile(file), text = !['.bin', '.webp', '.jpg', '.jpeg'].includes(extname(path)), r = { id, body, zip: text ? gzipSync(body) : null, tag: `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"` };
  if (text) memo.set(path, r); return r; // a luz já vem comprimida e é grande: não fica na memória do servidor
}
const accepts = (h) => /(^|,)\s*gzip\s*(?!;\s*q=0(\.0*)?\s*(,|$))/.test(h ?? '');
const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { allow: 'GET, HEAD' }).end(); return; }
  // A URL usa barras normais também no Windows. Só o caminho do disco usa join nativo.
  let path; try { path = posix.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
  if (path === '/docs' || path === '/visita') { res.writeHead(301, { location: `${path}/${new URL(req.url, 'http://x').search}` }).end(); return; }
  if (path.endsWith('/')) path += 'index.html';
  if (!/^\/(index\.html|llms\.txt|(AGENTS|README)\.md|docs\/([\w-]+\.(html|css|js|md|json)|pecas\/[\w-]+\.webp)|src\/(moveis\/)?[\w.-]+|plantas\/(fotografias\/)?[\w-]+\.json|visita\/[\w-]+\.(html|css|js|json)|assets\/luz\/[\w-]+\/[\w.-]+|assets\/panoramas\/[\w-]+\.jpe?g|assets\/texturas\/[\w-]+\.webp|assets\/modelos\/[\w-]+(\.webp|\.[0-9a-f]{10}\.bin))$/.test(path)) { res.writeHead(404).end('404'); return; }
  try {
    const f = await load(path), zip = f.zip && accepts(req.headers['accept-encoding']), tag = zip ? f.tag.replace(/"$/, '-gz"') : f.tag;
    const head = { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': FOREVER.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache', etag: tag, 'x-content-type-options': 'nosniff' };
    if (f.zip) head.vary = 'accept-encoding'; if (zip) head['content-encoding'] = 'gzip';
    if ((req.headers['if-none-match'] ?? '').split(/\s*,\s*/).some((t) => t.replace(/^W\//, '') === tag)) { res.writeHead(304, head).end(); return; }
    const body = zip ? f.zip : f.body; res.writeHead(200, { ...head, 'content-length': body.length }).end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404).end('404'); }
});
// Procura uma porta que ninguém atende, nem em IPv4 nem em IPv6: senão "localhost" poderia abrir outro app.
const busy = (port, host) => new Promise((res) => { const c = connect({ port, host }); c.once('connect', () => { c.destroy(); res(true); }).once('error', () => res(false)); });
let port = first;
while (port < first + 50 && ((await busy(port, '127.0.0.1')) || (await busy(port, '::1')))) port++;
// "npm run celular" aceita aparelhos da mesma rede Wi-Fi; "npm start" só este computador.
const lan = process.argv.includes('--rede');
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Apartamento 3D em http://localhost:${port}`);
  if (lan) for (const a of Object.values(networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`No celular (mesma rede): http://${a.address}:${port}`);
});
