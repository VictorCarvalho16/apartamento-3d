# Catálogo de peças

Gerado do código por `npm run catalogo -- --gravar`; não edite à mão. O tamanho padrão é largura × profundidade × altura. Para usar as peças, veja [a biblioteca de móveis](moveis.md). A mesma lista, para programas, está em [catalogo.json](catalogo.json).

## Luzes

### Plafon (`plafon`)

Apoio: teto; posição: centro; tamanho padrão: 0.50 × 0.50 × 0.10 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.25 | 0.12 a 0.4 m |
| `aro` | Aro | [0.5,0.49,0.47] | cor |

### Luz embutida (`embutido`)

Apoio: teto; posição: centro; tamanho padrão: 0.13 × 0.13 × 0.01 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.05 | 0.03 a 0.2 m |
| `perfil` | Facho | difuso | difuso (espalha por igual), spot-24 (spot de 24 graus), spot-36 (spot de 36 graus), downlight-60 (luz de teto de 60 graus), downlight-90 (luz de teto aberta, de 90 graus) |
| `mira` | Inclinação do facho para a frente, em graus (só com um facho escolhido) | 0 | 0 a 40 |

### Pendente (`pendente`)

Apoio: teto; posição: centro; tamanho padrão: 0.34 × 0.34 × 1.03 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `fio` | Fio | 1.03 | 0.3 a 2 m |
| `raio` | Raio | 0.17 | 0.1 a 0.3 m |
| `fora` | Cúpula por fora | [0.035,0.05,0.045] | cor |
| `dentro` | Cúpula por dentro | [0.62,0.5,0.33] | cor |
| `metal` | Metal | brass | cor |

### Abajur (`abajur`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.29 × 0.29 × 0.45 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura | 0.445 | 0.3 a 0.7 m |
| `base` | Base | [0.5,0.46,0.4] | cor |
| `cupula` | Cúpula | [0.75,0.68,0.56] | cor |
| `metal` | Metal | brass | cor |

### Luminária de piso (`luminaria-piso`)

Apoio: chão; posição: centro; tamanho padrão: 0.42 × 0.43 × 1.62 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura | 1.62 | 1.2 a 2 m |
| `raio` | Raio da cúpula | 0.21 | 0.14 a 0.3 m |
| `cupula` | Cúpula | [0.75,0.68,0.56] | cor |
| `metal` | Metal | brass | cor |

### Luminária de mesa (`luminaria-mesa`)

Apoio: em cima de um móvel; posição: centro da base; tamanho padrão: 0.32 × 0.42 × 0.59 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | [0.05,0.05,0.052] | cor |
| `metal` | Articulações | brass | cor |

## Objetos

### Caixa (`caixa`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.30 × 0.30 × 0.20 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.3 | 0.005 a 5 m |
| `altura` | Altura | 0.2 | 0.002 a 3 m |
| `profundidade` | Profundidade | 0.3 | 0.005 a 5 m |
| `material` | Material | matte | matte, paint, plastic, gloss, wood, uphol, cotton, metal, inox, stone, concrete, black |
| `cor` | Cor | white | cor |
| `raio` | Arredondamento | 0.004 | 0 a 0.1 m |

### Livro (`livro`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.18 × 0.25 × 0.03 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.18 | 0.1 a 0.35 m |
| `comprimento` | Comprimento | 0.25 | 0.14 a 0.45 m |
| `espessura` | Espessura | 0.026 | 0.01 a 0.08 m |
| `cor` | Capa | marinho | cor |

### Fileira de livros (`fileira-livros`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.40 × 0.21 × 0.26 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `comprimento` | Comprimento | 0.4 | 0.1 a 2 m |
| `profundidade` | Profundidade | 0.2 | 0.13 a 0.3 m |
| `inclinado` | Último livro inclinado | false | true ou false |

### Quadro (`quadro`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.52 × 0.03 × 0.70 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.52 | 0.2 a 1.6 m |
| `altura` | Altura | 0.7 | 0.2 a 1.6 m |
| `gravura` | Gravura | art1 | art1, art2, art3, art4 |
| `moldura` | Moldura | lightOak | cor |

### Celular (`celular`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.07 × 0.15 × 0.01 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Corpo | [0.2,0.2,0.22] | cor |
| `tela` | Tela | [0.008,0.008,0.01] | cor |

### Copo (`copo`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.07 × 0.07 × 0.10 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura | 0.1 | 0.06 a 0.18 m |
| `raio` | Raio da boca | 0.036 | 0.025 a 0.05 m |
| `cor` | Cor | [0.4,0.45,0.46] | cor |

### Par de chinelos (`chinelos`)

Apoio: chão; posição: centro; tamanho padrão: 0.20 × 0.27 × 0.06 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `sola` | Sola | [0.42,0.36,0.28] | cor |
| `tira` | Tira | [0.4,0.32,0.24] | cor |

### Caneca (`caneca`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.11 × 0.08 × 0.09 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | [0.6,0.55,0.47] | cor |
| `bebida` | Bebida | [0.035,0.015,0.007] | cor |

### Caneta (`caneta`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.01 × 0.14 × 0.01 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | brass | cor |

### Porta-lápis (`porta-lapis`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.07 × 0.07 × 0.19 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | sage | cor |
| `lapis` | Lápis e canetas | 4 | 0 a 8, inteiro |

## Tecidos

### Tapete (`tapete`)

