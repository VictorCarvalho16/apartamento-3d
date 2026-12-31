# Biblioteca de móveis

São 96 peças. Quase todas são geradas por código, com medidas e cores ajustáveis; as de [modelos importados](#importar-um-modelo-3d) têm tamanho fixo e cores ajustáveis. Elas entram na planta pela lista `itens` de cada cômodo ([formato da planta](planta.md)).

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

O [catálogo](catalogo.md) tem as 96 peças, com tamanho, limites de cada ajuste, cores e materiais. No terminal:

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

## Importar um modelo 3D

Uma peça também pode vir de um arquivo `.glb` ou `.gltf`, feito no Blender ou baixado de uma biblioteca. O exemplo é a `poltrona-couro`, na planta `ensaio-modelos`.

```bash
node tools/importar-modelo.mjs <arquivo.glb> <nome> --partes madeira,couro
node tools/conferir-modelos.mjs
```

O comando grava a malha e as texturas em `assets/modelos/` e as medidas em `src/moveis/modelos-indice.js`. Só a planta que usa a peça baixa o modelo.

1. Confirme que a licença permite usar e redistribuir o modelo e as texturas em site público. Anote em [origem das texturas](texturas.md).
2. Importe. `--partes` dá nome a cada material, na ordem do arquivo. `--giro 90`, `180` ou `270` vira o modelo até a frente olhar para o sul. `--escala` corrige a unidade.
3. Registre a peça em `src/moveis/importados.js`. Cada parte vira um ajuste de cor; sem escolha, vale a cor original. `topo` é a altura em que objetos se apoiam.
4. Coloque a peça em uma planta de ensaio, confira os quatro giros e calcule a luz.

### O que o arquivo precisa ter

| Item | Aceito |
| --- | --- |
| Formato | glTF 2.0, sem compressão Draco ou Meshopt |
| Unidade e eixos | metros, `y` para cima e frente para `+z`, como o Blender exporta por padrão |
| Posição | qualquer uma: o centro da caixa vira a origem, e o ponto mais baixo vira o chão |
| Malha | só triângulos, com normais e a primeira camada de UV; até 40 mil triângulos. Posição, giro e escala dos objetos são aplicados |
| Material | opaco, com um valor de metal por material. Cor, aspereza, metal e relevo (padrão OpenGL) em PNG ou JPEG |
| Tangentes | ignoradas: o motor as deduz da UV |
| Não aceito | esqueleto, animação, shape keys, transparência e transformação de textura |

O arquivo recusado gera uma mensagem que diz o que corrigir. Brilho próprio e extensões opcionais são ignorados, com aviso. O aviso de **arestas abertas** pede uma olhada por trás e por baixo, porque só o lado da frente de cada face aparece.

Importar de novo um modelo que mudou invalida a luz das plantas que o usam. O tamanho não é ajustável; para uma peça inteira maior ou menor, use `escala` na planta.

## Preparado para um editor

O editor visual não foi feito, mas os dados já trazem o que ele vai precisar:

- Cada ajuste tem nome para exibir, tipo, valor padrão e limites, o bastante para gerar o painel de edição sozinho.
- `conferir()`, em `src/conferir.js`, diz em texto o que está errado numa planta.
- `caixas()`, em `src/scene.js`, devolve a caixa em volta de cada peça, para escolher com o ponteiro.
- `padroes(tipo)`, em `src/catalogo.js`, devolve os ajustes de fábrica de uma peça nova.
- A luz provisória permite ver o resultado na hora, antes do cálculo.
