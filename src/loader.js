// Carrega a luz por cômodo: primeiro os visíveis, depois os vizinhos. Acima do teto de memória, solta os que ficaram para trás.
import { ZONES, PORTALS, NUM_SLOTS } from './layout.js';
import { zoneRects } from './luz.js';

const SLICE = 1.5e6, KEEP = 4; // bytes enviados à placa por quadro; segundos fora de vista antes de poder soltar um cômodo
const near = ZONES.map((_, z) => PORTALS.flatMap((p) => (p.a === z ? [p.b] : p.b === z ? [p.a] : [])));

export class LightLoader {
  constructor(renderer, level, memoryMB) {
    this.R = renderer; this.level = level; this.limit = memoryMB * 1e6; this.saveData = !!navigator.connection?.saveData; this.next = 0; this.clock = 0; this.uploads = []; this.error = null;
    this.rooms = ZONES.map((_, z) => ({ z, state: 'fora', got: 0, bytes: level.comodos[z].bytes, seen: -1e9, retry: 0, fails: 0, id: -1 }));
    this.worker = new Worker(new URL('./luz-worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => this._on(data);
    this.worker.onerror = (e) => { this.error = 'Não foi possível iniciar o carregamento da luz neste navegador.'; console.error(e.message ?? e); };
  }
  dispose() { this.worker.terminate(); this.uploads = []; }
  ready(zones) { return zones.every((z) => this.rooms[z].state === 'pronto'); }
  progress(zones) { let a = 0, b = 0; for (const z of zones) { const r = this.rooms[z]; a += r.state === 'pronto' ? r.bytes : Math.min(r.got, r.bytes); b += r.bytes; } return b ? a / b : 1; }

  _start(r) {
    const s = this.R.scene; r.state = 'baixando'; r.got = 0; r.id = this.next++; this.R.beginLight(r.z);
    this.worker.postMessage({ type: 'load', id: r.id, url: new URL(`../assets/luz/${this.level.comodos[r.z].arquivo}`, import.meta.url).href, rects: zoneRects(s, r.z), W: s.atlasW, H: this.R.zoneH[r.z], slots: NUM_SLOTS });
  }
  _on(m) {
    const r = this.rooms.find((q) => q.id === m.id); if (!r || r.state !== 'baixando') return;
    if (m.got !== undefined) r.got = m.got; else if (m.tex) this.uploads.push({ r, id: m.id, layer: m.layer, tex: m.tex, row: 0 });
    else if (m.error) { console.warn(m.error); this.uploads = this.uploads.filter((u) => u.r !== r); this.R.cancelLight(r.z); r.state = 'fora'; r.id = -1; r.fails++; r.retry = this.clock + Math.min(10, 2 ** r.fails); if (r.fails >= 3) this.error = 'Não consegui baixar a iluminação. Confira a conexão: vou tentar de novo.'; }
  }
  _drop(r) { this.R.dropLight(r.z); r.state = 'fora'; r.got = 0; }

  // seen: cômodos na tela agora, do mais para o menos importante; only: por enquanto baixa apenas estes (tela inicial)
  update(seen, room, dt, { all = false, only = null } = {}) {
    this.clock += dt; const { rooms, R } = this; for (const z of seen) rooms[z].seen = this.clock;
    // envio em fatias, para não estourar o tempo de um quadro; na tela de carregamento vai tudo de uma vez
    for (let left = all ? Infinity : SLICE; left > 0 && this.uploads.length;) {
      const u = this.uploads[0], W = R.scene.atlasW, H = R.zoneH[u.r.z], rows = Math.min(H - u.row, Math.max(1, Math.floor(left / (W * 4)))); R.uploadLight(u.r.z, u.layer, u.row, rows, u.tex); u.row += rows; left -= rows * W * 4; if (u.row < H) break;
      this.uploads.shift(); this.worker.postMessage({ type: 'taken', id: u.id }); if (u.layer === NUM_SLOTS - 1) { R.finishLight(u.r.z); u.r.state = 'pronto'; u.r.fails = 0; this.error = null; }
    }
    const busy = rooms.filter((r) => r.state === 'baixando').length, free = (z) => rooms[z].state === 'fora' && this.clock >= rooms[z].retry, wanted = (only ?? seen).find(free);
    const pick = wanted ?? (this.saveData || only ? undefined : near[room].find((z) => free(z) && this._fits(z)));
    if (pick !== undefined && busy < (wanted !== undefined ? 2 : 1)) { this._trim(room, seen, R.lightBytes(pick)); this._start(rooms[pick]); } else this._trim(room, seen, 0);
  }
  _used() { return this.rooms.reduce((a, r) => a + (r.state === 'fora' ? 0 : this.R.lightBytes(r.z)), 0); }
  _fits(z) { return this._used() + this.R.lightBytes(z) <= this.limit; }
  _trim(room, seen, extra) { // acima do teto, solta primeiro quem está há mais tempo fora de vista; o que está na tela nunca sai
    if (this._used() + extra <= this.limit) return; const old = this.rooms.filter((r) => r.state === 'pronto' && r.z !== room && !seen.includes(r.z) && this.clock - r.seen > KEEP).sort((a, b) => a.seen - b.seen);
    while (this._used() + extra > this.limit && old.length) this._drop(old.shift());
  }
}
