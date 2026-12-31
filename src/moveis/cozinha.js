// Cozinha: geladeira, bancada em módulos com armários, lava e seca e objetos de bancada.
import { T, V, lerp } from '../geometry.js';
import { arejador, baseTorneira, basesPuxador, fitaBorda, parafuso } from '../ferragens.js';
import { M } from '../materials.js';
import { C } from '../parts.js';
import { peca, medida, numero, cor, liga, opcao, material, lista, interno } from './campos.js';

const INOX = [0.6, 0.6, 0.6], VIDRO = [0.012, 0.012, 0.014], VISOR = [0.01, 0.01, 0.012], PLACA = { r: 0.002, k: 1 };
const cm = (v, f = Math.round) => f(v * 100 + (f === Math.floor ? 1e-6 : f === Math.ceil ? -1e-6 : 0)) / 100; // arredonda ao centímetro
const deFrente = [T.rotZ(-Math.PI / 2)]; // torneado com o eixo apontado para a frente (+X)
const arco = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// ---------- geladeira
const geladeira = peca('Geladeira', 'Cozinha', {
  frente: 'leste',
  campos: {
    largura: medida('Largura', 0.69, 0.55, 0.95), altura: medida('Altura', 1.83, 1.4, 2.05), profundidade: medida('Profundidade', 0.66, 0.55, 0.85),
    acabamento: material('Acabamento', 'inox', ['inox', 'paint', 'gloss']), cor: cor('Cor das portas', [0.52, 0.525, 0.53]), corpo: cor('Cor das laterais', [0.3, 0.3, 0.31]), puxador: cor('Puxadores', INOX), visor: liga('Visor na porta', true),
    nicho: liga('Painel lateral e armário de cima', true), alturaNicho: medida('Altura do nicho', 2.3, 2.1, 2.6), madeira: cor('Madeira do nicho', 'lightOak'),
  },
  ocupa: (p) => [p.nicho ? [0, -p.largura / 2 - 0.03, p.profundidade, p.largura / 2 + 0.035] : [0, -p.largura / 2, p.profundidade, p.largura / 2]],
  monta(b, p) {
    const z1 = p.largura / 2, z0 = -z1, x = p.profundidade, h = p.altura, meio = cm(h * 0.34), porta = { r: 0.009, k: 3 }, barra = { r: 0.006, k: 3 }; // meio: topo da gaveta do freezer
    b.box([0.03, 0.04, z0], [x - 0.05, h, z1], M.paint, p.corpo, { r: 0.004, k: 1 }); b.box([0.06, 0, z0 + 0.02], [x - 0.09, 0.04, z1 - 0.02], M.matte, C.black, { skip: '+y-y' });
    b.box([x - 0.048, 0.06, z0], [x, meio, z1], p.acabamento, p.cor, porta); b.box([x - 0.048, meio + 0.008, z0], [x, h, z1], p.acabamento, p.cor, porta);
    const zp = z1 - 0.06, ya = meio + 0.28, yb = h - 0.38, yg = meio - 0.07; // puxadores: um em pé na porta, um deitado na gaveta
    b.box([x + 0.022, ya, zp - 0.007], [x + 0.036, yb, zp + 0.007], M.inox, p.puxador, barra); for (const y of [ya + 0.03, yb - 0.03]) b.box([x - 0.001, y - 0.007, zp - 0.005], [x + 0.024, y + 0.007, zp + 0.005], M.inox, p.puxador);
    b.box([x + 0.022, yg, z0 + 0.12], [x + 0.036, yg + 0.014, z1 - 0.12], M.inox, p.puxador, barra); for (const z of [z0 + 0.15, z1 - 0.15]) b.box([x - 0.001, yg + 0.002, z - 0.005], [x + 0.024, yg + 0.012, z + 0.005], M.inox, p.puxador);
    if (p.visor) b.box([x - 0.0005, h - 0.53, -0.035], [x + 0.0015, h - 0.41, 0.045], M.black, VISOR, { skip: '-x' });
    if (!p.nicho) return;
    const xd = x - 0.04, xf = xd - 0.02, topo = p.alturaNicho, base = h + 0.05, a = z0 - 0.03, c = z1 + 0.014, corte = a + cm((c - a) / 2, Math.floor);
    b.box([0, 0, z1 + 0.015], [xd, topo, z1 + 0.035], M.wood, p.madeira, { ...PLACA, grain: 1 });
    if (topo - base < 0.15) return; // geladeira alta demais: fica só o painel
    b.box([0, base, a], [xf, topo, c], M.wood, p.madeira, { ...PLACA, skip: '-x' });
    for (const [q, r] of [[a + 0.002, corte], [corte + 0.004, c - 0.001]]) b.box([xf, base + 0.004, q], [xd, topo - 0.002, r], M.wood, p.madeira, { ...PLACA, grain: 1 });
  },
});

