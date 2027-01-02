// Acusa shader que o Direct3D recusa. O Chrome no Windows traduz GLSL para HLSL, e o erro só derruba a placa ao desenhar.
// Usado pela meta F10 de conferir-imagem.mjs. Sem Windows, vale só a busca no texto; com ele, também o compilador de verdade.
import { abrirNavegador } from './navegador.mjs';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Em HLSL, sign() devolve inteiro. Junto de um 0 sem ponto, como em vec3(sign(x),0,0), a chamada pode servir a duas
// funções criadas pelo tradutor e ser recusada por ambígua (X3067). Escrever 0. resolve, e o valor é o mesmo.
export function construtoresAmbiguos(glsl) {
  const s = glsl.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''), ruins = [];
  for (const m of s.matchAll(/\bvec[234]\s*\(/g)) {
    const args = ['']; let i = m.index + m[0].length, nivel = 1;
    for (; i < s.length; i++) {
      const c = s[i]; if ('(['.includes(c)) nivel++; else if (')]'.includes(c) && !--nivel) break;
      if (c === ',' && nivel === 1) args.push(''); else args[args.length - 1] += c;
    }
    if (args.some((a) => /^\s*[-+]?\d+\s*$/.test(a)) && args.some((a) => /\bsign\s*\(/.test(a))) ruins.push(s.slice(m.index, i + 1));
  }
  return ruins;
}

// Guarda cada programa que a página monta, com a resposta do compilador, e pula os desenhos: assim um shader recusado
// não derruba a placa, e os programas seguintes também são conferidos.
const ESPIAO = (qualidade) => `if(location.protocol==='http:'){localStorage.setItem('qualidade',JSON.stringify('${qualidade}'));
  const P=WebGL2RenderingContext.prototype,partes=new WeakMap(),{attachShader,linkProgram}=P;window.programas=[];
  P.attachShader=function(p,s){partes.set(p,[...(partes.get(p)??[]),s]);return attachShader.call(this,p,s)};
  P.linkProgram=function(p){linkProgram.call(this,p);programas.push({fontes:partes.get(p).map(s=>this.getShaderSource(s)),ligou:this.getProgramParameter(p,this.LINK_STATUS),aviso:this.getProgramInfoLog(p)??''});
    const e=this.getExtension('WEBGL_debug_renderer_info');window.placa??=this.getParameter(e?e.UNMASKED_RENDERER_WEBGL:this.RENDERER)};
  for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])P[k]=()=>{}}`;

// devolve { falhas, programas, placa, direct3d }
export async function conferirShaders(raiz, id, qualidade) {
  const p = await abrirNavegador(raiz, null); try {
    const { origin } = new URL(await p.js('location.href'));
    await p.pedir('Page.enable'); await p.pedir('Page.addScriptToEvaluateOnNewDocument', { source: ESPIAO(qualidade) });
    await p.pedir('Page.navigate', { url: `${origin}/?planta=${id}` });
    let pronta = false; for (let i = 0; i < 1200 && !pronta && !p.falhas.length; i++) { await espera(100); pronta = await p.js('!!window.casa?.ready').catch(() => false); }
    if (!pronta) throw new Error(p.falhas[0] ?? await p.js(`document.querySelector('#status')?.textContent || 'a página não abriu'`));
    // alguns programas só são montados no primeiro quadro que precisa deles
    await p.js(`(async()=>{for(let i=0;i<3;i++){casa.R.render(casa.st,casa.cam);await new Promise(r=>requestAnimationFrame(r))}return 1})()`);
    const { programas, placa } = await p.js('({programas,placa})'), falhas = new Set(p.falhas);
    if (!programas.length) throw new Error('nenhum shader foi montado');
    for (const { fontes, ligou, aviso } of programas) {
      const erro = /error X\d+:[^\n]*/.exec(aviso)?.[0]; if (erro || !ligou) falhas.add(`compilador: ${erro ?? (aviso || 'o programa não ligou')}`);
      for (const f of fontes) for (const c of construtoresAmbiguos(f)) falhas.add(`${c}: escreva os inteiros com ponto (0.), o Direct3D pode recusar`);
    }
    return { falhas: [...falhas], programas: programas.length, placa, direct3d: /Direct3D/.test(placa) };
  } finally { await p.fechar(); }
}
