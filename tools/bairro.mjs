// Monta o mapa do bairro de um endereço: ruas, prédios, lugares e a rota a pé até cada um. Dados do OpenStreetMap (licença ODbL, exige crédito).
// Uso: node tools/bairro.mjs <id> <latitude> <longitude>      grava visita/<id>-bairro.json
// Roda uma vez por endereço: a página lê o arquivo pronto e não consulta ninguém quando o comprador abre.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [id, lat0, lon0] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
if (!/^[a-z0-9-]+$/.test(id ?? '') || !Number.isFinite(lat0) || !Number.isFinite(lon0) || Math.abs(lat0) > 85 || Math.abs(lon0) > 180) { console.error('Uso: node tools/bairro.mjs <id> <latitude> <longitude>'); process.exit(1); }
const RAIO = 1250, RAIO_PREDIOS = 420, MAX_ROTA = 1500, POR_TIPO = 5, SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const perto = (r) => `(around:${r},${lat0},${lon0})`;

async function consultar(miolo) {
  let motivo = '';
  for (let volta = 0; volta < 4; volta++) for (const url of SERVIDORES) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'user-agent': 'mapa-do-bairro/1.0' }, body: new URLSearchParams({ data: `[out:json][timeout:80];(${miolo});out geom tags;` }), signal: AbortSignal.timeout(100000) });
      if (r.ok) { const d = await r.json(); if (!d.remark) return d.elements; motivo = d.remark; } else motivo = `resposta ${r.status}`;
    } catch (e) { motivo = e.message; }
    await new Promise((ok) => setTimeout(ok, 5000 * (volta + 1)));
  }
  throw new Error(`O OpenStreetMap não respondeu (${motivo}). Tente de novo em alguns minutos.`);
}

// metros a partir do endereço: x para o leste, z para o sul, como nas plantas
const KX = 111320 * Math.cos(lat0 * Math.PI / 180), KZ = 110574;
const metros = (p) => [(p.lon - lon0) * KX, (lat0 - p.lat) * KZ], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), arred = (p) => p.map(Math.round);
const graus = ([x, z]) => ({ lat: +(lat0 - z / KZ).toFixed(6), lon: +(lon0 + x / KX).toFixed(6) }); // de metros de volta para coordenadas
const semRepetir = (l) => l.filter((p, i) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]);

const RUAS = 'trunk|primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|primary_link|secondary_link|tertiary_link', TODAS = `${RUAS}|footway|path|steps|service`;
const vias = await consultar(`way${perto(RAIO)}[highway~"^(${TODAS})$"];`);
const areas = await consultar(`way${perto(RAIO)}[leisure~"^(park|garden)$"];way${perto(RAIO_PREDIOS)}[building];`);
const nos = await consultar(['[shop~"^(supermarket|bakery|convenience)$"]', '[amenity~"^(pharmacy|school|kindergarten|hospital)$"]', '[leisure~"^(fitness_centre|park)$"]', '[railway=station]'].map((f) => `nwr${perto(RAIO)}${f}[name];`).join(''));

// ---------- caminhos a pé: menor distância a partir do endereço (Dijkstra)
const grafo = new Map(), chave = (p) => `${p.lat},${p.lon}`;
const no = (p) => { const k = chave(p); if (!grafo.has(k)) grafo.set(k, { p: metros(p), viz: [], d: Infinity, antes: null }); return grafo.get(k); };
for (const v of vias) {
  const t = v.tags; if (t.foot === 'no' || (/^(no|private)$/.test(t.access ?? '') && !/^(yes|designated|permissive)$/.test(t.foot ?? '')) || /^(parking_aisle|driveway|drive-through)$/.test(t.service ?? '')) continue;
  for (let i = 1; i < v.geometry.length; i++) { const a = no(v.geometry[i - 1]), b = no(v.geometry[i]), d = dist(a.p, b.p); a.viz.push([b, d]); b.viz.push([a, d]); }
}
const maisPerto = (p, serve = () => true) => { let m = null, d = Infinity; for (const n of grafo.values()) { const e = dist(n.p, p); if (e < d && serve(n)) { d = e; m = n; } } return [m, d]; };
const [origem, passo] = maisPerto([0, 0]); if (!origem) throw new Error('Não há ruas mapeadas perto deste ponto.'); origem.d = passo;
const fila = [origem]; const sobe = (i) => { while (i) { const j = (i - 1) >> 1; if (fila[j].k <= fila[i].k) break; [fila[i], fila[j]] = [fila[j], fila[i]]; i = j; } };
fila[0] = { k: passo, n: origem };
while (fila.length) {
  const topo = fila[0], fim = fila.pop(); if (fila.length) { fila[0] = fim; for (let i = 0; ;) { let m = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < fila.length && fila[j].k < fila[m].k) m = j; if (m === i) break; [fila[i], fila[m]] = [fila[m], fila[i]]; i = m; } }
  if (topo.k > topo.n.d) continue;
  for (const [v, d] of topo.n.viz) if (topo.k + d < v.d) { v.d = topo.k + d; v.antes = topo.n; fila.push({ k: v.d, n: v }); sobe(fila.length - 1); }
}

