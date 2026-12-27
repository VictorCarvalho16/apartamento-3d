# Biblioteca de móveis

São 95 peças, todas geradas por código, com medidas e cores ajustáveis. Elas entram na planta pela lista `itens` de cada cômodo ([formato da planta](planta.md)).

## Usar uma peça

```json
{"id": "sofa", "tipo": "sofa", "em": [3.05, 1.35], "giro": 90, "ajustes": {"largura": 1.9, "chaise": false, "cor": "petroleo"}},
{"id": "almofada", "tipo": "almofada", "base": "sofa", "em": [0.62, 0.68, 0.58], "giro": 195, "ajustes": {"cor": "ocre"}}
```

- `id`: nome único na planta. `tipo`: uma das peças abaixo.
- `em`: `[x, z]`, ou `[x, y, z]` para escolher a altura. Sem `y`, a peça vai para o lugar natural: chão, teto ou o tampo do móvel de apoio. Quadros e outras peças de parede ficam a 1,60 m, e um objeto de mesa sem apoio, a 0,75 m.
- Peças de encostar, como sofá, cama e armário, são posicionadas pelo **meio da borda de trás**. As soltas, como mesa e cadeira, pelo centro. O catálogo diz qual é o caso de cada uma.
- `giro`: para onde a frente olha, em graus (0 sul, 90 leste, 180 norte, 270 oeste).
- `base`: o `id` do móvel em que a peça se apoia. A posição e o giro passam a contar a partir dele, e a peça o acompanha quando ele muda de lugar.
- `ajustes`: só o que for diferente do padrão. Um valor fora do limite aparece como erro na tela, com o que é aceito.
- `espelhado: true` inverte os lados, por exemplo para o sofá com a chaise do outro lado. `escala` aumenta ou diminui a peça inteira.
- Luzes e TVs aceitam `circuito`, `forca` e `luz: false` (brilha, mas não ilumina). Sem `circuito`, ganham um botão próprio no cômodo.

Uma bancada de cozinha é montada por módulos, em ordem: `{"tipo": "gavetas", "largura": 0.6, "gavetas": 3}`. Os tipos são `gavetas`, `portas`, `forno`, `pia` e `vao` (espaço para a lava e seca).

## Peças

O [catálogo](catalogo.md) tem as 95 peças, com tamanho, limites de cada ajuste, cores e materiais. No terminal:

```bash
npm run catalogo                 # todas, uma por linha
npm run catalogo -- sofa tv      # detalhes de algumas
npm run catalogo -- cores        # cores e materiais
```

## Criar uma peça

```js
const banco = peca('Banco', 'Sala', {
  frente: 'sul', apoio: 'chao',
  campos: { largura: medida('Largura', 0.9, 0.5, 1.6), madeira: cor('Madeira', 'walnut') },
  topo: () => 0.45,                                            // altura em que outros objetos se apoiam
  ocupa: (p) => [[-p.largura / 2, 0, p.largura / 2, 0.35]],    // por onde não se passa: [x0, z0, x1, z1]
  monta: (b, p) => b.box([-p.largura / 2, 0, 0], [p.largura / 2, 0.45, 0.35], M.wood, p.madeira, { r: 0.004 }),
});
```

Acrescente-a ao `export default` do arquivo e ela já pode ser usada nas plantas. Depois rode `npm run catalogo -- --gravar`, que atualiza o catálogo, e `npm run fotos-pecas -- banco`, que faz a foto dela. As outras partes, todas opcionais:

- `luz`, `luzes` e `alvos`: cor e força, de onde a luz sai e onde mirar para acender. `tv: true` para telas.
- `espelhos` e `vidros`: superfícies que refletem ou deixam ver através.
- `confere`: conferência extra dos ajustes.

Formas que poupam trabalho, em `src/geometry.js` e `src/parts.js`:

- Em madeira, o veio segue sozinho o lado mais comprido da peça; `grain` só é preciso para contrariar isso.
- `box` com `skip: '-z'` não desenha a face escondida e deixa reta a quina encostada, sem fresta. `reto` faz o mesmo sem tirar a face.
- `soft` aceita `{ jeito, vivo }`: um amassado próprio e uma costura em volta de uma face. `tube` com `fora` desenha só o lado visível de um cordão.

Para sortear variações, use só `b.rnd()`, que depende da `semente` da peça: assim ela sai sempre igual e mexer em uma não altera as outras.

## Preparado para um editor

O editor visual não foi feito, mas os dados já trazem o que ele vai precisar:

- Cada ajuste tem nome para exibir, tipo, valor padrão e limites, o bastante para gerar o painel de edição sozinho.
- `conferir()`, em `src/conferir.js`, diz em texto o que está errado numa planta.
- `caixas()`, em `src/scene.js`, devolve a caixa em volta de cada peça, para escolher com o ponteiro.
- `padroes(tipo)`, em `src/catalogo.js`, devolve os ajustes de fábrica de uma peça nova.
- A luz provisória permite ver o resultado na hora, antes do cálculo.