// ---------- bancada em módulos
const SOBRA = 0.015, RODAPE = 0.1; // sobra: quanto o tampo passa do primeiro módulo, a espessura de um painel lateral
const LARGURAS = { gavetas: [0.3, 1.2], portas: [0.3, 2.4], forno: [0.55, 0.9], pia: [0.5, 2.4], vao: [0.4, 1.6] };
// Faz as contas da bancada: onde começa (a) e termina (c) cada módulo, com z = 0 no meio do tampo
function plano(p) {
  const mods = p.modulos.map((m) => {
    const lim = LARGURAS[m.tipo]; if (!lim) throw new Error(`Bancada: módulo "${m.tipo}" não existe (use ${Object.keys(LARGURAS).join(', ')})`);
    const largura = Math.min(lim[1], Math.max(lim[0], m.largura ?? 0.6)), fogao = m.tipo !== 'pia' && m.tipo !== 'vao' && largura >= 0.55 && (m.cooktop ?? m.tipo === 'forno');
    return { ...m, largura, fogao, coifa: fogao && p.coifa && (m.coifa ?? true) };
  });
  const L = mods.reduce((s, m) => s + m.largura, 0) + SOBRA + (p.painelFim && mods.at(-1)?.tipo !== 'vao' ? SOBRA : 0), z0 = -L / 2, z1 = L / 2;
  let z = z0 + SOBRA; for (const m of mods) { m.a = z; m.c = z += m.largura; }
  const pias = mods.filter((m) => m.tipo === 'pia').map((m) => { const w = Math.min(m.cuba ?? 0.62, m.largura - 0.1), a = m.a + (m.recuo ?? Math.min(0.12, (m.largura - w) / 2)); return { x0: 0.13, x1: Math.min(p.profundidade - 0.155, 0.6), z0: a, z1: a + w, y: p.altura - 0.18 }; });
  return { mods, L, z0, z1, pias, fogoes: mods.filter((m) => m.fogao), coifas: mods.filter((m) => m.coifa) };
}
// Trechos fechados entre os vãos; em cada um, blocos de carcaça alta ou rebaixada (a da pia, para caber a cuba)
function trechos(p, { mods, z0, z1 }) {
  const list = []; let t = null;
  mods.forEach((m, i) => {
    if (m.tipo === 'vao') { t = null; return; }
    if (!t) list.push(t = { a: m.a, antes: i ? m.a - SOBRA : p.painelInicio ? z0 : null, blocos: [] });
    const pia = m.tipo === 'pia', u = t.blocos.at(-1); if (u?.pia === pia) u.c = m.c; else t.blocos.push({ pia, a: m.a, c: m.c });
    t.c = m.c; t.depois = i < mods.length - 1 || p.painelFim ? m.c : null; // onde começa o painel que fecha o lado, ou null se encosta na parede
  });
  for (const q of list) { if (q.antes !== null) q.a = q.blocos[0].a += 0.005; if (q.depois !== null) q.c = q.blocos.at(-1).c -= 0.005; }
  return { list, soltos: [p.painelInicio && mods[0]?.tipo === 'vao' ? z0 : null, p.painelFim && mods.at(-1)?.tipo === 'vao' ? z1 - SOBRA : null].filter((v) => v !== null) };
}
function puxador(b, x, y, z0, z1, tint) {
  b.box([x + 0.018, y - 0.005, z0], [x + 0.028, y + 0.005, z1], M.escovado, tint, { r: 0.004, k: 2 });
  const apoios = [z0 + .015, z1 - .015];
  b.detalhe(d => basesPuxador(d, x, y, apoios, tint), b.patches.at(-5));
  for (const z of apoios) b.box([x - 0.001, y - 0.004, z - 0.004], [x + 0.02, y + 0.004, z + 0.004], M.metal, tint);
}
function forno(b, a, c, xf, xd, y1) {
  const m = (a + c) / 2, q = a + 0.0015, r = c - 0.0015, yb = y1 - 0.173;
  b.box([xf, RODAPE + 0.0015, q], [xd - 0.002, 0.16, r], M.inox, INOX, PLACA); b.box([xf, 0.163, q], [xd + 0.004, y1 - 0.123, r], M.black, VIDRO, { r: 0.003, k: 1 }); b.box([xf, y1 - 0.12, q], [xd, y1 - 0.0015, r], M.inox, INOX, PLACA);
  b.box([xd + 0.032, yb, a + 0.07], [xd + 0.046, yb + 0.014, c - 0.07], M.inox, INOX, { r: 0.006, k: 3 }); for (const z of [a + 0.1, c - 0.1]) b.box([xd, yb + 0.002, z - 0.006], [xd + 0.034, yb + 0.012, z + 0.006], M.inox, INOX);
  for (const z of [a + 0.08, a + 0.16, c - 0.16, c - 0.08]) b.with([T.move(xd, y1 - 0.061, z), ...deFrente], () => b.lathe([[0.017, 0], [0.016, 0.018], [0.013, 0.022], [0.0005, 0.022]], 18, M.plastic, C.black)); b.box([xd, y1 - 0.081, m - 0.07], [xd + 0.0012, y1 - 0.041, m + 0.07], M.black, VISOR, { skip: '-x' });
}
function cuba(b, s, ty, metais) {
  const xc = (s.x0 + s.x1) / 2, zc = (s.z0 + s.z1) / 2;
  const hx = (s.x1 - s.x0) / 2, hz = (s.z1 - s.z0) / 2;
  const escala = Math.min(1, hx / .11, hz / .11);
  // Perfil em metros, do fundo até a aba apoiada na pedra. O ângulo gira
  // a normal para dentro da cuba e volta para fora na dobra final.
  const perfil = [];
  const anel = (folga, y, raio, angulo) => perfil.push([folga * escala, y, raio * escala, angulo]);
  const curva = (passos, fn) => {
    for (let i = 0; i <= passos; i++) {
      const a = Math.PI / 2 * i / passos;
      fn(Math.sin(a), Math.cos(a), a);
    }
  };
  curva(8, (sen, cos, a) => anel(.034 - .025 * sen, s.y + .005 + .025 * escala * (1 - cos), .017 + .025 * sen, a));
  curva(5, (sen, cos, a) => anel(.003 - .006 * (1 - cos), ty + .002 - .006 * escala * (1 - sen), .042 + .006 * (1 - cos), Math.PI / 2 - a));
  // A aba tem cantos mais fechados para cobrir o recorte retangular do tampo.
  curva(4, (sen, cos, a) => anel(-.014 - .002 * sen, ty + .002 * cos, .034 + .002 * sen, -a));

  // Quatro arcos ligados por segmentos retos. Cada coluna acompanha o mesmo
  // ponto do contorno para manter as normais contínuas nas duas curvaturas.
  const passos = 10, nu = 4 * (passos + 1), nv = perfil.length, total = (nu + 1) * (nv + 1);
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), UV = new Float32Array(total * 2);
  const ralo = .039 * escala;
  for (let i = 0; i <= nu; i++) {
    const canto = Math.floor(i / (passos + 1)), a = (canto + i % (passos + 1) / passos) * Math.PI / 2;
    const nx = Math.cos(a), nz = Math.sin(a), sx = Math.sign(Math.cos((canto + .5) * Math.PI / 2));
    const sz = Math.sign(Math.sin((canto + .5) * Math.PI / 2));
    // Alinha o arco do ralo ao canto correspondente para não cruzar o fundo.
    const t = Math.atan2(sz * (hz - .051 * escala) + nz * .017 * escala, sx * (hx - .051 * escala) + nx * .017 * escala);
    let v = 0;
    for (let j = 0; j <= nv; j++) {
      const k = j * (nu + 1) + i;
      const [d, y, r, ang] = perfil[j - 1] ?? [0, s.y, 0, 0];
      const x = j ? sx * (hx - d - r) + nx * r : ralo * Math.cos(t);
      const z = j ? sz * (hz - d - r) + nz * r : ralo * Math.sin(t);
      P.set([xc + x, y, zc + z], 3 * k);
      N.set([-nx * Math.sin(ang), Math.cos(ang), -nz * Math.sin(ang)], 3 * k);
      const u = i ? UV[2 * (k - 1)] + Math.hypot(xc + x - P[3 * (k - 1)], zc + z - P[3 * (k - 1) + 2]) : 0;
      if (j) v += Math.hypot(xc + x - P[3 * (k - nu - 1)], y - P[3 * (k - nu - 1) + 1], zc + z - P[3 * (k - nu - 1) + 2]);
      UV.set([u, v], 2 * k);
    }
  }
  b.emit(nu, nv, P, N, UV, M.inoxSemipolido, INOX, 90);
  b.with(T.move(xc, s.y, zc), () => {
    const disco = (perfil, mat, cor) => b.lathe(perfil.map(([r, y]) => [r * escala, y]), nu, mat, cor);
    disco([[.045, 0], [.043, .002], [.034, .002], [.031, -.003], [.0001, -.003]], M.metal, INOX);
    disco([[.032, -.001], [.0001, -.001]], M.matte, C.black);
    disco([[.026, -.0008], [.026, .0005], [.023, .001], [.0001, .001]], M.inoxSemipolido, INOX);
    // Cesto com nervuras radiais assentadas no disco da válvula.
    b.detalhe(d => {
      for (let i = 0; i < 16; i++) d.with(T.rotY(i * Math.PI / 8), () =>
        d.box([.008 * escala, 0, -.0013 * escala], [.027 * escala, .002, .0013 * escala], M.escovado, INOX, { r: .0006, k: 1 }));
      parafuso(d, [0, .001, 0], .005 * escala);
    });
  });
  b.with(T.move(0.08, ty, zc), () => {
    b.lathe([[0.026, 0], [0.024, 0.02], [0.014, 0.024], [0.013, 0.2]], 20, M.metal, metais);
    b.detalhe(d => {
      baseTorneira(d, M.escovado, metais);
      d.lathe([[.014, .056], [.016, .059], [.016, .109], [.014, .112]], 24, M.escovado, metais);
      d.lathe([[.0133, .18], [.015, .181], [.015, .194], [.013, .196]], 24, M.escovado, metais);
      d.lathe([[.0151, .19], [.0151, .192]], 24, M.borracha, C.black);
      d.with([T.move(0, .092, .012), T.rotX(Math.PI / 2)], () => {
        d.lathe([[.013, -.004], [.013, .01], [.011, .013], [.006, .014]], 20, M.escovado, metais);
        d.lathe([[.0131, .007], [.0131, .008]], 20, M.borracha, C.black);
      });
    });
    b.tube([...arco(16, (t) => { const a = Math.PI * (1 - t * 1.06); return [0.095 + 0.095 * Math.cos(a), 0.2 + 0.13 * Math.sin(a), 0]; }), [0.19, 0.15, 0]], 0.012, 12, M.metal, metais, { caps: true });
    b.detalhe(d => arejador(d, [.19, .147, 0], M.escovado, metais));
    b.tube([[0, 0.09, 0], [0.005, 0.1, 0.05], [0.01, 0.125, 0.075]], 0.0065, 8, M.metal, metais, { caps: true });
  });
}
const temLed = (p) => p.led && p.cima;
const bancada = peca('Bancada da cozinha', 'Cozinha', {
  frente: 'leste',
  confere: ({ modulos }) => (modulos ?? []).filter((m) => !Object.hasOwn(LARGURAS, m?.tipo ?? '') || !Number.isFinite(m.largura)).map((m) => `módulo ${JSON.stringify(m)}: precisa de "tipo" (${Object.keys(LARGURAS).join(', ')}) e "largura"`),
  campos: {
    modulos: lista('Módulos', [{ tipo: 'gavetas', largura: 0.6, gavetas: 3 }, { tipo: 'forno', largura: 0.6 }, { tipo: 'gavetas', largura: 0.6, gavetas: 2 }, { tipo: 'pia', largura: 1.305, portas: 3 }, { tipo: 'vao', largura: 0.655 }],
      'Na ordem, a partir da direita de quem olha de frente. tipo: gavetas (gavetas: 1 a 5), portas (portas), forno, pia (portas, cuba: largura, recuo) ou vao (aberto: true se não houver máquina embaixo). largura em metros. cooktop: true põe o fogão sobre gavetas ou portas; coifa: false tira a coifa dele'),
    altura: medida('Altura do tampo', 0.9, 0.8, 1), profundidade: medida('Profundidade do tampo', 0.645, 0.55, 0.8),
    armario: cor('Armários de baixo', [0.2, 0.245, 0.205]), puxador: cor('Puxadores', 'brass'), pedra: material('Material do tampo', 'stone', ['stone', 'concrete', 'wood', 'gloss']), tampo: cor('Tampo', [0.74, 0.725, 0.7]), metais: cor('Torneira', 'steel'),
    revestimento: liga('Revestimento na parede', true), ceramica: material('Material do revestimento', 'subway', ['subway', 'tileWall', 'stone', 'gloss']), corCeramica: cor('Cor do revestimento', [0.7, 0.69, 0.65]),
    cima: liga('Armários de cima', true), baseCima: medida('Altura da base dos armários de cima', 1.5, 1.4, 1.7), topoCima: medida('Altura do topo dos armários de cima', 2.3, 2, 2.6), profundidadeCima: medida('Profundidade dos armários de cima', 0.37, 0.3, 0.42),
    portaCima: medida('Largura das portas de cima', 0.5, 0.35, 0.7), acabamentoCima: material('Acabamento de cima', 'wood', ['wood', 'paint', 'gloss']), madeira: cor('Cor dos armários de cima', 'lightOak'),
    coifa: liga('Coifa', true), led: liga('Fita de LED', true), painelInicio: liga('Painel na ponta do primeiro módulo (ponta à mostra)', false), painelFim: liga('Painel na ponta do último módulo (ponta à mostra)', false),
    fresta: interno('Distância até a parede do lado do último módulo', 0.01), veio: interno('Início do desenho da pedra', [5.2525, -4.9]),
  },
  topo: (p) => p.altura,
  ocupa: (p) => { const { z0, z1 } = plano(p); return [[0, z0, p.profundidade + 0.015, z1 + (p.painelFim ? 0 : p.fresta)]]; },
  luz: { nome: 'Cozinha', alvo: 'luz da cozinha', cor: [1, 0.88, 0.72], forca: 34.1, brilho: { cor: [1, 0.9, 0.76], forca: 7 } },
  luzes: (p) => { if (!temLed(p)) return []; const { z0, z1 } = plano(p), a = z0 + SOBRA + 0.04, c = z1 - 0.04; return [{ type: 'strip', p: [p.profundidadeCima - 0.13, p.baseCima - 0.01, (a + c) / 2], d: [0, -1, 0], w: 0.012, h: c - a, n: Math.max(6, Math.round(24 * (c - a) / 3.68)) }]; },
  alvos: (p) => {
    if (!temLed(p)) return []; const { fogoes, pias } = plano(p), at = (z, r) => ({ p: [0.3, p.baseCima, z], r });
    const list = [...fogoes.map((m) => at((m.a + m.c) / 2, 0.28)), ...pias.map((s) => at((s.z0 + s.z1) / 2, 0.3))]; return list.length ? list : [at(0, 0.3)];
  },
  monta(b, p) {
    const pl = plano(p), { mods, z0, z1, pias, fogoes, coifas } = pl, tx = p.profundidade, xd = tx - 0.025, xf = xd - 0.02, ty = p.altura, y0 = RODAPE, y1 = ty - 0.042, yp = y1 - 0.198, escuro = V.mul(p.armario, 0.5);
    // rodapé, carcaças e painéis ao lado dos vãos
    const { list, soltos } = trechos(p, pl), painel = (z) => b.box([0, 0, z], [xd, y1, z + SOBRA], M.paint, p.armario, PLACA);
    for (const t of list) {
      b.box([0.05, 0, t.a], [xf - 0.05, y0, t.c], M.matte, C.black, { skip: '-y+y-z-x' }); if (t.antes !== null) painel(t.antes);
      t.blocos.forEach((q, i) => {
        if (!q.pia) { b.box([0, y0, q.a], [xf - 0.002, y1, q.c], M.matte, escuro, { skip: '-x+y' }); return; }
        b.box([0, y0, q.a], [xf - 0.002, yp, q.c], M.matte, escuro, { skip: '-x' }); b.box([xf - 0.03, yp, q.a], [xf - 0.002, y1, q.c], M.matte, escuro, { skip: '+y' });
        // pia na ponta, sem painel nem armário vizinho: fecha o lado da cuba
        if (!i && t.antes === null) b.box([0, yp, q.a], [xf - 0.03, y1, q.a + 0.018], M.matte, escuro, { skip: '-x+y-y+x' }); if (i === t.blocos.length - 1 && t.depois === null) b.box([0, yp, q.c - 0.018], [xf - 0.03, y1, q.c], M.matte, escuro, { skip: '-x+y-y+x' });
      });
      if (t.depois !== null) painel(t.depois);
    }
    soltos.forEach(painel);
    // frentes e puxadores
    const front = (a, c, ya, yb) => {
      const y0 = ya + .0015, y1 = yb - .0015, z0 = a + .0015, z1 = c - .0015;
      b.box([xf, y0, z0], [xd, y1, z1], M.paint, p.armario, { ...PLACA, dens: 70 });
      b.detalhe(d => fitaBorda(d, xd, y0, y1, z0, z1, M.paint, p.armario), b.patches.at(-5));
    };
    for (const m of mods) if (m.tipo === 'gavetas') {
      const n = Math.min(5, Math.max(1, Math.round(m.gavetas ?? 3))), h = cm((y1 - y0 + (n > 2 ? 0.08 : 0)) / n), zc = (m.a + m.c) / 2, e = 0.15 * m.largura; // com três ou mais, a de cima é a mais baixa (talheres)
      for (let i = 0; i < n; i++) { const yb = i === n - 1 ? y1 : y0 + h * (i + 1); front(m.a, m.c, y0 + h * i, yb); puxador(b, xd, yb - 0.035, zc - e, zc + e, p.puxador); }
    }
    const portas = mods.filter((m) => m.tipo === 'pia' || m.tipo === 'portas').flatMap((m) => {
      const n = Math.min(Math.floor(m.largura / 0.25), Math.max(1, Math.round(m.portas ?? m.largura / 0.45))), w = cm(m.largura / n, Math.ceil); // centímetros inteiros; a última fica com a sobra
      return Array.from({ length: n }, (_, i) => ({ a: m.a + w * i, c: i === n - 1 ? m.c : m.a + w * (i + 1), fim: i % 2 === 0 && i < n - 1 })); // fim: abre pelo lado de c, formando par com a seguinte
    });
    for (const q of portas) front(q.a, q.c, y0, y1);
    for (const q of portas) { const r = cm((q.c - q.a) / 4, Math.floor), e = Math.min(0.07, r - 0.02), z = q.fim ? q.c - r : q.a + r; puxador(b, xd, y1 - 0.035, z - e, z + e, p.puxador); }
    for (const m of mods) if (m.tipo === 'forno') forno(b, m.a, m.c, xf, xd, y1);
    // tampo recortado em volta das cubas
    const top = (xa, xb, za, zb) => b.quad([xa, ty, za], [0, 0, zb - za], [xb - xa, 0, 0], p.pedra, p.tampo, { uv0: [za + p.veio[0], xa + p.veio[1]], dens: 90 });
    for (let i = 0; i <= pias.length; i++) top(0, tx, i ? pias[i - 1].z1 : z0, pias[i]?.z0 ?? z1);
    for (const s of pias) { top(0, s.x0, s.z0, s.z1); top(s.x1, tx, s.z0, s.z1); }
    // Testeira polida com dois chanfros de 2 mm. As duas bordas
    // encontram os planos do tampo e a UV segue a altura da pedra.
    const perfil = [[0, y1], [.002, y1 + .002], [.002, y1 + .0022],
      [.002, ty - .0022], [.002, ty - .002], [0, ty]];
    const ponto = (u, v) => [tx, lerp(y1, ty, v), lerp(z1, z0, u)];
    const faixa = v => {
      const t = (perfil.length - 1) * v, i = Math.min(perfil.length - 2, Math.floor(t));
      return perfil[i].map((a, j) => lerp(a, perfil[i + 1][j], t - i));
    };
    b.surface((u, v) => {
      const [dx, y] = faixa(v);
      return [tx + dx, y, lerp(z1, z0, u)];
    }, 1, perfil.length - 1, p.pedra, p.tampo, { molde: b.molde(ponto, 1, 1), uv: (u, v) => [u * (z1 - z0), .7 + faixa(v)[1] - y1] });
    // Fecha as duas extremidades do ressalto com trapézios.
    b.detalhe(d => {
      for (const z of [z0, z1]) d.surface((u, v) => {
        const dx = .002 * u;
        return [tx + dx, lerp(y1 + dx, ty - dx, v), z];
      }, 1, 1, p.pedra, p.tampo, { flip: z === z0 });
    });
    b.quad([xd - 0.03, y1, z0], [0.055, 0, 0], [0, 0, z1 - z0], p.pedra, p.tampo);
    if (p.painelInicio) b.quad([tx, y1, z0], [-tx, 0, 0], [0, ty - y1, 0], p.pedra, p.tampo, { uv0: [0, 0.7] }); if (p.painelFim) b.quad([0, y1, z1], [tx, 0, 0], [0, ty - y1, 0], p.pedra, p.tampo, { uv0: [0, 0.7] });
    for (const m of mods) if (m.tipo === 'vao' && m.aberto) b.quad([0, y1, m.a], [xd - 0.03, 0, 0], [0, 0, m.largura], p.pedra, p.tampo); // sem máquina, o fundo do tampo aparece
    for (const s of pias) cuba(b, s, ty, p.metais);
    // parede, armários de cima, coifa e fita de LED
    const yb = p.baseCima, yt = p.topoCima, ud = p.profundidadeCima, ux = ud - 0.02, zp = z1 + (p.painelFim ? 0 : p.fresta);
    if (p.revestimento) b.quad([0.003, ty, zp], [0, 0, z0 - zp], [0, yb - ty, 0], p.ceramica, p.corCeramica, { dens: 80 });
    if (p.cima) {
      b.box([0, yb, z0], [ux, yt, z1], p.acabamentoCima, p.madeira, { ...PLACA, skip: '-x' });
      const portasCima = []; let z = z0; // sobre a coifa vai uma porta só; o resto é dividido em portas iguais e a última fica com a sobra
      const divide = (c) => { if (c - z < 0.02) return; const n = Math.max(1, Math.round((c - z) / p.portaCima)); for (let i = 1; i <= n; i++) { const q = i === n ? c : z + p.portaCima; portasCima.push([z, q, yb - 0.015]); z = q; } };
      for (const m of coifas) { divide(m.a); portasCima.push([m.a, m.c, yb + 0.12]); z = m.c; } divide(z1);
      for (const [a, c, y] of portasCima) {
        const cor = V.mul(p.madeira, .94 + .12 * b.rnd());
        b.box([ux, y, a + .0015], [ud, yt - .002, c - .0015], p.acabamentoCima, cor, { ...PLACA, grain: 1, dens: 60 });
        b.detalhe(d => {
          fitaBorda(d, ud, y, yt - .002, a + .0015, c - .0015, p.acabamentoCima, cor);
          // Perfil de pega sob a aba inferior, com retorno para os dedos.
          if (y < yb) {
            d.box([ux - .002, y - .001, a + .005], [ud - .003, y + .001, c - .005], M.escovado, p.puxador, { r: .0008, k: 1 });
            d.box([ux - .002, y, a + .005], [ux, y + .012, c - .005], M.escovado, p.puxador, { r: .0008, k: 1 });
          }
        }, b.patches.at(-5));
      }
    }
    for (const m of coifas) {
      if (p.cima) { b.box([ux - 0.01, yb - 0.015, m.a + 0.003], [ud + 0.015, yb + 0.117, m.c - 0.003], M.inox, INOX, PLACA); b.box([0.1, yb - 0.006, m.a + 0.04], [ud - 0.07, yb, m.c - 0.04], M.matte, [0.12, 0.12, 0.12], { skip: '+y' }); continue; }
      const zc = (m.a + m.c) / 2; // sem armários, vira coifa de parede com chaminé
      b.box([0, yb, m.a + 0.003], [0.46, yb + 0.06, m.c - 0.003], M.inox, INOX, PLACA); b.box([0.04, yb - 0.004, m.a + 0.04], [0.42, yb, m.c - 0.04], M.matte, [0.12, 0.12, 0.12], { skip: '+y' }); b.box([0, yb + 0.06, zc - 0.13], [0.24, yt, zc + 0.13], M.inox, INOX, { ...PLACA, skip: '-x-y' });
    }
    if (temLed(p)) b.quad([ud - 0.14, yb - 0.0035, z0 + SOBRA + 0.04], [0.02, 0, 0], [0, 0, z1 - z0 - SOBRA - 0.09], M.spot, C.white);
    // cooktop
    for (const m of fogoes) {
      const xa = 0.1, xb = Math.min(tx - 0.095, 0.62);
      b.box([xa, ty, m.a + 0.01], [xb, ty + 0.006, m.c - 0.01], M.black, VIDRO, { r: 0.002, k: 1, skip: '-y' });
      for (const [x, z, r] of [[xa + 0.12, m.a + 0.16, 0.085], [xa + 0.12, m.c - 0.16, 0.07], [xb - 0.12, m.a + 0.16, 0.07], [xb - 0.12, m.c - 0.16, 0.09]]) b.with(T.move(x, ty + 0.0063, z), () => b.lathe([[r, 0], [r - 0.002, 0.0002]], 40, M.matte, [0.2, 0.2, 0.2], { crease: 9 }));
    }
  },
});

