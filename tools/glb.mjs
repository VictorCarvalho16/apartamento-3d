// Escrita de glTF binário 2.0. Todos os dados ficam no único buffer do GLB.
const alinhar = n => Math.ceil(n / 4) * 4;
export class GLB {
  doc = {
    asset: { version: '2.0', generator: 'Apartamento 3D' },
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [],
    textures: [], images: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
  };
  blocos = [];

  no(nome, pai, campos = {}) {
    const i = this.doc.nodes.push({ name: nome, ...campos }) - 1;
    if (pai == null) this.doc.scenes[0].nodes.push(i);
    else (this.doc.nodes[pai].children ??= []).push(i);
    return i;
  }

  trecho(dados, target) {
    const buffer = this.doc.buffers[0], byteLength = dados.byteLength;
    const byteOffset = buffer.byteLength;
    this.blocos.push(Buffer.from(dados.buffer, dados.byteOffset, byteLength), Buffer.alloc(alinhar(byteLength) - byteLength));
    buffer.byteLength += alinhar(byteLength);
    return this.doc.bufferViews.push({ buffer: 0, byteOffset, byteLength, target }) - 1;
  }

  imagem(name, png) {
    const source = this.doc.images.push({ name, mimeType: 'image/png', bufferView: this.trecho(png) }) - 1;
    return this.doc.textures.push({ source }) - 1;
  }

  acesso(dados, dim, limites = {}) {
    const indice = dim === 1;
    const bufferView = this.trecho(dados, indice ? 34963 : 34962);
    const type = indice ? 'SCALAR' : 'VEC' + dim;
    return this.doc.accessors.push({
      bufferView, type, count: dados.length / dim, componentType: indice ? 5125 : 5126, ...limites,
    }) - 1;
  }

  primitiva(pos, normais, indices, material, uv, cores) {
    const min = [Infinity, Infinity, Infinity], max = min.map(x => -x);
    for (let i = 0; i < pos.length; i++) {
      const k = i % 3;
      min[k] = Math.min(min[k], pos[i]);
      max[k] = Math.max(max[k], pos[i]);
    }
    const attributes = { POSITION: this.acesso(pos, 3, { min, max }), NORMAL: this.acesso(normais, 3) };
    if (uv) attributes.TEXCOORD_0 = this.acesso(uv, 2);
    if (cores) attributes.COLOR_0 = this.acesso(cores, 3);
    return { attributes, indices: this.acesso(indices, 1), material };
  }

  arquivo() {
    const json = Buffer.from(JSON.stringify(this.doc)), n = alinhar(json.length), bin = this.doc.buffers[0].byteLength;
    const cabecalho = Buffer.alloc(20), bloco = Buffer.alloc(8);
    cabecalho.write('glTF');
    cabecalho.writeUInt32LE(2, 4);
    cabecalho.writeUInt32LE(28 + n + bin, 8);
    cabecalho.writeUInt32LE(n, 12);
    cabecalho.write('JSON', 16);
    bloco.writeUInt32LE(bin);
    bloco.write('BIN\0', 4);
    return Buffer.concat([cabecalho, json, Buffer.alloc(n - json.length, 32), bloco, ...this.blocos]);
  }
}