Apoio: chão; posição: centro; tamanho padrão: 2.70 × 2.00 × 0.01 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 2.7 | 0.4 a 5 m |
| `comprimento` | Comprimento | 2 | 0.3 a 5 m |
| `espessura` | Espessura | 0.014 | 0.006 a 0.03 m |
| `material` | Tecido | rug | rug, towel, knit |
| `cor` | Cor | [0.58,0.53,0.45] | cor |
| `faixas` | Faixas nas pontas | nenhum | cor |

### Almofada (`almofada`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.51 × 0.24 × 0.47 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.5 | 0.25 a 0.9 m |
| `altura` | Altura | 0.5 | 0.2 a 0.7 m |
| `espessura` | Espessura | 0.17 | 0.08 a 0.25 m |
| `material` | Tecido | cotton | cotton, knit, uphol |
| `cor` | Cor | terracotta | cor |
| `inclina` | Inclinação (graus) | 17 | -90 a 90 |
| `tomba` | Tombamento (graus) | 0 | -45 a 45 |

### Cortina (`cortina`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 2.94 × 0.16 × 2.45 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `trilho` | Largura do varão | 2.88 | 0.8 a 6 m |
| `altura` | Altura do varão | 2.44 | 1.2 a 3.2 m |
| `cor` | Tecido | linen | cor |
| `paineis` | Folhas | nenhum | começo e fim em metros a partir do centro, número de pregas e semente |

## Plantas

### Vaso (`vaso`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.12 × 0.12 × 0.18 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `modelo` | Modelo | bojudo | bojudo (Bojudo), garrafa (Garrafa), anfora (Ânfora) |
| `cor` | Cor | nenhum | cor |

### Vaso com galhos secos (`vaso-galhos`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.20 × 0.15 × 0.49 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Vaso | [0.55,0.5,0.43] | cor |
| `galho` | Galhos | [0.4,0.29,0.17] | cor |
| `flor` | Pontas | [0.6,0.48,0.32] | cor |

### Folhagem (`folhagem`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.38 × 0.34 × 0.19 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `folhas` | Folhas | 9 | 5 a 60, inteiro |
| `comprimento` | Tamanho da folha | 0.2 | 0.05 a 0.5 m |
| `abertura` | Abertura | 0.12 | 0.02 a 0.4 m |
| `subida` | Subida | 0.9 | 0.3 a 1.3 |
| `folha` | Folhas | [0.13,0.27,0.08] | cor |

### Vaso com planta (`vaso-planta`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.28 × 0.29 × 0.19 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio do vaso | 0.07 | 0.03 a 0.25 m |
| `altura` | Altura do vaso | 0.12 | 0.05 a 0.5 m |
| `vaso` | Vaso | [0.62,0.6,0.56] | cor |
| `estilo` | Planta | arbusto | arbusto (Arbusto), lanca (Folhas em lança), pendente (Pendente) |
| `folhas` | Folhas | 20 | 5 a 60, inteiro |
| `comprimento` | Tamanho da folha | 0.13 | 0.05 a 0.5 m |
| `abertura` | Abertura | 0.12 | 0.02 a 0.4 m |
| `subida` | Subida | 0.9 | 0.3 a 1.3 |
| `folha` | Folhas | [0.13,0.27,0.08] | cor |

### Jiboia (`jiboia`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.25 × 0.29 × 0.50 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `vaso` | Vaso | [0.6,0.57,0.52] | cor |
| `folha` | Folhas | [0.13,0.27,0.07] | cor |

### Planta alta (`planta-alta`)