// ---------- objetos de bancada
const chaleira = peca('Chaleira', 'Cozinha', {
  frente: 'leste', apoio: 'mesa', campos: { cor: cor('Cor', 'terracotta'), alca: cor('Alça', 'walnut') },
  monta(b, p) {
    b.lathe([[0.0005, 0], [0.085, 0.001], [0.092, 0.012], [0.088, 0.06], [0.07, 0.11], [0.045, 0.13], [0.04, 0.135], [0.012, 0.142], [0.01, 0.15], [0.014, 0.16], [0.0005, 0.168]], 34, M.gloss, p.cor, { crease: 1.3 });
    b.tube([[0.07, 0.06, 0.02], [0.11, 0.09, 0.03], [0.13, 0.125, 0.036]], (t) => 0.016 - 0.007 * t, 10, M.gloss, p.cor); b.tube(arco(12, (t) => [0, 0.1 + 0.11 * Math.sin(t * Math.PI), 0.07 * Math.cos(t * Math.PI)]), 0.006, 8, M.wood, p.alca);
  },
});
const cafeteira = peca('Cafeteira', 'Cozinha', {
  frente: 'leste', apoio: 'mesa', campos: { corpo: cor('Corpo', 'black'), topo: cor('Parte de cima', INOX), comXicara: liga('Xícara', true), xicara: cor('Cor da xícara', 'white') },
  monta(b, p) {
    b.box([-0.14, 0, -0.1], [0.12, 0.03, 0.1], M.plastic, p.corpo, { r: 0.008 }); b.box([-0.14, 0.03, -0.1], [-0.02, 0.32, 0.1], M.plastic, p.corpo, { r: 0.012 }); b.box([-0.14, 0.24, -0.1], [0.1, 0.34, 0.1], M.inox, p.topo, { r: 0.014, k: 3 });
    b.lathe([[0.012, 0.2], [0.02, 0.24]], 14, M.plastic, C.black); if (p.comXicara) b.with(T.move(0.05, 0.031, 0), () => b.lathe([[0.0005, 0], [0.026, 0], [0.034, 0.06], [0.031, 0.06], [0.024, 0.006]], 22, M.louca, p.xicara, { crease: 1.2 }));
  },
});
const POTES = [[0, 0.19, 0.052], [0.12, 0.15, 0.05], [0.235, 0.115, 0.046], [0.342, 0.09, 0.042], [0.441, 0.07, 0.038]]; // posição, altura e raio, do maior para o menor
const potes = peca('Potes de mantimentos', 'Cozinha', {
  frente: 'leste', apoio: 'mesa', campos: { quantidade: numero('Quantidade', 3, 1, 5, true), cor: cor('Cor', [0.66, 0.63, 0.57]), tampa: cor('Tampas', 'walnut') },
  monta(b, p) {
    const u = POTES[p.quantidade - 1], meio = (u[0] + u[2] - POTES[0][2]) / 2;
    for (const [z, h, r] of POTES.slice(0, p.quantidade)) b.with(T.move(0, 0, z - meio), () => { b.lathe([[0.0005, 0], [r, 0.001], [r, h]], 28, M.louca, p.cor); b.lathe([[r + 0.002, h], [r + 0.002, h + 0.02], [0.0005, h + 0.021]], 28, M.wood, p.tampa); });
  },
});
const tabuas = peca('Tábuas de corte', 'Cozinha', { // origem: pé da tábua grande, a 7 cm da parede em que ela se apoia
  frente: 'leste', apoio: 'mesa', campos: { largura: medida('Largura', 0.24, 0.16, 0.36), altura: medida('Altura', 0.36, 0.24, 0.48), madeira: cor('Madeira', 'walnut'), menor: liga('Segunda tábua, menor', true), madeiraMenor: cor('Madeira da menor', 'lightOak') },
  monta(b, p) {
    const lean = Math.min(0.15, 0.055 / p.altura), folha = (x, z, h, w, c) => b.with([T.move(x, 0, z), T.rotZ(lean)], () => b.box([0, 0, -w / 2], [0.02, h, w / 2], M.wood, c, { r: 0.008, k: 2, grain: 1 }));
    folha(0, 0, p.altura, p.largura, p.madeira); if (p.menor) folha(0.026, p.largura / 3, p.altura - 0.07, p.largura - 0.05, p.madeiraMenor);
  },
});
const TALHERES = [[0.02, 0.3, 0.012], [-0.018, 0.28, -0.015], [0.005, 0.32, -0.02], [-0.02, 0.27, 0.02], [0.021, 0.29, -0.008], [0, 0.31, 0.022]];
const utensilios = peca('Pote de utensílios', 'Cozinha', {
  frente: 'leste', apoio: 'mesa', campos: { quantidade: numero('Colheres', 4, 1, 6, true), pote: cor('Pote', [0.3, 0.33, 0.29]), madeira: cor('Madeira escura', 'walnut'), madeiraClara: cor('Madeira clara', 'lightOak') },
  monta(b, p) {
    b.lathe([[0.0005, 0], [0.05, 0.001], [0.052, 0.13], [0.047, 0.13], [0.045, 0.02]], 26, M.matte, p.pote, { crease: 1.2 });
    TALHERES.slice(0, p.quantidade).forEach(([x, h, z], i) => { const c = i % 2 ? p.madeiraClara : p.madeira; b.tube([[x * 0.4, 0.03, z * 0.4], [x * 1.9, h - 0.05, z * 1.9]], 0.005, 7, M.wood, c); b.sphere([x * 2, h - 0.03, z * 2], 0.02, M.wood, c, 12); });
  },
});
const FRASCO = { // raio da base e do corpo, altura do gargalo, faces, válvula: [altura inicial, topo, raio, material, cor]
  pia: { base: 0.03, corpo: 0.031, alto: 0.16, n: 20, cor: [0.35, 0.16, 0.06], valvula: [0.15, 0.18, 0.004, M.metal, C.black] },
  lavabo: { base: 0.034, corpo: 0.034, alto: 0.15, n: 24, cor: [0.36, 0.17, 0.06], valvula: [0.14, 0.175, 0.0045, M.matte, [0.025, 0.025, 0.027]] },
};
const detergente = peca('Frasco de sabão', 'Cozinha', {
  frente: 'leste', apoio: 'mesa', campos: { modelo: opcao('Modelo', 'pia', { pia: 'Detergente', lavabo: 'Sabonete líquido' }), cor: cor('Cor (vazio: a do modelo)', null) },
  monta(b, p) {
    const f = FRASCO[p.modelo], [ya, yb, r, mat, c] = f.valvula; b.lathe([[0.0005, 0], [f.base, 0.001], [f.corpo, 0.12], [0.012, 0.135], [0.01, f.alto]], f.n, M.gloss, p.cor ?? f.cor, { crease: 0.9 });
    b.tube([[0, ya, 0], [0, yb, 0], [0.04, yb - 0.002, 0]], r, 7, mat, c);
  },
});
const panoPrato = peca('Pano de prato', 'Cozinha', { // origem: centro da barra em que está pendurado
  frente: 'leste', apoio: 'parede', campos: { largura: medida('Largura', 0.16, 0.1, 0.36), comprimento: medida('Quanto desce na frente', 0.3, 0.15, 0.45), cor: cor('Cor', [0.66, 0.6, 0.5]) },
  monta(b, p) {
    const L = p.comprimento, R = 0.01, W = p.largura, dobra = 14 * W / 0.16; // R: raio da volta sobre a barra
    b.surface((u, v) => {
      const s = v * (2 * L) - L, d = Math.abs(s), a = lerp(-1, 1, Math.min(1, Math.max(0, (s / 0.016 + 1) / 2))) * Math.PI / 2;
      return [R * Math.sin(a) + 0.004 * Math.sin(u * dobra) * Math.min(1, d * 6), R * Math.cos(a) - Math.max(0, d - 0.016) * (s > 0 ? 1 : 0.8), W * (u - 0.5) * (1 - 0.06 * d)];
    }, Math.round(18 * Math.max(1, W / 0.16)), 44, M.duvet, p.cor, { dens: 70, uv: (u, v) => [u * W, v * 2 * L] });
  },
});

