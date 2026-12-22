// Baixa, descomprime e decodifica a luz de um cômodo fora da linha principal, para a navegação não engasgar.
import { area, decodeLayer } from './luz.js';
const jobs = new Map(), AHEAD = 2; // camadas prontas à espera de irem para a placa de vídeo

onmessage = ({ data: m }) => {
  if (m.type === 'load') run(m); const j = jobs.get(m.id); if (!j) return;
  if (m.type === 'taken') { j.waiting--; j.wake?.(); } else if (m.type === 'cancel') { j.abort.abort(); j.wake?.(); }
};
async function run({ id, url, rects, W, H, slots }) {
  const j = { abort: new AbortController(), waiting: 0, wake: null }; jobs.set(id, j);
  try {
    const res = await fetch(url, { signal: j.abort.signal }); if (!res.ok) throw new Error(`${url}: ${res.status}`);
    let got = 0; const count = new TransformStream({ transform(c, ctl) { got += c.length; postMessage({ id, got }); ctl.enqueue(c); } });
    const reader = res.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip')).getReader(), bytes = new Uint8Array(area(rects) * 4); let n = 0, layer = 0;
    while (layer < slots) {
      const { done, value } = await reader.read(); if (done) throw new Error(`${url}: arquivo incompleto`);
      for (let o = 0; o < value.length && layer < slots;) {
        const k = Math.min(bytes.length - n, value.length - o); bytes.set(value.subarray(o, o + k), n); n += k; o += k; if (n < bytes.length) break;
        while (j.waiting >= AHEAD && !j.abort.signal.aborted) await new Promise((r) => { j.wake = r; }); if (j.abort.signal.aborted) return;
        const tex = decodeLayer(bytes, rects, W, H); j.waiting++; postMessage({ id, layer, tex }, [tex.buffer]); layer++; n = 0;
      }
    }
  } catch (e) { if (!j.abort.signal.aborted) postMessage({ id, error: String(e.message ?? e) }); } finally { jobs.delete(id); }
}
