import { prepararSombras } from './sombras-gpu.js';
import { program, mat4, FULL_VS, track } from './gl.js';
import * as S from './shaders.js';
import { PANO_FS, SKY_FS, sementeDe, alturaDoOlho } from './paisagem.js';
import { makeTextures, ceus } from './textures.js';
import { V, corByte } from './geometry.js';

const AMOSTRAS = [[.1,.3],[-.1,-.3],[.5,-.1],[-.5,.1],[.3,.5],[-.3,-.5],[-.5,.5],[.5,-.5]];
const IDENTIDADE = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const ENV_LOD = 6, FADE = 0.7; // FADE: segundos da passagem da luz média para a detalhada quando um cômodo carrega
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
    this.sombrasGPU = Q.light === 'alta' && new URLSearchParams(globalThis.location?.search).get('sombras') === 'webgpu' && !!globalThis.navigator?.gpu;
    this.p = { main: P(S.MAIN_VS, S.MAIN_FS(Q, casa, false, false, this.sombrasGPU)), depth: P(S.DEPTH_VS(casa.sois.length > 1), S.DEPTH_FS), sky: P(S.SKY_VS, SKY_FS(casa.momentos.length)), pano: P(FULL_VS, PANO_FS(Q, sementeDe(casa.id))), glass: P(S.GLASS_VS, S.GLASS_FS), filter: P(FULL_VS, S.FILTER_FS), sum: P(FULL_VS, S.SUM_FS(casa.layers)), down: P(FULL_VS, S.DOWN_FS), up: P(FULL_VS, S.UP_FS), lum: P(FULL_VS, S.LUM_FS), con: P(S.CON_VS, S.CON_FS), conBlur: P(FULL_VS, S.CON_BLUR), post: P(FULL_VS, S.POST_FS) };
    // A comparação com ?aa=msaa também dispensa os buffers de histórico.
    if (Q.samples >= 4 && new URLSearchParams(globalThis.location?.search).get('aa') !== 'msaa')
      this.p.temporal = P(FULL_VS, S.TAA_FS);
    const curva = new URLSearchParams(globalThis.location?.search).get('tratamento');
    this.tratamento = S.TRATAMENTOS.includes(curva) ? curva : S.TRATAMENTO_PADRAO;
    this.fontesPorZona = [];
    this.camadasCupula = casa.zones.map(z => Int32Array.from({length:casa.grupos}, (_,g) => z.slots.indexOf(g)));
    this.exposure = 4; this.scale = 0; this.envStep = 0; this.envZone = 0; this.envDirty = casa.zones.map(() => 2); this.eyeZone = 0; this.empty = gl.createVertexArray();
  }

  dispose() { this.sun = null; const gl = this.gl; if (this.sync) gl.deleteSync(this.sync); this.queries = []; gl.bindVertexArray(null); gl.freeAll(); }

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
    this.tex = makeTextures(gl, this.Q.tex, this.Q.aniso); this._sun(); this._contato(); this._ceu(); this._pano(); this._env();
  }

  // cores novas nas superfícies de índice i, sem mexer no resto (ver repintar em scene.js)
  repintar(indices, cores) {
    this.anterior = null;
    const gl = this.gl, { vertices, stride, patches } = this.scene, b = new Uint8Array(vertices); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    for (const i of indices) { const { v0, nu, nv } = patches[i], a = v0 * stride, n = (nu + 1) * (nv + 1) * stride, cor = cores[i].tint.map(corByte); for (let o = a + 36; o < a + n; o += stride) b.set(cor, o); gl.bufferSubData(gl.ARRAY_BUFFER, a, b, a, n); }
    this.envDirty.fill(2); // os reflexos também mudam de cor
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
  usarSol(i) { if (i === this.sol) return; this.sol = i; this._sun(); this.envDirty.fill(2); }
  _sun() { // um mapa de sombra por abertura, ajustado ao feixe que entra por ela; desenhados uma vez por sol
    const gl = this.gl, { dir: z, beams } = this.casa.sois[this.sol], x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), T = gl.TEXTURE_2D_ARRAY;
    if (this.limitesSol) { gl.deleteTexture(this.limitesSol); this.limitesSol = null; }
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
    if (this.sombrasGPU && this.momentos) this.preparoSol = prepararSombras(this);
  }

  _contato() { // sombra de contato no chão de cada cômodo, desenhada uma única vez
    const gl = this.gl, { con, conBlur } = this.p, fb = gl.createFramebuffer(), M = 0.1, R = 0.055, tex = (w, h, n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, n, gl.R8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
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
  }

  // outro andar: redesenha os três horários da vista e atualiza os reflexos
  vista(piso) { if (alturaDoOlho(piso) === alturaDoOlho(this.piso)) return; this.piso = piso; this._pano(); this.envDirty.fill(2); }
  _pano() {
    const gl = this.gl, [w, h] = this.Q.pano.map((n) => Math.min(n, gl.getParameter(gl.MAX_TEXTURE_SIZE))), p = this.p.pano, t = this.pano ?? gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); if (!this.pano) gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, this.small, w, h, this.casa.momentos.length); this.pano = t;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(p.id); gl.uniform1f(p.u.uAlt, alturaDoOlho(this.piso)); gl.bindVertexArray(this.empty);
    this._bind(p, 'uCeuDia', 0, gl.TEXTURE_2D, this.ceu[0]); this._bind(p, 'uCeuTarde', 1, gl.TEXTURE_2D, this.ceu[1]); gl.uniform2f(p.u.uTemCeu, +!!this.ceu[0], +!!this.ceu[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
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
    if (k === 0) { const near = [this.eyeZone, ...this.seen ?? [], ...D.keys()], z = near.find((q) => D[q] > 0); if (z === undefined) return; this.envZone = z; }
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
    this.hdr = target(rw, rh, true); const mk = this.Q.mirror; this.mir = mk ? target(Math.ceil(rw * mk), Math.ceil(rh * mk), true) : null; this.bloom = [];
    let bw = Math.ceil(w / this.Q.bloom), bh = Math.ceil(h / this.Q.bloom); while (this.bloom.length < 6 && Math.min(bw, bh) > 6) { this.bloom.push(target(bw, bh, false, this.small)); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
    this.lum = target(1, 1, false);
    this.anterior = this.taa = null;
    // A exportação em 4K desenha uma vez só e não precisa alocar histórico.
    if (this.p.temporal && rw * rh <= this.Q.pixels + rw + rh) {
      const z = gl.createTexture();
      this.old.push(() => gl.deleteTexture(z));
      gl.bindTexture(gl.TEXTURE_2D, z);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, rw, rh);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0);
      this.taa = { z, ler: target(rw, rh, false), gravar: target(rw, rh, false) };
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
    if (this.sombrasGPU) this.preparoSol = prepararSombras(this);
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

  // Só reordena as luminárias quando muda a potência de alguma delas.
  _fontes(z, G) {
    const grupo = this.fontesPorZona[z] ??= {
      luzes: this.casa.lights.filter(l => l.zones.includes(z)).map(l => ({
        pos: l.p, indice: l.g * 3 + 1,
        fator: (l.type === 'bulb' ? 1 : l.r ? Math.PI * l.r * l.r : l.w * l.h) * l.k,
        potencia: NaN
      })),
      dados: new Float32Array(64), total: 0
    };
    let mudou = false;
    for (const luz of grupo.luzes) {
      const valor = G[luz.indice];
      if (valor !== luz.potencia) {
        luz.potencia = valor;
        luz.peso = luz.fator * valor;
        mudou = true;
      }
    }
    if (mudou) {
      const ativas = grupo.luzes.filter(l => l.potencia > 0).sort((a, b) => b.peso - a.peso);
      grupo.total = Math.min(16, ativas.length);
      for (let i = 0; i < grupo.total; i++) {
        grupo.dados.set(ativas[i].pos, i * 4);
        grupo.dados[i * 4 + 3] = ativas[i].peso;
      }
    }
    return grupo;
  }

  _pass(st, vp, eye, w, h, { raw = 0, mirror = null, difusa = false, zones, skyVP = vp, clip = null } = {}) { // clip: recorte já em uso, em pontos [x0, y0, x1, y1]
    const gl = this.gl;
    const hibrida = !!(this.contato60 && !mirror && !raw && !difusa);
    const natural = hibrida && !!this.natural60;
    let p = this.p.main;
    if (natural || difusa) {
      const etapa = natural ? 'natural' : 'difusa';
      p = this.p[etapa] ??= program(gl, S.MAIN_VS, S.MAIN_FS(this.Q, this.casa, natural, difusa, this.sombrasGPU));
    }
    gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (natural || difusa) {
      // A mesma projeção e o mesmo MSAA do destino preservam as bordas.
      // LEQUAL mantém a ordem de desenho quando duas faces coincidem.
      const profundidade = this.p.visibilidade ??= program(gl, S.MAIN_VS, S.DEPTH_FS);
      gl.frontFace(gl.CCW);
      gl.colorMask(false, false, false, false);
      gl.useProgram(profundidade.id);
      gl.uniformMatrix4fv(profundidade.u.uVP, false, vp);
      gl.bindVertexArray(this.vao);
      for (const z of zones) this._drawZone(z, true);
      gl.colorMask(true, true, true, true);
    }
    gl.useProgram(p.id); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform3fv(p.u.uEye, eye); gl.uniform1f(p.u.uExp, this.exposure); gl.uniform1i(p.u.uRaw, raw); gl.uniform2f(p.u.uRes, w, h); gl.uniform3fv(p.u.uE, st.E); gl.uniform1f(p.u.uTime, st.time);
    this._bind(p, 'uAlb', 1, gl.TEXTURE_2D_ARRAY, this.tex.alb); this._bind(p, 'uNrm', 2, gl.TEXTURE_2D_ARRAY, this.tex.nrm); this._bind(p, 'uSun', 4, gl.TEXTURE_2D_ARRAY, this.sunTex); this._bind(p, 'uMir', 5, gl.TEXTURE_2D, mirror || raw || !this.mir ? null : this.mir.t);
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
    if (this.sombrasGPU) {
      gl.uniform1i(p.u.uTemLimites, +!!this.limitesSol);
      this._bind(p,'uLimites',12,gl.TEXTURE_2D_ARRAY,this.limitesSol ?? null);
    }
    this._bind(p,'uProf',10,gl.TEXTURE_2D,hibrida ? this.prof.t : null);
    if (hibrida) {
      gl.uniform1f(p.u.uFocal,this.focal);
      gl.uniform2f(p.u.uCentro, this.centroX, this.centroY);
      gl.uniformMatrix3fv(p.u.uCamera,false,this.baseCamera);
    }
    gl.frontFace(mirror ? gl.CW : gl.CCW); gl.bindVertexArray(this.vao);
    const sol = this.casa.sois[this.sol]; for (const z of zones) {
      const q = this.zones[z], g = q.tv * 3, s = this.sun[sol.raio[z]]; this._probe(p, z); this._bind(p, 'uLM', 0, gl.TEXTURE_2D_ARRAY, this.light[z].lm); this._bind(p, 'uSum', 6, gl.TEXTURE_2D, this.light[z].sum); gl.uniform2fv(p.u.uLMY, this.lmY[z]); this._bind(p, 'uCon', 7, gl.TEXTURE_2D, this.con[z].t); gl.uniform4fv(p.u.uConR, this.con[z].r); if (g < 0) gl.uniform3f(p.u.uTVG, 0, 0, 0); else gl.uniform3fv(p.u.uTVG, st.G.subarray(g, g + 3)); gl.uniform1i(p.u.uMirOn, !raw && !mirror && this.mirror?.porta == null && this.mirror?.zone === z ? 1 : 0);
      if (s) { gl.uniform3fv(p.u.uSunC, st.sunC); if (p.u.SD) gl.uniform3fv(p.u.SD, sol.dir); gl.uniformMatrix4fv(p.u.uSunM, false, s.M); gl.uniform2fv(p.u.uSunS, s.soft); gl.uniform1f(p.u.uSunL, sol.raio[z]); } else gl.uniform3f(p.u.uSunC, 0, 0, 0);
      if (this.natural60 && p.u.uCamadaCupula) {
        gl.uniform1iv(p.u.uCamadaCupula, this.camadasCupula[z]);
        gl.uniform1f(p.u.uCargaCupula, this.light[z].k);
      }
      if (natural) {
        const { total, dados } = this._fontes(z, st.G);
        gl.uniform1i(p.u.uTotalFontes, total);
        if (total) gl.uniform4fv(p.u.uFontes, dados, 0, total * 4);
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
      const k = this.p.sky; gl.useProgram(k.id); gl.uniformMatrix4fv(k.u.uInv, false, mat4.inv(skyVP)); gl.uniform3fv(k.u.uEye, eye); gl.uniform1f(k.u.uExp, this.exposure); gl.uniform1i(k.u.uRaw, raw); gl.uniform1fv(k.u.uMode, st.mode); gl.uniform1f(k.u.uSkyK, st.skyK); gl.uniform2f(k.u.uDir, side.eixo ? 0 : side.s, side.eixo ? side.s : 0); this._bind(k, 'uPano', 0, gl.TEXTURE_2D_ARRAY, this.pano); gl.drawArrays(gl.TRIANGLES, 0, 3); if (part) { if (clip) gl.scissor(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]); else gl.disable(gl.SCISSOR_TEST); }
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
  _resolve(t) {
    const gl = this.gl, profundidade = t === this.hdr && this.taa;
    if (!profundidade) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb);
    gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    const mascara = gl.COLOR_BUFFER_BIT | (profundidade ? gl.DEPTH_BUFFER_BIT : 0);
    gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, mascara, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }

  _amostra(st, cam, vp) {
    const a = this.anterior;
    const chave = [st.key, this.eyeZone, this.piso, this.sol, cam.fov, cam.sx, cam.sy].join('/');
    const corte = !a || a.chave !== chave || V.len(V.sub(cam.p, a.p)) > .35 ||
      V.dot(cam.z, a.z) < .97 || Math.abs(this.exposure / a.exp - 1) > .04;
    const parado = !corte && vp.every((x, i) => x === a.vp[i]);
    const fase = corte ? 0 : (a.fase + 1) % 8;
    // Pares opostos com média zero. O primeiro quadro de cada corte fica centrado.
    const [x, y] = corte ? [0, 0] : AMOSTRAS[fase];
    const escala = parado ? .6 : .42;
    const deslocada = vp.slice();
    for (let i = 0; i < 16; i += 4) {
      deslocada[i] += escala * x * vp[i+3] / this.hdr.w;
      deslocada[i+1] += escala * y * vp[i+3] / this.hdr.h;
    }
    const pausa = parado ? Math.min(a.pausa + 1, 15) : 0;
    this.anterior = { vp, chave, fase, pausa, p: cam.p.slice(), z: cam.z.slice(), exp: this.exposure };
    this.taa.volta = corte || parado ? IDENTIDADE : mat4.mul(a.vp, mat4.inv(vp));
    // Esquece rapidamente a imagem em movimento antes de estabilizar a média.
    this.taa.parado = parado;
    this.taa.peso = corte ? 0 : parado ? pausa / (pausa + 1) : .52;
    return deslocada;
  }

  _acumular() {
    const gl = this.gl, t = this.taa, p = this.p.temporal;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.gravar.fb);
    gl.useProgram(p.id);
    this._bind(p, 'uCena', 0, gl.TEXTURE_2D, this.hdr.t);
    this._bind(p, 'uZ', 1, gl.TEXTURE_2D, t.z);
    this._bind(p, 'uAnterior', 2, gl.TEXTURE_2D, t.ler.t);
    gl.uniformMatrix4fv(p.u.uVolta, false, t.volta);
    gl.uniform1f(p.u.uPeso, t.peso);
    gl.uniform1i(p.u.uParado, +t.parado);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [t.ler, t.gravar] = [t.gravar, t.ler];
    return t.ler;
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
    const proj = mat4.persp(cam.fov, this.W / this.H, 0.04, 60, cam.sx, cam.sy), view = mat4.view(cam.x, cam.y, cam.z, cam.p), vp = mat4.mul(proj, view), zones = this.seen = this.visible(this.eyeZone, vp), through = this.through; this.need = zones; this.share = new Map([...through].map(([z, r]) => [z, (r[2] - r[0]) * (r[3] - r[1])])); this.sumLights(st, zones); // share: parte da tela de cada cômodo
    // só um espelho por quadro: o maior na tela
    this.mirror = null; let mr = null, best = 0.0008;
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
      const M = this.mir, skyVP = mat4.mul(proj, v2), mz = this.visible(this.mirror.zone, skyVP, mr), x0 = Math.max(0, Math.floor(mr[0] * M.w) - 2), y0 = Math.max(0, Math.floor(mr[1] * M.h) - 2); this.need = [...new Set([...zones, ...mz])]; this.sumLights(st, mz);
      gl.bindFramebuffer(gl.FRAMEBUFFER, M.ms); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.ceil(mr[2] * M.w) + 2 - x0, Math.ceil(mr[3] * M.h) + 2 - y0);
      this._pass(st, mat4.mul(P2, v2), V.sub(cam.p, V.mul(N, 2 * (V.dot(cam.p, N) - D))), M.w, M.h, { mirror: this.mirror, zones: mz, skyVP, clip: [x0, y0, Math.ceil(mr[2] * M.w) + 2, Math.ceil(mr[3] * M.h) + 2] }); gl.disable(gl.SCISSOR_TEST); this._resolve(M);
    }
    // A paisagem já é filtrada na textura panorâmica. Mantém a projeção dela estável.
    const amostra = this.taa ? this._amostra(st, cam, vp) : vp;
    if (this.contato60) this._profundidade(st,amostra,cam,zones);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.ms); this._pass(st, amostra, cam.p, this.hdr.w, this.hdr.h, { zones, skyVP: vp }); this._resolve(this.hdr);
    // bloom
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); const { down, up, lum, post } = this.p; const imagem = this.taa ? this._acumular() : this.hdr;
    let src = imagem;
    gl.useProgram(down.id); for (const [i, b] of this.bloom.entries()) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); gl.viewport(0, 0, b.w, b.h); this._bind(down, 'uT', 0, gl.TEXTURE_2D, src.t); gl.uniform2f(down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1i(down.u.uFirst, i === 0 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b; }
    this._lum(lum); gl.useProgram(up.id); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 0.6);
    for (let i = this.bloom.length - 1; i > 0; i--) { const s = this.bloom[i], d = this.bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); this._bind(up, 'uT', 0, gl.TEXTURE_2D, s.t); gl.uniform2f(up.u.uPx, 0.5 / s.w, 0.5 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.useProgram(post.id); gl.uniform1i(post.u.uCAS, this.taa?.peso ? 1 : 0); this._bind(post, 'uT', 0, gl.TEXTURE_2D, imagem.t); this._bind(post, 'uBl', 1, gl.TEXTURE_2D, this.bloom[0].t); this._bind(post, 'uLoc', 2, gl.TEXTURE_2D, this.bloom[Math.min(this.Q.bloom > 2 ? 1 : 2, this.bloom.length - 1)].t); gl.uniform1i(post.u.uTratamento, S.TRATAMENTOS.indexOf(S.TRATAMENTOS.includes(this.tratamento) ? this.tratamento : S.TRATAMENTO_PADRAO)); gl.uniform1f(post.u.uSeed, (st.time * 60 % 61) | 0); gl.uniform1f(post.u.uAsp, this.W / this.H); gl.uniform3fv(post.u.uWB, this.wb ?? this.alvoBranco() ?? [1, 1, 1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (q) { gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.queries.push(q); }
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) { const r = this.queries.shift(), ns = gl.getQueryParameter(r, gl.QUERY_RESULT); if (!gl.getParameter(this.timer.GPU_DISJOINT_EXT) && ns > 0) this.gpuMs += (ns / 1e6 - this.gpuMs) * 0.1; gl.deleteQuery(r); }
  }

  _lum(p) { // luminância média lida sem travar a GPU: um buffer novo por leitura, a cada poucos quadros
    const gl = this.gl;
    if (this.pbo) {
      if (gl.clientWaitSync(this.sync, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      const f = new Float32Array(4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteSync(this.sync); gl.deleteBuffer(this.pbo); this.pbo = null; if (isFinite(f[0]) && f[0] > 0) this.avgLum = f[0] / this.lumExp;
    }
    if (!this.natural60 && (this.lumTick = (this.lumTick ?? 0) + 1) % 4) return;
    gl.useProgram(p.id); gl.bindFramebuffer(gl.FRAMEBUFFER, this.lum.fb); gl.viewport(0, 0, 1, 1); this._bind(p, 'uT', 0, gl.TEXTURE_2D, this.bloom[2 % this.bloom.length].t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.STREAM_READ);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.lumExp = this.exposure; this.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
}
