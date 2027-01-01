// Níveis de qualidade. Cada um troca nitidez e efeitos por menos trabalho de GPU, menos memória e menos download.
// light: arquivos de luz usados; pixels: teto da imagem; steps: reduções automáticas de resolução; samples: antialiasing; taa: soma os quadros anteriores, para o detalhe fino não cintilar ao girar;
// tex, pano, sun, env: lado das texturas geradas; mod: lado das texturas de cada modelo importado; taps: amostras da sombra do sol; mirror: resolução do espelho (0 = só reflexo aproximado);
// bumps: relevo fino dos materiais; bloom: divisor do brilho; memory: teto de MB para a luz dos cômodos na placa de vídeo.
export const LEVELS = {
  alta: { name: 'Alta', hint: 'computadores com boa placa de vídeo', light: 'alta', pixels: 1920 * 1080, steps: [1, 0.9, 0.8, 0.7, 0.6, 0.5], samples: 4, taa: true, tex: 1024, mod: 1024, aniso: 4, pano: [2560, 1536], sun: 2048, taps: 12, env: 256, mirror: 0.75, bumps: true, bloom: 2, memory: 400 },
  media: { name: 'Média', hint: 'notebooks e celulares recentes', light: 'media', pixels: 1600 * 900, steps: [1, 0.9, 0.8, 0.7, 0.6], samples: 4, taa: true, tex: 512, mod: 1024, aniso: 4, pano: [2048, 1228], sun: 2048, taps: 8, env: 256, mirror: 0.6, bumps: true, bloom: 2, memory: 250 },
  baixa: { name: 'Baixa', hint: 'aparelhos mais antigos', light: 'leve', pixels: 1280 * 720, steps: [1, 0.9, 0.8, 0.7, 0.6], samples: 2, taa: true, tex: 512, mod: 512, aniso: 2, pano: [1280, 768], sun: 1024, taps: 5, env: 128, mirror: 0.5, bumps: true, bloom: 2, memory: 80 },
  minima: { name: 'Mínima', hint: 'aparelhos bem limitados', light: 'leve', pixels: 960 * 540, steps: [1, 0.85, 0.7], samples: 2, taa: false, tex: 256, mod: 256, aniso: 1, pano: [1024, 614], sun: 1024, taps: 5, env: 128, mirror: 0, bumps: false, bloom: 4, memory: 48 },
};
export const ORDER = Object.keys(LEVELS);
export const below = (id, n = 1) => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(id) + n)];

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navegação privada: vale só nesta visita */ } };
export const choice = () => { const c = read('qualidade'); return c === 'auto' || LEVELS[c] ? c : 'auto'; };
export const setChoice = (c) => { save('qualidade', c); };
// o automático lembra por um dia que este aparelho precisou de um nível menor: calor e bateria fraca passam
const DAY = 864e5;
export const rememberAuto = (id) => save('nivel-auto', { id, em: Date.now() });

// palpite inicial pelo aparelho; quem decide mesmo é a medição feita depois, em main.js
export function guess(gl) {
  const old = read('nivel-auto'); if (LEVELS[old?.id] && Date.now() - old.em < DAY) return old.id;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''), mem = navigator.deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 8;
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) || mem <= 2) return 'minima';
  // o Safari não informa a memória e diz 4 núcleos em todo iPhone: sem esses dados, começa na Média e deixa a medição decidir
  if (matchMedia('(pointer: coarse)').matches) return navigator.deviceMemory && (mem <= 4 || cores <= 4) ? 'baixa' : 'media';
  return mem <= 4 || cores <= 2 ? 'baixa' : 'alta';
}
