# Origem das texturas

De onde vem cada imagem de `assets/texturas/`, com autor e licença. Autores e licenças conferidos nos sites em 29/12/2026.

Todas são **CC0 1.0**: podem ser usadas e modificadas em site público, inclusive comercial, sem pedir permissão nem dar crédito. O crédito aqui é registro e cortesia. Licenças na fonte: [Poly Haven](https://polyhaven.com/license), [ambientCG](https://docs.ambientcg.com/license/) e [texto da CC0](https://creativecommons.org/publicdomain/zero/1.0/).

## Materiais

Cada nome vira dois arquivos, `<nome>-cor.webp` e `<nome>-rel.webp`, mais as versões de 512 e 256.

| Arquivo | Onde aparece | Original | Autor | Preparo |
| --- | --- | --- | --- | --- |
| `madeira` | piso e móveis de madeira (`floor`, `wood`) | [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01), Poly Haven | Jenelle van Heerden | não registrado |
| `estofado` | sofá, poltrona, cabeceira (`uphol`) | [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone), Poly Haven | colormass (fotografia), Rico Cilliers (tratamento) | contraste 1,8 |
| `juta` | tapete (`rug`) | [Hessian 230](https://polyhaven.com/a/hessian_230), Poly Haven | colormass (fotografia), Rico Cilliers (tratamento) | contraste 1 |
| `percal` | roupa de cama e almofadas lisas (`cotton`, `duvet`) | [Stretch Poplin](https://polyhaven.com/a/stretch_poplin), Poly Haven | colormass (fotografia), Rico Cilliers (tratamento) | contraste 3,5, cinza |
| `linho` | cortina (`curtain`) | [Rough Linen](https://polyhaven.com/a/rough_linen), Poly Haven | colormass (fotografia), Rico Cilliers (tratamento) | contraste 1,5, cinza |
| `felpa` | toalhas (`towel`) | [Terry Cloth](https://polyhaven.com/a/terry_cloth), Poly Haven | colormass (fotografia), Rico Cilliers (tratamento) | contraste 1,5, cinza |
| `couro` | academia (`couro`) | [Leather White](https://polyhaven.com/a/leather_white), Poly Haven | Rob Tuytel | contraste 1, cinza |
| `marmore` | bancadas, mesa de centro, parede do banheiro (`stone`, `tileWall`) | [Marble 012](https://ambientcg.com/a/Marble012), ambientCG | ambientCG | contraste 0,3, cinza |
| `cimento` | parede de cimento, porcelanato, deck (`concrete`, `tileFloor`, `tileDeck`) | [Concrete 034](https://ambientcg.com/a/Concrete034), ambientCG | ambientCG | contraste 0,55, cinza |
| `trico` | manta e almofada de tricô (`knit`) | [Fabric 085](https://ambientcg.com/a/Fabric085), ambientCG | ambientCG | contraste 1,8, cinza |
| `borracha-piso` | piso da academia (`pisoBorracha`) | [Rubber Tiles](https://polyhaven.com/a/rubber_tiles), Poly Haven | Amal Kumar | contraste 0,9, cinza |
| `concreto-garagem` | piso da garagem (`pisoGaragem`) | [Garage Floor](https://polyhaven.com/a/garage_floor), Poly Haven | Jenelle van Heerden | contraste 0,75, cinza |

As duas últimas só são baixadas por imóveis que usam esses pisos (`extrasDe`, em `src/materials.js`).

O ambientCG classifica o Marble 012 como gerado por computador, não como fotografia.

`tools/preparar-textura.mjs` faz o preparo: reduz para 1024, deixa a cor relativa à média (o móvel escolhe a tinta) e junta relevo e aspereza. "Cinza" usa só a claridade da imagem.

## Copas das árvores

`copas.webp` (e `copas-512.webp`, nos níveis abaixo da Alta) são as árvores da vista das janelas: quatro copas vistas de dois ângulos, com cobertura, luz do céu e luz do sol. Saem de modelos 3D do Poly Haven, CC0, conferidos em 01/01/2027: [Island Tree 01](https://polyhaven.com/a/island_tree_01) e [Island Tree 02](https://polyhaven.com/a/island_tree_02), de Rob Tuytel e Rico Cilliers, e [Tree Small 02](https://polyhaven.com/a/tree_small_02), de Rico Cilliers. O preparo está em `tools/preparar-copas.py` (Blender) e `tools/preparar-copas.mjs`. Sem o arquivo, a vista volta às copas desenhadas por fórmula.

## Céu

Usado de dia e à tarde na vista das janelas, preparado por `tools/preparar-ceu.mjs`.

| Arquivo | Original | Autor |
| --- | --- | --- |
| `ceu-dia` | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), Poly Haven | Greg Zaal (original), Jarod Guest (edição do céu) |
| `ceu-tarde` | [Evening Road 01 (Pure Sky)](https://polyhaven.com/a/evening_road_01_puresky), Poly Haven | Sergej Majboroda (original), Jarod Guest (edição do céu) |

## Modelos importados

Malhas e texturas de `assets/modelos/`, convertidas por `tools/importar-modelo.mjs`. Autor e licença conferidos no site em 31/12/2026.

| Peça | Original | Autor | Licença | Preparo |
| --- | --- | --- | --- | --- |
| `poltrona-couro` | [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01), Poly Haven, glTF 2K | Vibrant Nordic | CC0 1.0 | `--partes madeira,couro` |

## Feito por código

Não têm arquivo nem autor externo: tinta, reboco, inox e outros metais, azulejo da cozinha, louça, plástico, folhas, terra, cúpula de abajur, quadros, telas, cidade, serra e árvores da vista. Poros, riscos, veios marcados e fios tombados vistos de perto vêm de `src/shaders.js`, por cima das imagens.

O mapa do bairro não é textura, mas também é de terceiros: OpenStreetMap, licença ODbL, que **exige** o crédito já mostrado na página.

## Ao trocar ou incluir uma textura

1. Confirme na página do original que a licença permite uso em site público.
2. Prepare com o script e anote o comando na lista do começo dele.
3. Acrescente a linha aqui, com link, autor e preparo.