// ---------- lugares
const tipo = (t) => t.railway === 'station' ? 'metro' : /oxxo/i.test(t.name) || /^(supermarket|convenience)$/.test(t.shop ?? '') ? 'mercado' : t.shop === 'bakery' ? 'padaria' : t.amenity === 'pharmacy' ? 'farmacia' : /^(school|kindergarten)$/.test(t.amenity ?? '') ? 'escola' : t.leisure === 'fitness_centre' ? 'academia' : t.amenity === 'hospital' && /hospital/i.test(t.name) ? 'saude' : t.leisure === 'park' ? 'parque' : null;
const achados = [];
for (const e of nos) {
  const t = e.tags, k = tipo(t); if (!k) continue;
  const c = e.type === 'node' ? e : { lat: (e.bounds.minlat + e.bounds.maxlat) / 2, lon: (e.bounds.minlon + e.bounds.maxlon) / 2 };
  // terreno grande (escola, parque, hospital): a rota termina no ponto do contorno mais fácil de alcançar, e é esse ponto que vai para os links do mapa
  const borda = e.type === 'node' ? [c] : (e.geometry ?? e.members?.filter((m) => m.geometry && m.role !== 'inner').flatMap((m) => m.geometry) ?? [c]).filter(Boolean);
  let melhor = null; for (const b of borda) { const p = metros(b), [n, d] = maisPerto(p, (x) => x.d < Infinity); if (n && (!melhor || n.d + d < melhor.d)) melhor = { d: n.d + d, n, p }; }
  if (!melhor || melhor.d > MAX_ROTA) continue;
  const rota = [melhor.p]; for (let n = melhor.n; n; n = n.antes) rota.push(n.p); rota.push([0, 0]);
  const site = t.website ?? t['contact:website'], fone = t.phone ?? t['contact:phone'];
  achados.push({ id: `${e.type[0]}${e.id}`, tipo: k, nome: t.name, ...graus(melhor.p), em: arred(melhor.p), metros: Math.round(melhor.d / 10) * 10, ...(t.opening_hours && { horario: t.opening_hours }), ...(/^https?:\/\//.test(site ?? '') && { site }), ...(fone && { fone: fone.split(';')[0].trim() }), ...(t['operator:type'] && { rede: t['operator:type'] }), rota: semRepetir(rota.reverse().map(arred)) });
}
achados.sort((a, b) => a.metros - b.metros);
const lugares = []; for (const l of achados) if (!lugares.some((o) => o.tipo === l.tipo && o.nome === l.nome && (l.tipo === 'metro' || dist(o.em, l.em) < 60)) && lugares.filter((o) => o.tipo === l.tipo).length < POR_TIPO) lugares.push(l);

// ---------- desenho do mapa
const altura = (t) => Math.min(150, parseFloat(t.height) || (parseFloat(t['building:levels']) || 2) * 3), linha = (g) => semRepetir(g.map((p) => arred(metros(p))));
const ruas = vias.filter((v) => new RegExp(`^(${RUAS})$`).test(v.tags.highway)).map((v) => ({ n: /^(trunk|primary)/.test(v.tags.highway) ? 3 : /^(secondary|tertiary)/.test(v.tags.highway) ? 2 : 1, ...(v.tags.name && { nome: v.tags.name }), l: linha(v.geometry) }));
const saida = {
  fonte: 'OpenStreetMap', consulta: new Date().toLocaleDateString('sv'), centro: [lat0, lon0], ruas,
  parques: areas.filter((a) => a.tags.leisure).map((a) => linha(a.geometry)), predios: areas.filter((a) => a.tags.building).map((a) => ({ h: Math.round(altura(a.tags)), l: linha(a.geometry).slice(0, -1) })).filter((p) => p.l.length > 2), lugares,
};
const arquivo = fileURLToPath(new URL(`../visita/${id}-bairro.json`, import.meta.url)); writeFileSync(arquivo, JSON.stringify(saida));
console.log(`${arquivo}\n${ruas.length} ruas, ${saida.predios.length} prédios, ${lugares.length} lugares`);
for (const l of lugares) console.log(`${l.tipo.padEnd(9)} ${String(l.metros).padStart(5)} m  ${l.nome}${l.horario ? `  [${l.horario}]` : ''}`);