Apoio: chão; posição: centro; tamanho padrão: 0.50 × 0.50 × 1.58 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cheia` | Quantidade de folhas | 1 | 0.5 a 1.6 |
| `vaso` | Vaso | [0.62,0.58,0.52] | cor |
| `folha` | Folhas | [0.065,0.16,0.045] | cor |

## Quarto

### Cama (`cama`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.86 × 2.16 × 1.16 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura do colchão | 1.58 | 0.88 a 2.03 m |
| `comprimento` | Comprimento, da parede ao pé | 2.08 | 1.9 a 2.3 m |
| `altura` | Altura do colchão | 0.605 | 0.5 a 0.75 m |
| `alturaCabeceira` | Altura da cabeceira | 1.175 | 0.95 a 1.6 m |
| `sobraCabeceira` | Sobra da cabeceira de cada lado | 0.14 | 0 a 0.4 m |
| `caimento` | Caimento do edredom | 0.36 | 0.2 a 0.42 m |
| `cabeceira` | Cabeceira | [0.4,0.335,0.265] | cor |
| `base` | Base | [0.3,0.25,0.2] | cor |
| `pes` | Pés | walnut | cor |
| `lencol` | Lençol e travesseiros de trás | sheet | cor |
| `edredom` | Edredom | duvet | cor |
| `travesseiros` | Travesseiros da frente | [0.3,0.35,0.29] | cor |
| `manta` | Manta no pé da cama | true | true ou false |
| `corManta` | Cor da manta | [0.42,0.2,0.11] | cor |
| `almofada` | Almofada | true | true ou false |
| `corAlmofada` | Cor da almofada | terracotta | cor |

### Criado-mudo (`criado-mudo`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.45 × 0.42 × 0.50 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.45 | 0.3 a 0.8 m |
| `profundidade` | Profundidade | 0.4 | 0.28 a 0.55 m |
| `altura` | Altura | 0.5 | 0.38 a 0.75 m |
| `pes` | Altura dos pés | 0.14 | 0.04 a 0.2 m |
| `gavetas` | Gavetas | 2 | 1 a 4, inteiro |
| `madeira` | Madeira | walnut | cor |
| `puxador` | Puxadores | brass | cor |

### Guarda-roupa (`guarda-roupa`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 2.40 × 0.60 × 2.40 m; gira só de 90 em 90 graus.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 2.4 | 1.3 a 3.2 m |
| `altura` | Altura | 2.4 | 1.9 a 2.65 m |
| `profundidade` | Profundidade | 0.595 | 0.45 a 0.7 m |
| `madeira` | Madeira | lightOak | cor |
| `puxador` | Puxadores | [0.2,0.19,0.18] | cor |
| `espelho` | Espelho na porta do meio | true | true ou false |
| `larguraEspelho` | Largura do espelho | 0.74 | 0.4 a 1.2 m |
| `caixilho` | Caixilho do espelho | [0.35,0.33,0.31] | cor |

### Painel ripado (`painel-ripado`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.84 × 0.03 × 2.12 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.84 | 0.4 a 4 m |
| `altura` | Altura | 2.12 | 0.6 a 2.65 m |
| `ripa` | Largura da ripa | 0.03 | 0.015 a 0.08 m |
| `vao` | Vão entre ripas | 0.015 | 0.006 a 0.05 m |
| `madeira` | Madeira | walnut | cor |
| `fundo` | Fundo | [0.03,0.022,0.017] | cor |

### Rack com pés (`rack`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.80 × 0.37 × 0.42 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.8 | 1 a 2.8 m |
| `altura` | Altura | 0.425 | 0.32 a 0.7 m |
| `profundidade` | Profundidade | 0.374 | 0.28 a 0.55 m |
| `pes` | Altura dos pés | 0.13 | 0.05 a 0.2 m |
| `nicho` | Largura do nicho aberto | 0.56 | 0.3 a 1.2 m |
| `recuo` | Distância da parede | 0.036 | 0 a 0.1 m |
| `madeira` | Madeira | lightOak | cor |
| `portas` | Portas | [0.66,0.64,0.6] | cor |
| `corPes` | Pés | black | cor |

### Ar-condicionado (`ar-condicionado`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.84 × 0.20 × 0.29 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.84 | 0.65 a 1.2 m |
| `altura` | Altura | 0.285 | 0.24 a 0.35 m |
| `profundidade` | Profundidade | 0.2 | 0.17 a 0.28 m |
| `cor` | Cor | [0.78,0.78,0.77] | cor |

## Sala e quarto

### TV (`tv`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 1.23 × 0.07 × 0.70 m; liga e desliga.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.232 | 0.7 a 2 m |
| `altura` | Altura | 0.697 | 0.4 a 1.15 m |
| `afastamento` | Distância da parede à tela | 0.1 | 0.05 a 0.3 m |
| `recuo` | Espessura do painel atrás | 0.034 | 0 a 0.1 m |
| `moldura` | Moldura | black | cor |

## Escritório

### Escrivaninha (`escrivaninha`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.40 × 0.62 × 0.75 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.4 | 0.8 a 2.2 m |
| `profundidade` | Profundidade | 0.62 | 0.45 a 0.9 m |
| `altura` | Altura | 0.75 | 0.65 a 1.1 m |
| `tampo` | Tampo | lightOak | cor |
| `pes` | Pés | black | cor |

### Gaveteiro (`gaveteiro`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.40 × 0.50 × 0.62 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.4 | 0.3 a 0.8 m |
| `profundidade` | Profundidade | 0.485 | 0.35 a 0.6 m |
| `altura` | Altura | 0.62 | 0.4 a 0.9 m |
| `gavetas` | Gavetas | 3 | 1 a 5, inteiro |
| `cor` | Cor | [0.7,0.69,0.66] | cor |
| `puxador` | Puxadores | steel | cor |

### Monitor (`monitor`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.62 × 0.18 × 0.55 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.616 | 0.45 a 1 m |
| `altura` | Altura da tela | 0.367 | 0.27 a 0.5 m |
| `centro` | Altura do centro da tela | 0.365 | 0.25 a 0.5 m |
| `moldura` | Moldura | black | cor |
| `pe` | Pé | [0.3,0.3,0.31] | cor |

### Teclado (`teclado`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.36 × 0.13 × 0.02 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `corpo` | Corpo | [0.45,0.45,0.46] | cor |
| `teclas` | Teclas | [0.62,0.62,0.61] | cor |
| `especiais` | Teclas largas | [0.3,0.3,0.31] | cor |

### Mouse (`mouse`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.06 × 0.11 × 0.03 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | [0.03,0.03,0.033] | cor |

### Prateleira (`prateleira`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 1.28 × 0.24 × 0.17 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.28 | 0.4 a 2.4 m |
| `profundidade` | Profundidade | 0.24 | 0.14 a 0.4 m |
| `espessura` | Espessura | 0.028 | 0.018 a 0.05 m |
| `madeira` | Madeira | lightOak | cor |
| `suporte` | Suportes | black | cor |

### Cesto de lixo (`cesto-lixo`)

Apoio: chão; posição: centro; tamanho padrão: 0.26 × 0.26 × 0.28 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura | 0.28 | 0.2 a 0.5 m |
| `raio` | Raio da boca | 0.13 | 0.09 a 0.2 m |
| `cor` | Cor | [0.06,0.06,0.062] | cor |

### Cadeira de escritório (`cadeira-escritorio`)

Apoio: chão; posição: centro; tamanho padrão: 0.65 × 0.65 × 1.09 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `assento` | Altura do assento | 0.505 | 0.42 a 0.6 m |
| `bracos` | Braços | true | true ou false |
| `tecido` | Tecido | [0.17,0.18,0.18] | cor |
| `plastico` | Plástico | [0.03,0.03,0.032] | cor |
| `metal` | Metal | steel | cor |

## Sala

### Sofá (`sofa`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 2.30 × 1.63 × 0.89 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 2.3 | 1.5 a 3.2 m |
| `profundidade` | Profundidade | 0.88 | 0.75 a 1.1 m |
| `altura` | Altura do encosto | 0.8 | 0.7 a 1 m |
| `assento` | Altura do assento | 0.455 | 0.38 a 0.52 m |
| `chaise` | Com chaise | true | true ou false |
| `comprimentoChaise` | Comprimento da chaise | 1.62 | 1.3 a 1.9 m |
| `larguraChaise` | Largura da chaise | 0.935 | 0.6 a 1.1 m |
| `tecido` | Tecido | uphol | uphol, cotton, knit |
| `cor` | Cor do tecido | [0.4,0.375,0.335] | cor |
| `pes` | Pés | walnut | cor |

### Manta (`manta`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.63 × 0.75 × 0.42 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.6 | 0.35 a 0.8 m |
| `comprimento` | Comprimento | 1.05 | 0.7 a 1.3 m |
| `sobre` | Parte sobre o assento | 0.62 | 0.3 a 0.9 m |
| `tecido` | Tecido | knit | knit, cotton, uphol |
| `cor` | Cor | [0.5,0.36,0.14] | cor |

### Mesa de centro (`mesa-centro`)

Apoio: chão; posição: centro; tamanho padrão: 0.80 × 0.80 × 0.36 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.4 | 0.2 a 0.6 m |
| `altura` | Altura | 0.36 | 0.25 a 0.6 m |
| `material` | Material do tampo | stone | stone, wood |
| `cor` | Cor do tampo | [0.66,0.645,0.62] | cor |
| `pes` | Pés | 4 | 3 a 6, inteiro |
| `metal` | Cor dos pés | black | cor |

### Tigela (`tigela`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.20 × 0.20 × 0.06 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.1 | 0.06 a 0.16 m |
| `altura` | Altura | 0.056 | 0.04 a 0.09 m |
| `cor` | Cor | [0.2,0.23,0.2] | cor |

### Poltrona (`poltrona`)

Apoio: chão; posição: centro; tamanho padrão: 0.72 × 0.85 × 0.91 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.72 | 0.62 a 0.95 m |
| `profundidade` | Profundidade | 0.72 | 0.64 a 0.85 m |
| `assento` | Altura do assento | 0.43 | 0.36 a 0.5 m |
| `tecido` | Tecido | uphol | uphol, cotton, knit |
| `cor` | Cor do tecido | [0.4,0.17,0.08] | cor |
| `madeira` | Madeira | walnut | cor |

### Rack suspenso (`rack-suspenso`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 2.00 × 0.40 × 0.30 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 2 | 1.2 a 2.8 m |
| `altura` | Altura do móvel | 0.3 | 0.2 a 0.5 m |
| `profundidade` | Profundidade | 0.4 | 0.3 a 0.5 m |
| `piso` | Distância do chão | 0.24 | 0.1 a 0.6 m |
| `vao` | Vão aberto do meio | 0.66 | 0.4 a 1 m |
| `portas` | Portas | ripadas | ripadas (Ripadas), lisas (Lisas) |
| `madeira` | Madeira | walnut | cor |

### Estante aberta (`estante`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.76 × 0.31 × 2.08 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.75 | 0.4 a 1.4 m |
| `altura` | Altura | 2.05 | 0.7 a 2.4 m |
| `profundidade` | Profundidade | 0.32 | 0.22 a 0.45 m |
| `niveis` | Níveis | 6 | 2 a 8, inteiro |
| `madeira` | Prateleiras | lightOak | cor |
| `metal` | Estrutura | black | cor |

### Esferas de madeira (`esferas`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.23 × 0.12 × 0.09 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio da maior | 0.045 | 0.03 a 0.07 m |
| `quantidade` | Quantidade | 3 | 1 a 4, inteiro |
| `madeira1` | Madeira 1 | walnut | cor |
| `madeira2` | Madeira 2 | lightOak | cor |

### Poltrona de couro e madeira (`poltrona-couro`)

Apoio: chão; posição: centro; tamanho padrão: 0.82 × 0.99 × 1.02 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `couro` | Cor do couro | nenhum | cor |
| `madeira` | Madeira | nenhum | cor |

## Jantar

### Mesa de jantar (`mesa-jantar`)

Apoio: chão; posição: centro; tamanho padrão: 0.86 × 1.70 × 0.75 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.86 | 0.65 a 1.2 m |
| `comprimento` | Comprimento | 1.7 | 0.8 a 2.8 m |
| `altura` | Altura | 0.75 | 0.7 a 0.8 m |
| `madeira` | Madeira | lightOak | cor |

### Cadeira de jantar (`cadeira-jantar`)

Apoio: chão; posição: centro; tamanho padrão: 0.47 × 0.48 × 0.86 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `casca` | Casca | gelo | cor |
| `assento` | Almofada do assento | [0.3,0.27,0.22] | cor |
| `madeira` | Pés | lightOak | cor |
| `metal` | Travessas | black | cor |

### Fruteira (`fruteira`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.31 × 0.31 × 0.14 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Madeira | walnut | cor |
| `frutas` | Frutas | 5 | 0 a 5, inteiro |

## Entrada

### Banco de entrada (`banco-entrada`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.90 × 0.34 × 0.50 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.9 | 0.5 a 1.6 m |
| `profundidade` | Profundidade | 0.35 | 0.28 a 0.5 m |
| `altura` | Altura do banco | 0.45 | 0.38 a 0.55 m |
| `prateleira` | Prateleira para sapatos | true | true ou false |
| `almofada` | Almofada | true | true ou false |
| `madeira` | Madeira | lightOak | cor |
| `cor` | Cor da almofada | [0.3,0.33,0.27] | cor |

### Cabideiro (`cabideiro`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.90 × 0.08 × 0.10 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.9 | 0.35 a 1.8 m |
| `madeira` | Madeira | lightOak | cor |
| `metal` | Ganchos | brass | cor |

### Bolsa de pano (`bolsa`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.32 × 0.11 × 0.69 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.32 | 0.22 a 0.45 m |
| `altura` | Altura | 0.37 | 0.25 a 0.5 m |
| `alca` | Altura da alça | 0.32 | 0.15 a 0.45 m |
| `cor` | Cor | [0.62,0.55,0.43] | cor |
| `corAlca` | Cor da alça | [0.5,0.42,0.3] | cor |

### Par de sapatos (`sapatos`)

Apoio: chão; posição: centro; tamanho padrão: 0.21 × 0.26 × 0.09 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | [0.6,0.58,0.55] | cor |
| `separacao` | Distância entre os pés | 0.12 | 0.1 a 0.25 m |

## Cozinha

### Geladeira (`geladeira`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.76 × 0.70 × 2.30 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.69 | 0.55 a 0.95 m |
| `altura` | Altura | 1.83 | 1.4 a 2.05 m |
| `profundidade` | Profundidade | 0.66 | 0.55 a 0.85 m |
| `acabamento` | Acabamento | inox | inox, paint, gloss |
| `cor` | Cor das portas | [0.52,0.525,0.53] | cor |
| `corpo` | Cor das laterais | [0.3,0.3,0.31] | cor |
| `puxador` | Puxadores | [0.6,0.6,0.6] | cor |
| `visor` | Visor na porta | true | true ou false |
| `nicho` | Painel lateral e armário de cima | true | true ou false |
| `alturaNicho` | Altura do nicho | 2.3 | 2.1 a 2.6 m |
| `madeira` | Madeira do nicho | lightOak | cor |

### Bancada da cozinha (`bancada-cozinha`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 3.79 × 0.67 × 2.30 m; acende; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `modulos` | Módulos | [{"tipo":"gavetas","largura":0.6,"gavetas":3},{"tipo":"forno","largura":0.6},{"tipo":"gavetas","largura":0.6,"gavetas":2},{"tipo":"pia","largura":1.305,"portas":3},{"tipo":"vao","largura":0.655}] | Na ordem, a partir da direita de quem olha de frente. tipo: gavetas (gavetas: 1 a 5), portas (portas), forno, pia (portas, cuba: largura, recuo) ou vao (aberto: true se não houver máquina embaixo). largura em metros. cooktop: true põe o fogão sobre gavetas ou portas; coifa: false tira a coifa dele |
| `altura` | Altura do tampo | 0.9 | 0.8 a 1 m |
| `profundidade` | Profundidade do tampo | 0.645 | 0.55 a 0.8 m |
| `armario` | Armários de baixo | [0.2,0.245,0.205] | cor |
| `puxador` | Puxadores | brass | cor |
| `pedra` | Material do tampo | stone | stone, concrete, wood, gloss |
| `tampo` | Tampo | [0.74,0.725,0.7] | cor |
| `metais` | Torneira | steel | cor |
| `revestimento` | Revestimento na parede | true | true ou false |
| `ceramica` | Material do revestimento | subway | subway, tileWall, stone, gloss |
| `corCeramica` | Cor do revestimento | [0.7,0.69,0.65] | cor |
| `cima` | Armários de cima | true | true ou false |
| `baseCima` | Altura da base dos armários de cima | 1.5 | 1.4 a 1.7 m |
| `topoCima` | Altura do topo dos armários de cima | 2.3 | 2 a 2.6 m |
| `profundidadeCima` | Profundidade dos armários de cima | 0.37 | 0.3 a 0.42 m |
| `portaCima` | Largura das portas de cima | 0.5 | 0.35 a 0.7 m |
| `acabamentoCima` | Acabamento de cima | wood | wood, paint, gloss |
| `madeira` | Cor dos armários de cima | lightOak | cor |
| `coifa` | Coifa | true | true ou false |
| `led` | Fita de LED | true | true ou false |
| `painelInicio` | Painel na ponta do primeiro módulo (ponta à mostra) | false | true ou false |
| `painelFim` | Painel na ponta do último módulo (ponta à mostra) | false | true ou false |

### Chaleira (`chaleira`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.18 × 0.23 × 0.22 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | terracotta | cor |
| `alca` | Alça | walnut | cor |

### Cafeteira (`cafeteira`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.20 × 0.26 × 0.34 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `corpo` | Corpo | black | cor |
| `topo` | Parte de cima | [0.6,0.6,0.6] | cor |
| `comXicara` | Xícara | true | true ou false |
| `xicara` | Cor da xícara | white | cor |

### Potes de mantimentos (`potes`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.34 × 0.11 × 0.21 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `quantidade` | Quantidade | 3 | 1 a 5, inteiro |
| `cor` | Cor | [0.66,0.63,0.57] | cor |
| `tampa` | Tampas | walnut | cor |

### Tábuas de corte (`tabuas`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.29 × 0.10 × 0.36 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.24 | 0.16 a 0.36 m |
| `altura` | Altura | 0.36 | 0.24 a 0.48 m |
| `madeira` | Madeira | walnut | cor |
| `menor` | Segunda tábua, menor | true | true ou false |
| `madeiraMenor` | Madeira da menor | lightOak | cor |

### Pote de utensílios (`utensilios`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.12 × 0.12 × 0.31 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `quantidade` | Colheres | 4 | 1 a 6, inteiro |
| `pote` | Pote | [0.3,0.33,0.29] | cor |
| `madeira` | Madeira escura | walnut | cor |
| `madeiraClara` | Madeira clara | lightOak | cor |

### Frasco de sabão (`detergente`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.06 × 0.07 × 0.18 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `modelo` | Modelo | pia | pia (Detergente), lavabo (Sabonete líquido) |
| `cor` | Cor (vazio: a do modelo) | nenhum | cor |

### Pano de prato (`pano-prato`)

Apoio: parede; posição: centro; tamanho padrão: 0.16 × 0.03 × 0.29 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.16 | 0.1 a 0.36 m |
| `comprimento` | Quanto desce na frente | 0.3 | 0.15 a 0.45 m |
| `cor` | Cor | [0.66,0.6,0.5] | cor |

### Lava e seca (`lava-seca`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.60 × 0.64 × 0.83 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.6 | 0.45 a 0.7 m |
| `altura` | Altura | 0.85 | 0.7 a 1 m |
| `profundidade` | Profundidade | 0.61 | 0.45 a 0.75 m |
| `cor` | Cor | [0.76,0.76,0.75] | cor |
| `aro` | Aro da porta | [0.5,0.5,0.51] | cor |
| `botao` | Botão | steel | cor |

## Banheiro

### Gabinete com cuba (`gabinete-banheiro`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.06 × 0.52 × 0.65 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.06 | 0.5 a 2.4 m |
| `profundidade` | Profundidade | 0.51 | 0.4 a 0.65 m |
| `altura` | Altura | 0.85 | 0.75 a 0.95 m |
| `corpo` | Altura do gabinete | 0.34 | 0.2 a 0.6 m |
| `gavetas` | Gavetas | 2 | 1 a 3, inteiro |
| `cubas` | Cubas | 1 | 1 a 2, inteiro |
| `madeira` | Madeira | lightOak | cor |
| `pedra` | Pedra | [0.64,0.625,0.6] | cor |
| `louca` | Cuba | white | cor |
| `metal` | Torneira e puxadores | [0.025,0.025,0.027] | cor |

### Espelho de parede (`espelho-parede`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 1.03 × 0.04 × 0.93 m; gira só de 90 em 90 graus.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura do espelho | 1 | 0.3 a 5 m |
| `altura` | Altura do espelho | 0.9 | 0.3 a 2.2 m |
| `moldura` | Moldura | [0.025,0.025,0.027] | cor |

### Copo com escovas (`escovas`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.07 × 0.07 × 0.19 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `quantidade` | Escovas | 2 | 0 a 2, inteiro |
| `copo` | Copo | [0.32,0.36,0.31] | cor |
| `escova1` | Primeira escova | [0.1,0.25,0.3] | cor |
| `escova2` | Segunda escova | [0.55,0.22,0.12] | cor |

### Cesto com toalhas (`cesto-toalhas`)

Apoio: chão; posição: centro; tamanho padrão: 0.30 × 0.30 × 0.36 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.15 | 0.14 a 0.2 m |
| `altura` | Altura do cesto | 0.3 | 0.22 a 0.45 m |
| `toalhas` | Toalhas | 3 | 0 a 3, inteiro |
| `cesto` | Cesto | [0.46,0.35,0.22] | cor |
| `toalha` | Toalhas | [0.72,0.7,0.66] | cor |
| `destaque` | Toalha de destaque | [0.3,0.35,0.29] | cor |

### Vaso sanitário (`vaso-sanitario`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.38 × 0.68 × 0.80 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `profundidade` | Profundidade | 0.687 | 0.6 a 0.76 m |
| `altura` | Altura da caixa | 0.79 | 0.7 a 0.95 m |
| `louca` | Louça | white | cor |
| `assento` | Assento | white | cor |
| `metal` | Botão | steel | cor |

### Papeleira (`papeleira`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.14 × 0.13 × 0.10 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `metal` | Suporte | [0.025,0.025,0.027] | cor |
| `papel` | Papel | white | cor |

### Box de vidro (`box-banheiro`)

Apoio: chão; posição: meio da linha do vidro; tamanho padrão: 2.35 × 0.06 × 2.03 m; gira só de 90 em 90 graus.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura do vão | 2.35 | 1 a 4 m |
| `vidro` | Largura do vidro | 1.28 | 0.5 a 2 m |
| `altura` | Altura do vidro | 2 | 1.8 a 2.3 m |
| `soleira` | Soleira de pedra | true | true ou false |
| `metal` | Perfis | [0.025,0.025,0.027] | cor |
| `pedra` | Soleira | [0.6,0.585,0.56] | cor |

### Chuveiro (`chuveiro`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.24 × 0.50 × 1.15 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura da ducha | 2.04 | 1.9 a 2.3 m |
| `braco` | Braço | 0.38 | 0.25 a 0.6 m |
| `raio` | Raio da ducha | 0.12 | 0.07 a 0.2 m |
| `registros` | Registros | 2 | 1 a 2, inteiro |
| `alturaRegistro` | Altura do registro | 1.02 | 0.8 a 1.3 m |
| `metal` | Metal | [0.025,0.025,0.027] | cor |

### Prateleira de banho (`nicho-banho`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.60 × 0.12 × 0.22 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.6 | 0.4 a 1.2 m |
| `profundidade` | Profundidade | 0.12 | 0.08 a 0.2 m |
| `pedra` | Pedra | [0.6,0.585,0.56] | cor |
| `frascos` | Frascos | 3 | 0 a 3, inteiro |
| `frasco1` | Primeiro frasco | gelo | cor |
| `frasco2` | Segundo frasco | [0.36,0.17,0.06] | cor |
| `frasco3` | Terceiro frasco | [0.3,0.36,0.3] | cor |

### Toalheiro (`toalheiro`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.64 × 0.16 × 0.69 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.62 | 0.3 a 1.2 m |
| `toalha` | Toalha | true | true ou false |
| `queda` | Comprimento da toalha | 0.62 | 0.25 a 0.8 m |
| `cor` | Toalha | [0.68,0.66,0.61] | cor |
| `metal` | Barra | [0.025,0.025,0.027] | cor |

## Varanda

### Guarda-corpo de vidro (`guarda-corpo`)

Apoio: chão; posição: meio da borda da varanda; tamanho padrão: 4.60 × 0.14 × 1.10 m; gira só de 90 em 90 graus.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `comprimento` | Comprimento | 4.6 | 0.6 a 12 m |
| `altura` | Altura | 1.1 | 0.9 a 1.4 m |
| `mureta` | Altura da mureta | 0.12 | 0.05 a 0.5 m |
| `cor` | Perfis | [0.05,0.05,0.052] | cor |
| `pedra` | Pedra | [0.5,0.49,0.47] | cor |

### Cadeira de corda (`cadeira-corda`)

Apoio: chão; posição: centro; tamanho padrão: 0.69 × 0.58 × 0.78 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.686 | 0.6 a 0.9 m |
| `altura` | Altura do encosto | 0.773 | 0.7 a 1 m |
| `estrutura` | Estrutura | black | cor |
| `corda` | Corda | [0.5,0.45,0.36] | cor |
| `estofado` | Assento | [0.6,0.56,0.48] | cor |
| `almofada` | Almofada | true | true ou false |
| `corAlmofada` | Cor da almofada | sage | cor |

### Mesa lateral (`mesa-lateral`)

Apoio: chão; posição: centro; tamanho padrão: 0.40 × 0.40 × 0.45 m; apoia objetos.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.2 | 0.15 a 0.35 m |
| `altura` | Altura | 0.452 | 0.3 a 0.7 m |
| `madeira` | Tampo | oak | cor |
| `metal` | Pé | black | cor |

### Xícara (`xicara`)

Apoio: em cima de um móvel; posição: centro; tamanho padrão: 0.13 × 0.12 × 0.08 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Xícara | gelo | cor |
| `bebida` | Bebida | [0.03,0.015,0.008] | cor |

## Academia

### Espaldar de madeira (`espaldar`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 0.90 × 0.14 × 2.35 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.9 | 0.7 a 1.2 m |
| `altura` | Altura | 2.35 | 1.8 a 2.6 m |
| `madeira` | Madeira | lightOak | cor |

### Relógio de parede (`relogio-parede`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.34 × 0.03 × 0.34 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.17 | 0.1 a 0.3 m |
| `aro` | Aro | [0.02,0.02,0.022] | cor |
| `fundo` | Mostrador | white | cor |

### Esteira (`esteira`)

Apoio: chão; posição: centro; tamanho padrão: 0.84 × 1.86 × 1.39 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.84 | 0.74 a 0.96 m |
| `comprimento` | Comprimento | 1.86 | 1.6 a 2.1 m |
| `corpo` | Corpo | [0.05,0.052,0.056] | cor |
| `detalhe` | Detalhe | terracotta | cor |
| `lona` | Lona | [0.028,0.028,0.031] | cor |
| `metal` | Colunas | [0.32,0.32,0.33] | cor |

### Bicicleta ergométrica (`bicicleta-ergometrica`)

Apoio: chão; posição: centro; tamanho padrão: 0.51 × 1.12 × 1.16 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `selim` | Altura do selim | 0.96 | 0.8 a 1.1 m |
| `cor` | Quadro | [0.05,0.052,0.056] | cor |
| `detalhe` | Volante | terracotta | cor |
| `metal` | Metal | steel | cor |

### Estação de musculação (`estacao-musculacao`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.02 × 1.38 × 2.10 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura | 2.1 | 1.95 a 2.3 m |
| `placas` | Placas de peso | 15 | 8 a 18, inteiro |
| `cor` | Estrutura | [0.05,0.052,0.056] | cor |
| `estofado` | Estofado | terracotta | cor |
| `metal` | Metal | steel | cor |

### Suporte com halteres (`suporte-halteres`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.60 × 0.62 × 0.97 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 1.6 | 0.9 a 2.4 m |
| `niveis` | Níveis | 3 | 2 a 3, inteiro |
| `cor` | Estrutura | [0.05,0.052,0.056] | cor |
| `pesos` | Pesos | [0.028,0.028,0.031] | cor |
| `metal` | Pegadas | steel | cor |

### Banco de treino (`banco-treino`)

Apoio: chão; posição: centro; tamanho padrão: 0.47 × 1.18 × 0.84 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `altura` | Altura do assento | 0.45 | 0.4 a 0.52 m |
| `inclinacao` | Inclinação do encosto, em graus | 30 | 0 a 80 |
| `cor` | Estofado | [0.028,0.028,0.031] | cor |
| `estrutura` | Estrutura | [0.05,0.052,0.056] | cor |

### Bola de pilates (`bola-pilates`)

Apoio: chão; posição: centro; tamanho padrão: 0.64 × 0.64 × 0.63 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `raio` | Raio | 0.32 | 0.2 a 0.4 m |
| `cor` | Cor | petroleo | cor |

## Garagem

### Tubulação aparente (`tubulacao`)

Apoio: teto; posição: centro; tamanho padrão: 0.07 × 6.00 × 0.23 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `comprimento` | Comprimento | 6 | 0.5 a 20 m |
| `raio` | Raio do tubo | 0.03 | 0.01 a 0.1 m |
| `descida` | Distância do teto | 0.14 | 0.04 a 0.6 m |
| `cor` | Pintura | [0.42,0.03,0.02] | cor |
| `aspersores` | Aspersores de incêndio | true | true ou false |

### Placa de saída (`placa-saida`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.36 × 0.01 × 0.17 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.36 | 0.2 a 0.6 m |
| `cor` | Fundo | [0.01,0.2,0.07] | cor |

### Carro (`carro`)

Apoio: chão; posição: centro; tamanho padrão: 2.00 × 4.06 × 1.46 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `modelo` | Modelo | hatch | hatch (Hatch), seda (Sedã), suv (SUV), picape (Picape) |
| `comprimento` | Comprimento | 4.05 | 3.7 a 4.9 m |
| `largura` | Largura | 1.76 | 1.65 a 1.9 m |
| `cor` | Pintura | [0.42,0.055,0.03] | cor |
| `rodas` | Rodas | [0.5,0.5,0.51] | cor |

### Vaga pintada (`vaga-garagem`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 2.50 × 4.98 × 0.10 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 2.5 | 2.2 a 3.8 m |
| `comprimento` | Comprimento | 5 | 4.2 a 5.5 m |
| `numero` | Número (0 não pinta) | 1 | 0 a 99, inteiro |
| `cor` | Tinta | [0.72,0.71,0.68] | cor |
| `batente` | Batente das rodas | true | true ou false |
| `entrada` | Número no chão da entrada, fora da vaga | false | true ou false |
| `placa` | Número também na parede do fundo | false | true ou false |

### Pilar (`pilar`)

Apoio: chão; posição: centro; tamanho padrão: 0.35 × 0.50 × 2.60 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 0.35 | 0.2 a 0.8 m |
| `profundidade` | Profundidade | 0.5 | 0.2 a 1.2 m |
| `altura` | Altura | 2.6 | 2.2 a 3.5 m |
| `cor` | Concreto | [0.5,0.49,0.47] | cor |
| `faixa` | Faixa | [0.72,0.42,0.03] | cor |
| `protecao` | Faixa de proteção | true | true ou false |

### Portão automático (`portao-garagem`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 4.00 × 0.24 × 2.30 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 4 | 2.4 a 5.5 m |
| `altura` | Altura | 2.3 | 2 a 2.8 m |
| `cor` | Pintura | [0.2,0.21,0.22] | cor |

### Porta de elevador (`porta-elevador`)

Apoio: chão; posição: meio da borda de trás; tamanho padrão: 1.30 × 0.06 × 2.20 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura da porta | 0.9 | 0.8 a 1.2 m |
| `altura` | Altura da porta | 2.1 | 2 a 2.3 m |
| `metal` | Metal | [0.55,0.55,0.55] | cor |

### Carregador de carro elétrico (`carregador-carro`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.29 × 0.19 × 0.70 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Caixa | [0.78,0.76,0.72] | cor |
| `sinal` | Luz de sinal | [0.06,0.5,0.2] | cor |
| `cabo` | Cabo | [0.024,0.024,0.027] | cor |

### Extintor (`extintor`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.24 × 0.20 × 0.96 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | [0.5,0.02,0.015] | cor |

### Câmera de segurança (`camera-seguranca`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 0.09 × 0.26 × 0.17 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `cor` | Cor | [0.78,0.76,0.72] | cor |

### Faixa pintada na parede (`faixa-parede`)

Apoio: parede; posição: meio da borda de trás; tamanho padrão: 3.00 × 0.00 × 0.35 m.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `largura` | Largura | 3 | 0.2 a 20 m |
| `altura` | Altura | 0.35 | 0.05 a 1.5 m |
| `cor` | Tinta | petroleo | cor |

### Luminária linear (`luminaria-linear`)

Apoio: teto; posição: centro; tamanho padrão: 0.11 × 1.25 × 0.08 m; acende.

| Ajuste | O que é | Padrão | Aceita |
| --- | --- | --- | --- |
| `comprimento` | Comprimento | 1.25 | 0.6 a 2.4 m |
| `cor` | Corpo | [0.6,0.6,0.59] | cor |

## Cores

Nomes aceitos em qualquer ajuste de cor. Também vale `[r, g, b]` de 0 a 1, em espaço linear.

`white`, `wall`, `sage`, `ceil`, `oak`, `walnut`, `lightOak`, `sheet`, `duvet`, `linen`, `charcoal`, `black`, `terracotta`, `mustard`, `steel`, `brass`, `vinho`, `marinho`, `areia`, `mata`, `ocre`, `grafite`, `gelo`, `ameixa`, `petroleo`, `tijolo`

## Materiais

`wall`, `ceil`, `floor`, `wood`, `paint`, `matte`, `cotton`, `duvet`, `curtain`, `knit`, `rug`, `uphol`, `metal`, `plastic`, `gloss`, `leaf`, `soil`, `art1`, `art2`, `screen`, `tv`, `mirror`, `shade`, `bulb`, `panel`, `spot`, `stone`, `concrete`, `tileFloor`, `tileDeck`, `tileWall`, `subway`, `louca`, `shell`, `inox`, `towel`, `art3`, `art4`, `black`, `borracha`, `pintura`, `cromo`, `couro`, `toalhaBarra`, `inoxSemipolido`, `modelo`, `escovado`, `pisoBorracha`, `pisoGaragem`, `vidroCurvo`
