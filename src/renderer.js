import { program, mat4, FULL_VS, track } from './gl.js';
import * as S from './shaders.js';
import { PANO_FS, SKY_FS, sementeDe, alturaDoOlho } from './paisagem.js';
import { makeTextures, makeModelos, ceus } from './textures.js';
import { V, corByte } from './geometry.js';
import { extrasDe } from './materials.js';

const NITIDEZ = 0.12; // realce da imagem acumulada, de 0 a 0,2
const VINHETA = 0.08; // quanto os cantos escurecem, de 0 a 1; o modo de fotografia fica sem
const ENV_LOD = 6, FADE = 0.7; // FADE: segundos da passagem da luz média para a detalhada quando um cômodo carrega
// desvios menores que um pixel, bem espalhados (sequência de Halton, bases 2 e 3)
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, DESVIOS = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);
const FACES = [[[0, 0, -1], [0, -1, 0], [-1, 0, 0]], [[0, 0, 1], [0, -1, 0], [1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, -1]], [[-1, 0, 0], [0, -1, 0], [0, 0, 1]]];

function caixaVidro(G) {
  return G.a.map((x, i) => G.n === 0 ? [G.c, G.y[i], x] : [x, G.y[i], G.c]);
}

const corners = ([a, b]) => Array.from({ length: 8 }, (_, i) => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
// retângulo na tela (0..1) que cobre uma caixa, ou null se ela não aparece
function screenRect(box, vp) {
  const E = 0.03, c = corners(box).map((p) => [0, 1, 3].map((r) => vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r])), q = [1, 1, 0, 0]; let any = false;
  const put = (x, y, w) => { const u = x / w * 0.5 + 0.5, v = y / w * 0.5 + 0.5; any = true; q[0] = Math.min(q[0], u); q[1] = Math.min(q[1], v); q[2] = Math.max(q[2], u); q[3] = Math.max(q[3], v); };
  for (let i = 0; i < 8; i++) {
    const a = c[i]; if (a[2] >= E) put(...a);
    for (const k of [1, 2, 4]) { if (i & k) continue; const b = c[i | k]; if ((a[2] < E) !== (b[2] < E)) { const t = (E - a[2]) / (b[2] - a[2]); put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, E); } } // aresta que cruza o plano da câmera
  }
  if (!any || q[0] >= 1 || q[1] >= 1 || q[2] <= 0 || q[3] <= 0) return null; return [Math.max(0, q[0]), Math.max(0, q[1]), Math.min(1, q[2]), Math.min(1, q[3])];
}
const cross = (a, b) => { const c = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]; return c[0] < c[2] && c[1] < c[3] ? c : null; };

export const openGL = (canvas) => canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });

export class Renderer {
  // Q: nível de qualidade (quality.js); casa: ver planta.js; piso: altura do piso acima da rua, em metros, para a paisagem
  constructor(canvas, Q, casa, piso) {
    // ?aa=msaa desliga a soma de quadros, para comparar com o MSAA sozinho
    if (Q.taa && new URLSearchParams(globalThis.location?.search).get('aa') === 'msaa') Q = { ...Q, taa: false };
    this.Q = Q; this.casa = casa; this.piso = piso; this.sol = 0; this.zones = casa.zones; this.slots = casa.layers; const gl = this.gl = openGL(canvas);
    this.portas = new Map();
    for (const G of casa.glass) {
      if (G.porta == null) continue;
      if (!this.portas.has(G.porta)) this.portas.set(G.porta, { folhas: [], p: [0, 0, 0] });
      this.portas.get(G.porta).folhas.push(G);
    }
    for (const { folhas, p } of this.portas.values()) {
      p[folhas[0].n] = folhas.reduce((s, f) => s + f.c, 0) / folhas.length;
    }
    if (!gl) throw new Error('Este navegador não oferece WebGL2.');
    track(gl); const float = gl.getExtension('EXT_color_buffer_float'); this.small = float ? gl.R11F_G11F_B10F : gl.RGBA16F; // sem a extensão completa só o formato maior aceita desenho
    if (!float && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('A placa de vídeo não aceita renderização HDR.');
    gl.getExtension('OES_texture_float_linear');
    this.canvas = canvas; this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.queries = []; this.gpuMs = 0;
    const P = (a, b) => program(gl, a, b);
    this.p = { main: P(S.MAIN_VS, S.MAIN_FS(Q, casa)), depth: P(S.DEPTH_VS(casa.sois.length > 1), S.DEPTH_FS), sky: P(S.SKY_VS, SKY_FS(casa.momentos.length)), pano: P(FULL_VS, PANO_FS(Q, sementeDe(casa.id))), glass: P(S.GLASS_VS, S.GLASS_FS), curvo: P(S.CURVO_VS, S.CURVO_FS), filter: P(FULL_VS, S.FILTER_FS), sum: P(FULL_VS, S.SUM_FS(casa.layers)), down: P(FULL_VS, S.DOWN_FS), up: P(FULL_VS, S.UP_FS), lum: P(FULL_VS, S.LUM_FS), con: P(S.CON_VS, S.CON_FS), conBlur: P(FULL_VS, S.CON_BLUR), post: P(FULL_VS, S.POST_FS), ...(Q.taa ? { taa: P(FULL_VS, S.TAA_FS) } : {}) };
    const curva = new URLSearchParams(globalThis.location?.search).get('tratamento');
    this.tratamento = S.TRATAMENTOS.includes(curva) ? curva : S.TRATAMENTO_PADRAO;
    this.camadasCupula = casa.zones.map(z => Int32Array.from({length:casa.grupos}, (_,g) => z.slots.indexOf(g)));
    this.exposure = 4; this.scale = 0; this.envStep = 0; this.envZone = 0; this.envDirty = casa.zones.map(() => 2); this.eyeZone = 0; this.empty = gl.createVertexArray();
  }

  dispose() { const gl = this.gl; if (this.sync) gl.deleteSync(this.sync); this.queries = []; gl.bindVertexArray(null); gl.freeAll(); }

  // averages[z]: luz média de cada camada (RGB), usada enquanto o cômodo não carrega
  setScene(s, averages) {
    const gl = this.gl, ZONES = this.zones, NUM_SLOTS = this.slots; this.scene = s;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, s.vertices, gl.STATIC_DRAW);
    const at = (i, n, t, norm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, s.stride, o); };
    at(0, 3, gl.FLOAT, false, 0); at(1, 2, gl.FLOAT, false, 12); at(2, 2, gl.FLOAT, false, 20); at(3, 3, gl.SHORT, true, 28); at(5, 4, gl.UNSIGNED_BYTE, true, 36);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, s.stride, 34);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.indices, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.averages = averages; this.zoneH = ZONES.map((_, z) => s.bands[z] - (z ? s.bands[z - 1] : 0)); this.lmY = ZONES.map((_, z) => [s.atlasH / this.zoneH[z], -(z ? s.bands[z - 1] : 0) / this.zoneH[z]]);
    this.light = ZONES.map((_, z) => this._lightRoom(z, 1, 1)); this.coming = [];
    for (const [z, L] of this.light.entries()) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, L.lm); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 1, 1, NUM_SLOTS, gl.RGB, gl.FLOAT, new Float32Array(averages[z])); }
    this.flat = this.light.slice(); this.sumKeys = [];
    this.tex = makeTextures(gl, this.Q.tex, this.Q.aniso, extrasDe(this.casa.planta)); this.mod = makeModelos(gl, this.casa.camadas, this.Q.mod, this.Q.aniso); this._sun(); this._contato(); this._ceu(); this._pano(); this._env();
  }

  // cores novas nas superfícies de índice i, sem mexer no resto (ver repintar em scene.js)
  repintar(indices, cores) {
    const gl = this.gl, { vertices, stride, patches } = this.scene, b = new Uint8Array(vertices); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    for (const i of indices) { const { v0 } = patches[i], a = v0 * stride, n = patches[i].n * stride, cor = cores[i].tint.map(corByte); for (let o = a + 36; o < a + n; o += stride) b.set(cor, o); gl.bufferSubData(gl.ARRAY_BUFFER, a, b, a, n); }
    this.envDirty.fill(2); this.reiniciar(); // os reflexos também mudam de cor
  }

  // ---------- luz por cômodo: duas texturas, as camadas e a soma delas com as luzes de agora
  _lightRoom(z, w, h) {
    const gl = this.gl, clamp = (T) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, k, v); };
    const lm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, lm); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGB9_E5, w, h, this.slots); clamp(gl.TEXTURE_2D_ARRAY);
    const sum = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sum); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); clamp(gl.TEXTURE_2D);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0); return { lm, sum, fb, w, h, k: 1 };
  }
  _free(L) { const gl = this.gl; gl.deleteTexture(L.lm); gl.deleteTexture(L.sum); gl.deleteFramebuffer(L.fb); }
  lightBytes(z) { return this.scene.atlasW * this.zoneH[z] * (4 * this.slots + 8); }
  beginLight(z) { this.coming[z] = this._lightRoom(z, this.scene.atlasW, this.zoneH[z]); }
  uploadLight(z, layer, row, rows, tex) { const gl = this.gl, W = this.scene.atlasW; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.coming[z].lm); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, row, layer, W, rows, 1, gl.RGB, gl.UNSIGNED_INT_5_9_9_9_REV, tex, row * W); }
  finishLight(z) { this.light[z] = this.coming[z]; this.coming[z] = null; this.light[z].k = 0; this.sumKeys[z] = null; }
  cancelLight(z) { if (this.coming[z]) this._free(this.coming[z]); this.coming[z] = null; }
  dropLight(z) { this._free(this.light[z]); this.light[z] = this.flat[z]; this.sumKeys[z] = null; }
  skipFade() { for (const [z, L] of this.light.entries()) if (L.k < 1) { L.k = 1; this.sumKeys[z] = null; } this.envDirty.fill(2); }

  _drawZone(z, cull) { // duas chamadas por cômodo: faces simples e tecidos/folhas
    const gl = this.gl, [a, b] = this.scene.passes[z];
    if (cull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, a[1], gl.UNSIGNED_INT, a[0] * 4); gl.disable(gl.CULL_FACE); if (b[1]) gl.drawElements(gl.TRIANGLES, b[1], gl.UNSIGNED_INT, b[0] * 4);
  }

  // cômodos visíveis: atravessa as portas cujo retângulo na tela cruza o da passagem anterior
  visible(zone, vp, rect = [0, 0, 1, 1]) {
    const out = this.through = new Map([[zone, rect]]); // cômodo -> parte da tela por onde ele aparece
    const walk = (z, r, depth, from) => {
      if (depth > 3) return;
      for (const P of this.casa.portals) {
        const n = P.a === z ? P.b : P.b === z ? P.a : -1; if (n < 0 || n === from) continue; const q = screenRect(P.box, vp); if (!q) continue;
        const c = cross(r, q); if (!c) continue; const o = out.get(n); out.set(n, o ? [Math.min(o[0], c[0]), Math.min(o[1], c[1]), Math.max(o[2], c[2]), Math.max(o[3], c[3])] : c); walk(n, c, depth + 1, z);
      }
    };
    walk(zone, rect, 0, -1); return [...out.keys()];
  }

  // outra hora do dia, em planta com mais de um sol: refaz os mapas de sombra. main.js só troca quando o sol direto está apagado
  usarSol(i) { if (i === this.sol) return; this.sol = i; this._sun(); this.envDirty.fill(2); this.reiniciar(); }
  _sun() { // um mapa de sombra por abertura, ajustado ao feixe que entra por ela; desenhados uma vez por sol
    const gl = this.gl, { dir: z, beams } = this.casa.sois[this.sol], x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), T = gl.TEXTURE_2D_ARRAY;
    if (!this.sunTex) { this.sunTex = gl.createTexture(); gl.bindTexture(T, this.sunTex); gl.texStorage3D(T, 1, gl.DEPTH_COMPONENT32F, this.Q.sun, this.Q.sun, Math.max(1, ...this.casa.sois.map((s) => s.beams.length))); } else gl.bindTexture(T, this.sunTex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.drawBuffers([gl.NONE]);
    this.sun = beams.map(({ box, zones }, i) => {
      const c = corners(box).map((p) => [V.dot(p, x), V.dot(p, y)]), lo = [0, 1].map((k) => Math.min(...c.map((p) => p[k]))), hi = [0, 1].map((k) => Math.max(...c.map((p) => p[k])));
      const M = mat4.mul(mat4.ortho(lo[0], hi[0], lo[1], hi[1], -14, 14), mat4.view(x, y, z, [0, 0, 0]));
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, this.sunTex, 0, i); gl.viewport(0, 0, this.Q.sun, this.Q.sun); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      gl.useProgram(this.p.depth.id); gl.uniformMatrix4fv(this.p.depth.u.uVP, false, M); gl.bindVertexArray(this.vao); for (const zz of zones) this._drawZone(zz, false);
      return { M, soft: [0.0105 / (hi[0] - lo[0]), 0.0085 / (hi[1] - lo[1])] };
    });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
  }

  _contato() { // sombra de contato no chão de cada cômodo, desenhada uma única vez
    const gl = this.gl, { con, conBlur } = this.p, fb = gl.createFramebuffer(), M = 0.1, R = 0.045, tex = (w, h, n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, n, gl.R8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    this.con = this.zones.map(({ lo, hi }, z) => {
      const x = lo[0] - M, y = lo[2] - M, sx = hi[0] + M - x, sy = hi[2] + M - y, k = Math.min(130, this.Q.sun * 0.75 / Math.max(sx, sy)), w = Math.ceil(sx * k), h = Math.ceil(sy * k), r = [x, y, 1 / sx, 1 / sy];
      const a = tex(w * 2, h * 2, 2), d = gl.createRenderbuffer(), t = tex(w, h, 5); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w * 2, h * 2); // desenha com o dobro dos pontos e guarda a metade
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      gl.viewport(0, 0, w * 2, h * 2); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(con.id); gl.uniform4fv(con.u.uR, r); gl.bindVertexArray(this.vao); this._drawZone(z, false);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.useProgram(conBlur.id); gl.bindVertexArray(this.empty); this._bind(conBlur, 'uT', 0, gl.TEXTURE_2D, a); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform2f(conBlur.u.uS, R / sx, R / sy); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteTexture(a); gl.deleteRenderbuffer(d); return { t, r };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
  }

  // fotos do céu da vista que chegaram (dia e tarde), usadas só ao desenhar o panorama
  _ceu() {
    const gl = this.gl;
    this.ceu = ['dia', 'tarde'].map((h) => {
      const im = ceus[h]; if (!im) return null; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, im.width, im.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
    });
    const im = ceus.copas; this.copas = null; if (!im) return;
    this.copas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.copas); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, 7, gl.R8, im.width, im.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  // outro andar: redesenha os três horários da vista e atualiza os reflexos
  panorama(foto, dados) {
    const gl = this.gl;
    if (this.captura) {
      gl.deleteTexture(this.captura.textura);
      this.captura = null;
      this.envDirty.fill(2); this.reiniciar(); // a soma de quadros ainda guarda a vista antiga
    }
    if (!foto) return;
    const textura = gl.createTexture();
    if (!textura) throw Error('Sem memória para a vista');
    const tipo = gl.TEXTURE_2D;
    gl.bindTexture(tipo, textura);
    gl.texImage2D(tipo, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, foto);
    gl.texParameteri(tipo, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(tipo, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(tipo);
    gl.bindTexture(tipo, null);
    if (gl.getError() !== gl.NO_ERROR) {
      gl.deleteTexture(textura);
      throw Error('Falha na textura da vista');
    }
    // Fração da volta que leva o norte do desenho até a coluna correspondente.
    const centro = 0.5 + ((this.casa.solReal?.norte ?? 0) - dados.azimute) / 360;
    this.captura = { textura, centro, horizonte: dados.horizonte };
    this.envDirty.fill(2); this.reiniciar();
  }
  vista(piso) { if (alturaDoOlho(piso) === alturaDoOlho(this.piso)) return; this.piso = piso; this._pano(); this.envDirty.fill(2); this.reiniciar(); }
  _pano() {
    const gl = this.gl, [w, h] = this.Q.pano.map((n) => Math.min(n, gl.getParameter(gl.MAX_TEXTURE_SIZE))), p = this.p.pano, t = this.pano ?? gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); if (!this.pano) gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, this.small, w, h, this.casa.momentos.length); this.pano = t;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(p.id); gl.uniform1f(p.u.uAlt, alturaDoOlho(this.piso)); gl.bindVertexArray(this.empty);
    this._bind(p, 'uCeuDia', 0, gl.TEXTURE_2D, this.ceu[0]); this._bind(p, 'uCeuTarde', 1, gl.TEXTURE_2D, this.ceu[1]); gl.uniform2f(p.u.uTemCeu, +!!this.ceu[0], +!!this.ceu[1]); this._bind(p, 'uCopas', 2, gl.TEXTURE_2D, this.copas); gl.uniform1f(p.u.uTemCopa, +!!this.copas); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    const { momentos, sois, solReal } = this.casa, f = this.casa.frente; // com data e lugar, o sol ilumina a cidade do lado certo, visto da fachada principal
    for (const [i, m] of momentos.entries()) { const d = sois[m.sol].dir; gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); gl.uniform3fv(p.u.uMode, m.peso); gl.uniform3fv(p.u.uSol, solReal && !m.peso[2] ? [d[0] * f[0] + d[2] * f[1], d[1], d[2] * f[0] - d[0] * f[1]] : [0, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  _env() {
    const gl = this.gl, mk = (n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, n, gl.RGBA16F, this.Q.env, this.Q.env); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    this.envRaw = mk(Math.log2(this.Q.env) + 1); this.env = this.zones.map(() => mk(ENV_LOD)); this.envSpare = mk(ENV_LOD);
    this.envDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.envDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.Q.env, this.Q.env);
    this.envFB = gl.createFramebuffer(); this.filtFB = gl.createFramebuffer();
  }

  // Cada cômodo tem sua própria lista de luzes. Só soma os pedidos, e só se alguma luz mudou.
  sumLights(st, zones) {
    const keys = this.sumKeys, todo = zones.filter((z) => keys[z] !== st.key); if (!todo.length) return;
    const gl = this.gl, p = this.p.sum, NUM_SLOTS = this.slots, u = new Float32Array(NUM_SLOTS * 3); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.useProgram(p.id); gl.bindVertexArray(this.empty);
    for (const z of todo) {
      const L = this.light[z], avg = [0, 0, 0]; keys[z] = L.k < 1 ? null : st.key;
      this.zones[z].slots.forEach((g, s) => { for (let c = 0; c < 3; c++) { const v = u[s * 3 + c] = g < 0 ? 0 : st.G[g * 3 + c]; if (s < NUM_SLOTS - 1) avg[c] += v * this.averages[z][s * 3 + c]; } });
      (this.mediaLuz ??= [])[z] = avg;
      gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb); gl.viewport(0, 0, L.w, L.h); this._bind(p, 'uLM', 0, gl.TEXTURE_2D_ARRAY, L.lm); gl.uniform3fv(p.u.uG, u); gl.uniform3fv(p.u.uAvg, avg); gl.uniform1f(p.u.uK, L.k * L.k * (3 - 2 * L.k)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  // balanço de branco pela cor da luz do cômodo da câmera, não pela imagem (uma parede verde puxaria a cor). Não muda o brilho
  alvoBranco() {
    const media = this.mediaLuz?.[this.eyeZone]; if (!media) return null;
    const Y = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, a = media.map((v) => v + 0.002); // com tudo apagado, tende ao neutro
    const w = a.map((v) => (Y(a) / v) ** S.IMAGEM.branco), k = Y(a) / Y(a.map((v, i) => v * w[i]));
    return w.map((v) => v * k);
  }
  _fade(st) { const dt = Math.min(0.1, Math.max(0, st.time - (this.t0 ?? st.time))); this.t0 = st.time; for (const L of this.light) if (L.k < 1 && (L.k = Math.min(1, L.k + dt / FADE)) === 1) this.envDirty.fill(2); }

  // As sondas de reflexo são atualizadas aos poucos: uma face (ou um filtro de face) por quadro, a do cômodo atual primeiro.
  stepEnv(st) {
    const gl = this.gl, k = this.envStep, D = this.envDirty;
    if (k === 0) {
      // A TV renova o nível 1 a cada quadro. Primeiro atenda os cômodos que
      // ainda não receberam a nova iluminação ou paisagem (nível 2).
      const near = [this.eyeZone, ...this.seen ?? [], ...D.keys()];
      const z = near.find(q => D[q] === 2) ?? near.find(q => D[q] > 0);
      if (z === undefined) return;
      this.envZone = z;
    }
    const zone = this.envZone, pr = this.zones[zone].probe;
    if (k < 6) {
      const [x, y, z] = FACES[k], vp = mat4.mul(mat4.persp(Math.PI / 2, 1, 0.05, 40), mat4.view(x, y, z, pr)), zones = this.visible(zone, vp); this.sumLights(st, zones);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.envFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, this.envRaw, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.envDepth);
      this._pass(st, vp, pr, this.Q.env, this.Q.env, { raw: 1, zones });
      if (k === 5) { gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.envRaw); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); }
    } else {
      const p = this.p.filter, dst = this.envSpare, face = k - 6; gl.useProgram(p.id); gl.bindVertexArray(this.empty); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.filtFB); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.envRaw); gl.uniform1i(p.u.uSrc, 0); gl.uniform1i(p.u.uFace, face); gl.uniform1f(p.u.uSz, this.Q.env);
      for (let l = 0; l < ENV_LOD; l++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, dst, l); gl.viewport(0, 0, this.Q.env >> l, this.Q.env >> l); gl.uniform1f(p.u.uR, l / (ENV_LOD - 1)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (face === 5) { this.envSpare = this.env[zone]; this.env[zone] = dst; D[zone]--; }
    }
    this.envStep = (k + 1) % 12;
  }

  // esquece os quadros anteriores: o próximo vale sozinho
  reiniciar() { this.passado = null; }

  // Soma o quadro aos anteriores e devolve onde ficou o resultado. vp: com o desvio deste quadro; limpa: sem ele
  _temporal(st, cam, vp, limpa) {
    const gl = this.gl, k = this.p.taa, a = this.passado, [novo, velho] = this.hist;
    // salto de cômodo ou troca brusca de zoom: nada do quadro anterior serve
    const vale = a && V.len(V.sub(cam.p, a.p)) < 0.6 && Math.abs(Math.log(cam.fov / a.fov)) < 0.15;
    const parada = vale && limpa.every((v, i) => Math.abs(v - a.vp[i]) < 1e-5), n = parada ? Math.min(a.n + 1, 24) : 0, mudaLuz = vale && a.luz !== st.key;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.empty); gl.useProgram(k.id); gl.bindFramebuffer(gl.FRAMEBUFFER, novo.fb); gl.viewport(0, 0, novo.w, novo.h);
    this._bind(k, 'uT', 0, gl.TEXTURE_2D, this.hdr.t); this._bind(k, 'uH', 1, gl.TEXTURE_2D, velho.t); this._bind(k, 'uZ', 2, gl.TEXTURE_2D, this.hdr.z);
    gl.uniform2f(k.u.uPx, 1 / novo.w, 1 / novo.h); gl.uniform1f(k.u.uGanho, vale ? this.exposure / a.exp : 1);
    // parada, a média fica mais longa e mais tolerante aos poucos, para não haver salto ao parar nem ao voltar a andar
    gl.uniform1f(k.u.uPeso, !vale ? 1 : mudaLuz ? 0.5 : 0.1 - 0.05 * n / 24); gl.uniform1f(k.u.uFolga, mudaLuz ? 1 : 1.25 + 0.75 * n / 24);
    gl.uniformMatrix4fv(k.u.uInv, false, mat4.inv(vp)); gl.uniformMatrix4fv(k.u.uVPn, false, limpa); gl.uniformMatrix4fv(k.u.uVPa, false, vale ? a.vp : limpa);
    const E = this.espelhada; this._bind(k, 'uZe', 3, gl.TEXTURE_2D, E ? this.mir.z : null); if (E) { gl.uniformMatrix4fv(k.u.uInvE, false, mat4.inv(E.vp)); gl.uniformMatrix4fv(k.u.uVPnE, false, mat4.mul(limpa, E.refl)); gl.uniformMatrix4fv(k.u.uVPaE, false, mat4.mul(vale ? a.vp : limpa, E.refl)); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); this.hist.reverse(); this.passado = { vp: limpa, p: cam.p.slice(), fov: cam.fov, exp: this.exposure, luz: st.key, n }; return novo;
  }

  resize(w, h, scale) {
    w = Math.max(1, w); h = Math.max(1, h); if (w === this.W && h === this.H && scale === this.scale) return; const gl = this.gl;
    if (w !== this.W || h !== this.H) { this.canvas.width = w; this.canvas.height = h; } this.W = w; this.H = h; this.scale = scale;
    this.old?.forEach((f) => f()); this.old = [];
    const samples = Math.min(this.Q.samples, gl.getParameter(gl.MAX_SAMPLES));
    const target = (tw, th, ms, fmt = ms ? gl.RGB10_A2 : gl.RGBA16F) => {
      const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, tw, th);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); this.old.push(() => { gl.deleteTexture(t); gl.deleteFramebuffer(fb); });
      const o = { t, fb, w: tw, h: th };
      if (ms) { o.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.ms); const rb = [[gl.COLOR_ATTACHMENT0, fmt], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].map(([a, f]) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, tw, th); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; }); this.old.push(() => { rb.forEach((r) => gl.deleteRenderbuffer(r)); gl.deleteFramebuffer(o.ms); }); }
      return o;
    };
    const rw = Math.max(2, Math.round(w * scale)), rh = Math.max(2, Math.round(h * scale));
    this.hdr = target(rw, rh, true); this.reiniciar();
    const mk = this.Q.mirror; this.mir = mk ? target(Math.ceil(rw * mk), Math.ceil(rh * mk), true) : null; this.bloom = [];
    let bw = Math.ceil(w / this.Q.bloom), bh = Math.ceil(h / this.Q.bloom); while (this.bloom.length < 6 && Math.min(bw, bh) > 6) { this.bloom.push(target(bw, bh, false, this.small)); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
    this.lum = target(1, 1, false);
    if (this.Q.taa) { // dois quadros acumulados, um lido e outro escrito, e as profundidades sem as amostras extras
      this.hist = [target(rw, rh, false), target(rw, rh, false)]; for (const o of [this.hdr, this.mir]) if (o) {
        o.z = gl.createTexture(); o.zfb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, o.z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, o.w, o.h);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, o.zfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.z, 0); this.old.push(() => { gl.deleteTexture(o.z); gl.deleteFramebuffer(o.zfb); });
      }
    }
  }

  _bind(p, name, unit, type, tex) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type, tex); gl.uniform1i(p.u[name], unit); }

  _probe(p, z) { const gl = this.gl, q = this.zones[z]; gl.uniform3fv(p.u.uB0, q.lo); gl.uniform3fv(p.u.uB1, q.hi); gl.uniform3fv(p.u.uPR, q.probe); this._bind(p, 'uEnv', 3, gl.TEXTURE_CUBE_MAP, this.env[z]); }

  // A comparação só habilita o atlas direcional quando as dimensões conferem.
  direcoes(bytes) {
    const gl = this.gl, {atlasW:w,atlasH:h} = this.scene;
    if (bytes.length !== w*h*8) throw Error('Atlas direcional incompatível');
    const t = this.momentos = gl.createTexture(), tipo = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(tipo,t);
    gl.texImage3D(tipo,0,gl.RGBA8,w,h,2,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    gl.texParameteri(tipo,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tipo,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    // A mesma profundidade solar serve à busca de bloqueadores e ao teste de sombra.
    this.amostraSol = gl.createSampler();
    for (const chave of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.samplerParameteri(this.amostraSol,chave,gl.NEAREST);
    for (const chave of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.samplerParameteri(this.amostraSol,chave,gl.CLAMP_TO_EDGE);
  }

  _profundidade(st,vp,cam,zones) {
    const gl=this.gl,{w,h}=this.hdr;
    if (!this.prof) {
      const t=gl.createTexture(),fb=gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,w,h);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);
      const difusa=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,difusa);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,difusa,0);
      this.prof={t,fb,difusa};
      this.old.push(()=>{gl.deleteFramebuffer(fb);gl.deleteTexture(t);gl.deleteTexture(difusa);this.prof=null;});
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.prof.fb);
    if (this.natural60) {
      // A primeira passagem registra a energia difusa, sem reflexos ou vidro.
      this._pass(st,vp,cam.p,w,h,{zones,difusa:true});
    } else {
    gl.viewport(0,0,w,h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.p.depth.id);
    gl.uniformMatrix4fv(this.p.depth.u.uVP,false,vp); gl.bindVertexArray(this.vao);
    for (const z of zones) this._drawZone(z,true);
    }
    this.centroX = w * (.5 - (cam.sx ?? 0));
    this.centroY = h * (.5 - (cam.sy ?? 0));
    this.focal=h*.5/Math.tan(cam.fov*.5);
    this.baseCamera=[0,1,2].flatMap(i=>[cam.x[i],cam.y[i],cam.z[i]]);
  }

  _pass(st, vp, eye, w, h, { raw = 0, mirror = null, difusa = false, zones, skyVP = vp, clip = null } = {}) { // clip: recorte já em uso, em pontos [x0, y0, x1, y1]
    const gl = this.gl, p = this.p.main; gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.id); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform3fv(p.u.uEye, eye); gl.uniform1f(p.u.uExp, this.exposure); gl.uniform1i(p.u.uRaw, raw); gl.uniform2f(p.u.uRes, w, h); gl.uniform3fv(p.u.uE, st.E); gl.uniform1f(p.u.uTime, st.time);
    this._bind(p, 'uAlb', 1, gl.TEXTURE_2D_ARRAY, this.tex.alb); this._bind(p, 'uNrm', 2, gl.TEXTURE_2D_ARRAY, this.tex.nrm); this._bind(p, 'uSun', 4, gl.TEXTURE_2D_ARRAY, this.sunTex); this._bind(p, 'uMir', 5, gl.TEXTURE_2D, mirror || raw || !this.mir ? null : this.mir.t);
    if (this.mod) { this._bind(p, 'uModCor', 12, gl.TEXTURE_2D_ARRAY, this.mod.cor); this._bind(p, 'uModRel', 13, gl.TEXTURE_2D_ARRAY, this.mod.rel); }
    const hibrida = !!(this.contato60 && !mirror && !raw && !difusa);
    const natural = hibrida && !!this.natural60;
    if (p.u.uCupula) gl.uniform1i(p.u.uCupula, +(!!this.natural60 && this.cupula60 !== false));
    if (p.u.uPotencia) gl.uniform3fv(p.u.uPotencia, st.G);
    gl.uniform1i(p.u.uGravarDifusa,+difusa);
    gl.uniform1i(p.u.uNatural,+natural);
    this._bind(p,'uDifusa',11,gl.TEXTURE_2D,natural ? this.prof.difusa : null);
    gl.uniform1i(p.u.uHibrida,+hibrida);
    gl.uniform1i(p.u.uDirecional,+!!this.momentos);
    gl.uniform1f(p.u.uDia,Math.min(1,st.G[1]/1.7));
    this._bind(p,'uMomentos',8,gl.TEXTURE_2D_ARRAY,this.momentos ?? null);
    this._bind(p,'uBloqueios',9,gl.TEXTURE_2D_ARRAY,this.momentos ? this.sunTex : null);
    gl.bindSampler(9,this.amostraSol ?? null);
    this._bind(p,'uProf',10,gl.TEXTURE_2D,hibrida ? this.prof.t : null);
    if (hibrida) {
      gl.uniform1f(p.u.uFocal,this.focal);
      gl.uniform2f(p.u.uCentro, this.centroX, this.centroY);
      gl.uniformMatrix3fv(p.u.uCamera,false,this.baseCamera);
    }
    gl.frontFace(mirror ? gl.CW : gl.CCW); gl.bindVertexArray(this.vao);
    const sol = this.casa.sois[this.sol]; for (const z of zones) {
      gl.uniform1f(p.u.uBrisa, st.brisa && this.zones[z].externo && !raw ? st.time : -1);
      const q = this.zones[z], g = q.tv * 3, s = this.sun[sol.raio[z]]; this._probe(p, z); this._bind(p, 'uLM', 0, gl.TEXTURE_2D_ARRAY, this.light[z].lm); this._bind(p, 'uSum', 6, gl.TEXTURE_2D, this.light[z].sum); gl.uniform2fv(p.u.uLMY, this.lmY[z]); this._bind(p, 'uCon', 7, gl.TEXTURE_2D, this.con[z].t); gl.uniform4fv(p.u.uConR, this.con[z].r); if (g < 0) gl.uniform3f(p.u.uTVG, 0, 0, 0); else gl.uniform3fv(p.u.uTVG, st.G.subarray(g, g + 3)); gl.uniform1i(p.u.uMirOn, !raw && !mirror && this.mirror?.porta == null && this.mirror?.zone === z ? 1 : 0);
      if (s) { gl.uniform3fv(p.u.uSunC, st.sunC); if (p.u.SD) gl.uniform3fv(p.u.SD, sol.dir); gl.uniformMatrix4fv(p.u.uSunM, false, s.M); gl.uniform2fv(p.u.uSunS, s.soft); gl.uniform1f(p.u.uSunL, sol.raio[z]); } else gl.uniform3f(p.u.uSunC, 0, 0, 0);
      if (this.natural60 && p.u.uCamadaCupula) {
        gl.uniform1iv(p.u.uCamadaCupula, this.camadasCupula[z]);
        gl.uniform1f(p.u.uCargaCupula, this.light[z].k);
      }
      if (natural) {
        const ativas=this.casa.lights.filter(l=>l.zones.includes(z)&&st.G[l.g*3+1]>0).map(l=>{
          const area=l.type==='bulb'?1:l.r?Math.PI*l.r*l.r:l.w*l.h;
          return [...l.p,area*l.k*st.G[l.g*3+1]];
        }).sort((a,b)=>b[3]-a[3]).slice(0,16);
        gl.uniform1i(p.u.uTotalFontes,ativas.length);
        if(ativas.length) gl.uniform4fv(p.u.uFontes,ativas.flat());
      } else if (hibrida) {
        let melhor=0, fonte=V.add(eye,[0,3,0]);
        for (const l of this.casa.lights) {
          if (!l.zones.includes(z)) continue;
          const peso=st.G[l.g*3+1]/(.2+V.len(V.sub(l.p,eye))**2);
          if (peso>melhor) { melhor=peso; fonte=l.p; }
        }
        gl.uniform3fv(p.u.uFonte,fonte);
      }
      this._drawZone(z, true);
    }
    if (difusa) return;
    gl.frontFace(gl.CCW); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.empty); gl.depthMask(false); const sees = (z) => zones.includes(z);
    // céu e paisagem: atrás de cada janela à vista, ou na tela toda se há uma área aberta. Uma fachada por vez, porque cada uma olha para um lado
    const fronts = new Map(), add = (side, r) => { const o = fronts.get(side); fronts.set(side, o ? [Math.min(o[0], r[0]), Math.min(o[1], r[1]), Math.max(o[2], r[2]), Math.max(o[3], r[3])] : r); };
    for (const z of zones) if (this.zones[z].externo) add(this.zones[z].frente, [0, 0, 1, 1]);
    for (const P of this.casa.portals) if (P.exterior && !fronts.has(P.side) && sees(P.a)) { const r = screenRect(P.box, vp); if (r) add(P.side, r); }
    for (const [side, r] of [...fronts].sort(([, p], [, q]) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]))) {
      const part = fronts.size > 1, cut = clip ?? [0, 0, w, h]; if (part) { const x = Math.max(cut[0], Math.floor(r[0] * w)), y = Math.max(cut[1], Math.floor(r[1] * h)); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.max(0, Math.min(cut[2], Math.ceil(r[2] * w)) - x), Math.max(0, Math.min(cut[3], Math.ceil(r[3] * h)) - y)); }
      const k = this.p.sky; gl.useProgram(k.id); gl.uniformMatrix4fv(k.u.uInv, false, mat4.inv(skyVP)); gl.uniform3fv(k.u.uEye, eye); gl.uniform1f(k.u.uExp, this.exposure); gl.uniform1i(k.u.uRaw, raw); gl.uniform1fv(k.u.uMode, st.mode); gl.uniform1f(k.u.uSkyK, st.skyK); gl.uniform2f(k.u.uDir, side.eixo ? 0 : side.s, side.eixo ? side.s : 0); this._bind(k, 'uPano', 0, gl.TEXTURE_2D_ARRAY, this.pano);
      this._bind(k, 'uFotoVista', 1, gl.TEXTURE_2D, this.captura?.textura ?? null);
      gl.uniform2f(k.u.uCalibracao, this.captura?.centro ?? 0, this.captura?.horizonte ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); if (part) { if (clip) gl.scissor(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]); else gl.disable(gl.SCISSOR_TEST); }
    }
    const curvos = raw ? [] : zones.filter((z) => this.scene.passes[z][2][1]);
    if (curvos.length) { // antes das vidraças, que leem o que já está na tela
      const c = this.p.curvo; gl.useProgram(c.id); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(c.u.uVP, false, vp); gl.uniform3fv(c.u.uEye, eye); gl.uniform1f(c.u.uExp, this.exposure); gl.uniform1i(c.u.uRaw, 0);
      gl.enable(gl.CULL_FACE); gl.frontFace(mirror ? gl.CW : gl.CCW); gl.bindVertexArray(this.vao);
      for (const z of curvos) { const [i, n] = this.scene.passes[z][2]; this._probe(c, z); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, i * 4); }
      gl.frontFace(gl.CCW); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(this.empty);
    }
    if (!raw) {
      const g = this.p.glass; gl.useProgram(g.id); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(g.u.uVP, false, vp); gl.uniform3fv(g.u.uEye, eye); gl.uniform1f(g.u.uExp, this.exposure); gl.uniform1i(g.u.uRaw, 0);
      gl.uniform2f(g.u.uRes, w, h);
      this._bind(g, 'uPlano', 5, gl.TEXTURE_2D, mirror ? null : this.mir?.t ?? null);
      this._bind(g, 'uFundo', 6, gl.TEXTURE_2D, mirror ? null : this.hdr.t);
      // De trás para frente. Cada folha recebe a luz já transmitida pelas anteriores.
      const distancia = G => Math.abs(eye[G.n] - G.c);
      for (const G of [...this.casa.glass].sort((a, b) => distancia(b) - distancia(a))) {
        if (mirror && G.porta != null && G.porta === mirror.porta) continue;
        const r = (sees(G.lo) || sees(G.hi)) && screenRect(caixaVidro(G), vp);
        if (!r) continue;
        if (!mirror) {
          const x = Math.max(0, Math.floor(r[0]*w)-2), y = Math.max(0, Math.floor(r[1]*h)-2);
          const x1 = Math.min(w, Math.ceil(r[2]*w)+2), y1 = Math.min(h, Math.ceil(r[3]*h)+2);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdr.fb);
          gl.blitFramebuffer(x,y,x1,y1,x,y,x1,y1,gl.COLOR_BUFFER_BIT,gl.NEAREST);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdr.ms);
        }
        gl.uniform1i(g.u.uLinear, mirror ? 0 : 1);
        gl.uniform1f(g.u.uPeso, !mirror && G.porta != null && G.porta === this.mirror?.porta ? this.mirror.peso : 0);
        gl.uniform1i(g.u.uRefrata, G.lo === G.hi ? 1 : 0);
        this._probe(g, eye[G.n] < G.c ? G.lo : G.hi); gl.uniform4f(g.u.uQ, G.a[0], G.a[1], G.y[0], G.y[1]); gl.uniform2f(g.u.uC, G.c, G.n); gl.uniform1f(g.u.uK, G.k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
    }
    gl.depthMask(true);
  }
  _resolve(t) { // descarta a profundidade antes e as amostras depois: evita gravá-las na memória
    const gl = this.gl; if (t.zfb) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.zfb); gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); }
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb); gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
  }

  // janela baixa demais (um iframe espremido, por exemplo) não tem espaço nem para o primeiro nível do brilho: nada é desenhado até ela crescer
  get cabe() { return !!this.bloom?.length; }

  render(st, cam) {
    if (!this.cabe) return; const gl = this.gl; let q = null;
    if (this.timer && this.queries.length < 4) { q = gl.createQuery(); gl.beginQuery(this.timer.TIME_ELAPSED_EXT, q); }
    this.eyeZone = this.casa.zoneAt(cam.p); this._fade(st);
    // Na transição, atualiza os reflexos antes que a exposição se adapte à luz antiga.
    const etapas = this.natural60 && this.envDirty.includes(2) ? 4 : 1;
    for (let i = 0; i < etapas; i++) this.stepEnv(st);
    const view = mat4.view(cam.x, cam.y, cam.z, cam.p), lente = (c) => mat4.persp(c.fov, this.W / this.H, 0.04, 60, c.sx, c.sy); let limpa;
    if (this.Q.taa) { limpa = mat4.mul(lente(cam), view); const [x, y] = DESVIOS[this.vez = ((this.vez ?? 0) + 1) % DESVIOS.length]; cam = { ...cam, sx: (cam.sx ?? 0) + x / this.hdr.w, sy: (cam.sy ?? 0) + y / this.hdr.h }; }
    const proj = lente(cam), vp = mat4.mul(proj, view), zones = this.seen = this.visible(this.eyeZone, vp), through = this.through; this.need = zones; this.share = new Map([...through].map(([z, r]) => [z, (r[2] - r[0]) * (r[3] - r[1])])); this.sumLights(st, zones); // share: parte da tela de cada cômodo
    // só um espelho por quadro: o maior na tela
    this.mirror = this.espelhada = null; let mr = null, best = 0.0008;
    if (this.mir) for (const m of this.casa.mirrors) { if (!zones.includes(m.zone) || V.dot(V.sub(cam.p, m.p), m.n) <= 0.01) continue; const f = screenRect(m.box, vp), r = f && cross(f, through.get(m.zone)), a = r ? (r[2] - r[0]) * (r[3] - r[1]) : 0; if (a > best) { best = a; mr = r; this.mirror = m; } }
    // As folhas empilhadas compartilham o plano médio da porta. Espelhos têm prioridade.
    if (this.mir && !this.mirror) {
      for (const [porta, { folhas, p }] of this.portas) {
        const G = folhas[0], eixo = G.n, n = [0, 0, 0];
        const d = cam.p[eixo] - p[eixo];
        if (Math.abs(d) < .05) continue;
        n[eixo] = Math.sign(d);
        const zone = d < 0 ? G.lo : G.hi;
        if (!zones.includes(zone)) continue;
        const retangulos = folhas.map(f => screenRect(caixaVidro(f), vp)).filter(Boolean);
        if (!retangulos.length) continue;
        const r = retangulos.reduce((a,b) => [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]);
        const area = (r[2]-r[0])*(r[3]-r[1]);
        if (area <= best) continue;
        best = area; mr = r;
        const peso = Math.min(1, (area-.0008)/.025, (Math.abs(d)-.05)/.15);
        this.mirror = { porta, zone, p, n, peso };
      }
    }
    if (this.mirror) {
      const N = this.mirror.n, D = V.dot(this.mirror.p, N), [a, b, c] = N, refl = new Float32Array([1 - 2 * a * a, -2 * a * b, -2 * a * c, 0, -2 * a * b, 1 - 2 * b * b, -2 * b * c, 0, -2 * a * c, -2 * b * c, 1 - 2 * c * c, 0, 2 * D * a, 2 * D * b, 2 * D * c, 1]), v2 = mat4.mul(view, refl), P2 = proj.slice();
      // plano de corte oblíquo no espelho: descarta de graça o que está atrás dele
      const inv = mat4.inv(v2), n = [a, b, c, -(D + 0.012)], pl = [0, 1, 2, 3].map((c) => inv[c * 4] * n[0] + inv[c * 4 + 1] * n[1] + inv[c * 4 + 2] * n[2] + inv[c * 4 + 3] * n[3]);
      const Q = [(Math.sign(pl[0]) + P2[8]) / P2[0], (Math.sign(pl[1]) + P2[9]) / P2[5], -1, (1 + P2[10]) / P2[14]], s = 2 / (pl[0] * Q[0] + pl[1] * Q[1] + pl[2] * Q[2] + pl[3] * Q[3]);
      P2[2] = pl[0] * s; P2[6] = pl[1] * s; P2[10] = pl[2] * s + 1; P2[14] = pl[3] * s;
      const M = this.mir, mz = this.visible(this.mirror.zone, mat4.mul(proj, v2), mr), x0 = Math.max(0, Math.floor(mr[0] * M.w) - 2), y0 = Math.max(0, Math.floor(mr[1] * M.h) - 2), skyVP = mat4.mul(proj, v2); this.need = [...new Set([...zones, ...mz])]; this.sumLights(st, mz);
      gl.bindFramebuffer(gl.FRAMEBUFFER, M.ms); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.ceil(mr[2] * M.w) + 2 - x0, Math.ceil(mr[3] * M.h) + 2 - y0);
      const vpE = mat4.mul(P2, v2); if (this.mirror.porta == null) this.espelhada = { vp: vpE, refl };
      this._pass(st, vpE, V.sub(cam.p, V.mul(N, 2 * (V.dot(cam.p, N) - D))), M.w, M.h, { mirror: this.mirror, zones: mz, skyVP, clip: [x0, y0, Math.ceil(mr[2] * M.w) + 2, Math.ceil(mr[3] * M.h) + 2] }); gl.disable(gl.SCISSOR_TEST); this._resolve(M);
    }
    if (this.contato60) this._profundidade(st,vp,cam,zones);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.ms); this._pass(st, vp, cam.p, this.hdr.w, this.hdr.h, { zones }); this._resolve(this.hdr); const quadro = this.Q.taa ? this._temporal(st, cam, vp, limpa) : this.hdr;
    // bloom
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); const { down, up, lum, post } = this.p;
    const reduz = (src, n) => { gl.useProgram(down.id); for (const [i, b] of this.bloom.slice(0, n).entries()) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); gl.viewport(0, 0, b.w, b.h); this._bind(down, 'uT', 0, gl.TEXTURE_2D, src.t); gl.uniform2f(down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1i(down.u.uFirst, i === 0 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b; } };
    // a exposição mede o quadro puro: medir a soma, que já depende da exposição, faz as duas se realimentarem
    if (this.Q.taa && this._medeLuz()) { reduz(this.hdr, 3); this._lum(lum); }
    reduz(quadro); if (!this.Q.taa && this._medeLuz()) this._lum(lum);
    gl.useProgram(up.id); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 0.6);
    for (let i = this.bloom.length - 1; i > 0; i--) { const s = this.bloom[i], d = this.bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); this._bind(up, 'uT', 0, gl.TEXTURE_2D, s.t); gl.uniform2f(up.u.uPx, 0.5 / s.w, 0.5 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.useProgram(post.id); this._bind(post, 'uT', 0, gl.TEXTURE_2D, quadro.t); gl.uniform1f(post.u.uNitidez, this.Q.taa ? this.nitidez ?? NITIDEZ : 0); gl.uniform1f(post.u.uVinheta, this.semVinheta ? 0 : VINHETA); gl.uniform2f(post.u.uPx, 1 / quadro.w, 1 / quadro.h); this._bind(post, 'uBl', 1, gl.TEXTURE_2D, this.bloom[0].t); this._bind(post, 'uLoc', 2, gl.TEXTURE_2D, this.bloom[Math.min(this.Q.bloom > 2 ? 1 : 2, this.bloom.length - 1)].t); gl.uniform1i(post.u.uTratamento, S.TRATAMENTOS.indexOf(S.TRATAMENTOS.includes(this.tratamento) ? this.tratamento : S.TRATAMENTO_PADRAO)); gl.uniform1f(post.u.uSeed, (st.time * 60 % 61) | 0); gl.uniform1f(post.u.uAsp, this.W / this.H); gl.uniform3fv(post.u.uWB, this.wb ?? this.alvoBranco() ?? [1, 1, 1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (q) { gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.queries.push(q); }
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) { const r = this.queries.shift(), ns = gl.getQueryParameter(r, gl.QUERY_RESULT); if (!gl.getParameter(this.timer.GPU_DISJOINT_EXT) && ns > 0) this.gpuMs += (ns / 1e6 - this.gpuMs) * 0.1; gl.deleteQuery(r); }
  }

  _medeLuz() { // luminância média lida sem travar a GPU: recolhe a leitura pronta e diz se é a vez de outra, a cada poucos quadros
    const gl = this.gl;
    if (this.pbo) {
      if (gl.clientWaitSync(this.sync, 0, 0) === gl.TIMEOUT_EXPIRED) return false;
      const f = new Float32Array(4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteSync(this.sync); gl.deleteBuffer(this.pbo); this.pbo = null; if (isFinite(f[0]) && f[0] > 0) this.avgLum = f[0] / this.lumExp;
    }
    return this.natural60 || !((this.lumTick = (this.lumTick ?? 0) + 1) % 4);
  }

  _lum(p) { // um buffer novo por leitura
    const gl = this.gl;
    gl.useProgram(p.id); gl.bindFramebuffer(gl.FRAMEBUFFER, this.lum.fb); gl.viewport(0, 0, 1, 1); this._bind(p, 'uT', 0, gl.TEXTURE_2D, this.bloom[2 % this.bloom.length].t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Se o intervalo entre quadros ultrapassa 200 ms, a fila de leituras
    // atrasadas pode manter o brilho do dia por segundos ao anoitecer.
    if (this.quadroLento && this.envDirty.includes(2)) {
      const f = new Float32Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, f);
      if (Number.isFinite(f[0]) && f[0] > 0) this.avgLum = f[0] / this.exposure;
      this.sync = null;
      return;
    }
    this.pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.STREAM_READ);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.lumExp = this.exposure; this.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
}