// ---------- lava e seca
const lavaSeca = peca('Lava e seca', 'Cozinha', {
  frente: 'leste', campos: { largura: medida('Largura', 0.6, 0.45, 0.7), altura: medida('Altura', 0.85, 0.7, 1), profundidade: medida('Profundidade', 0.61, 0.45, 0.75), cor: cor('Cor', [0.76, 0.76, 0.75]), aro: cor('Aro da porta', [0.5, 0.5, 0.51]), botao: cor('Botão', 'steel') },
  topo: (p) => p.altura, ocupa: (p) => [[0, -p.largura / 2, p.profundidade + 0.05, p.largura / 2]],
  monta(b, p) {
    const x = p.profundidade, h = p.altura, z1 = p.largura / 2, z0 = -z1, k = Math.min(p.largura / 0.6, (h - 0.19) / 0.66); // k: tamanho da porta redonda
    b.box([0.02, 0.015, z0], [x, h, z1], M.plastic, p.cor, { r: 0.008, k: 2 }); b.box([x - 0.0005, h - 0.12, z0 + 0.2], [x + 0.002, h - 0.03, z1 - 0.03], M.black, [0.015, 0.015, 0.018], { skip: '-x' });
    b.with([T.move(x, (h - 0.05) / 2, 0), ...deFrente], () => { b.lathe([[0.225 * k, 0], [0.22 * k, 0.03], [0.19 * k, 0.042], [0.165 * k, 0.03]], 48, M.metal, p.aro, { crease: 1.2 }); b.lathe([[0.166 * k, 0.03], [0.12 * k, 0.045], [0.0005, 0.052]], 44, M.black, [0.02, 0.022, 0.026], { crease: 2 }); });
    b.with([T.move(x, h - 0.075, z0 + 0.12), ...deFrente], () => b.lathe([[0.03, 0], [0.028, 0.02], [0.0005, 0.022]], 26, M.metal, p.botao));
  },
});

export default { geladeira, 'bancada-cozinha': bancada, chaleira, cafeteira, potes, tabuas, utensilios, detergente, 'pano-prato': panoPrato, 'lava-seca': lavaSeca };
