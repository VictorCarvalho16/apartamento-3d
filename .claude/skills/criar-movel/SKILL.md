---
name: criar-movel
description: Cria ou altera uma peça da biblioteca de móveis em src/moveis/, por código, com medidas e cores ajustáveis. Use quando faltar um móvel, objeto ou luminária no catálogo, ou quando pedirem um ajuste novo em uma peça que já existe.
---

# Criar um móvel

Antes, confirme que ele não existe: `node tools/catalogo.mjs` e, por palavra, `node tools/catalogo.mjs cama`. Muitas vezes um ajuste ou uma `caixa` resolve.

Peça de forma orgânica (estofado, poltrona, objeto detalhado) pode vir de um modelo 3D: siga "Importar um modelo 3D" em `docs/moveis.md`.

## 1. Escrever

Leia "Criar uma peça" em `docs/moveis.md`, uma peça parecida em `src/moveis/` e as formas prontas em `src/geometry.js` (`box`, `surface`…) e `src/parts.js`.

- Origem no **meio da borda de trás** se a peça encosta na parede, ou no centro se é solta. `y = 0` é o chão, ou a superfície em que ela se apoia.
- `frente: 'sul'` quer dizer que ela avança para `+z`.
- As contas saem das medidas: largura maior ganha mais ripas, gavetas ou almofadas, não peças esticadas. Os limites são os tamanhos em que ela continua bonita.
- `ocupa` cobre só o que impede a passagem. `topo`, se objetos se apoiam nela.
- Cores vêm dos ajustes, com padrão da paleta `C`; materiais, de `M`. Sorteio, só com `b.rnd()`.
- Quinas levemente arredondadas (`r: 0.004`) e pequenos vãos entre partes fazem parecer real.
- Peça que acende: copie a estrutura de `luz`, `luzes` e `alvos` de `src/moveis/luzes.js`.

Acrescente ao `export default` do arquivo. Arquivo novo entra também em `src/catalogo.js` e na lista de `modulepreload` do `index.html`.

## 2. Testar

Crie uma planta temporária `plantas/teste-movel.json` com um cômodo de 6 × 5 m, um `plafon`, e a peça três vezes: ajustes mínimos, padrão e máximos, uma delas com `giro` 90.

```bash
node tools/conferir.mjs teste-movel
node tools/foto.mjs teste-movel
node tools/foto.mjs teste-movel --de 3,1.2,3.5 --para 3,0.4,1.5
```

Olhe de perto: buracos, partes soltas, faces que piscam (duas superfícies no mesmo plano; afaste 1 mm), textura esticada. Apague a planta de teste no fim.

## 3. Terminar

`node tools/catalogo.mjs --gravar` atualiza o catálogo da documentação, e `node tools/fotos-pecas.mjs <tipo>` faz a foto da peça nele (menos de um minuto). Abra `docs/pecas/<tipo>.webp` e confira. Se a peça depende de outra ou ficou em um ângulo ruim, ajuste `JUNTO` ou `ANGULO` nesse comando. Rode `node tools/conferir.mjs`, sem nome, para garantir que os outros imóveis continuam certos.

**Mudando uma peça que já existe:** com os ajustes que os imóveis usam hoje, ela precisa gerar as mesmas superfícies, na mesma ordem. Senão a luz calculada deles deixa de valer. Ajuste novo entra com um padrão que não muda nada. Se não der, avise quais imóveis precisarão de novo cálculo (`grep -l '"tipo": "<peça>"' plantas/*.json`).
