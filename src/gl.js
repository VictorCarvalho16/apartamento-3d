export const FULL_VS = `#version 300 es
out vec2 vUV; void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vUV*2.-1.,0,1);}`;
export function program(gl, vs, fs) {
  const id = gl.createProgram();
  const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s); return s; });
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error('Shader: ' + (sh.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n') || gl.getProgramInfoLog(id)));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(id, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(id, name); }
  return { id, u };
}
// matrizes 4x4 em ordem de coluna
export const mat4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fy, asp, n, f, sx = 0, sy = 0) { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 2 * sx, 2 * sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
  // x,y,z: eixos da câmera (direita, cima, trás)
  view(x, y, z, p) { const d = (a) => -(a[0] * p[0] + a[1] * p[1] + a[2] * p[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); },
  inv(m) {
    const a = Array.from({ length: 4 }, (_, r) => [m[r], m[4 + r], m[8 + r], m[12 + r], +(r === 0), +(r === 1), +(r === 2), +(r === 3)]);
    for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r; [a[c], a[p]] = [a[p], a[c]]; const d = a[c][c]; for (let k = 0; k < 8; k++) a[c][k] /= d; for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; } }
    const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c]; return o;
  },
};

// Anota tudo o que é criado na placa de vídeo, para soltar de uma vez ao trocar a qualidade.
export function track(gl) {
  if (gl.freeAll) return; const live = new Map();
  for (const k of ['Texture', 'Framebuffer', 'Buffer', 'Renderbuffer', 'VertexArray', 'Program', 'Shader', 'Query', 'Sampler']) {
    const make = gl[`create${k}`].bind(gl), del = gl[`delete${k}`].bind(gl); gl[`create${k}`] = (...a) => { const o = make(...a); if (o) live.set(o, del); return o; }; gl[`delete${k}`] = (o) => { live.delete(o); del(o); };
  }
  gl.freeAll = () => { for (const [o, del] of live) del(o); live.clear(); };
}
