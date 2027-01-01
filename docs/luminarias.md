# Luminárias, fachos e cenas · #61

Os embutidos do apartamento usam perfis IES (LM-63-2002) no cálculo offline. A tabela é normalizada para que mudar a direção ou a abertura do facho preserve o fluxo de uma fonte difusa equivalente.

## Perfis e procedência

Os quatro arquivos em `tools/ies/` são próprios do projeto, gerados por fórmula com `node tools/gerar-ies.mjs`. Não dependem de licença de terceiros. São perfis sintéticos de referência com 600 lm, sem medição de fabricante. A coluna central em candelas descreve os arquivos antes da normalização.

| Perfil | Facho (50%) | Campo (10%) | Intensidade no eixo |
| --- | ---: | ---: | ---: |
| `spot-24` | 24° | 44° | 3.026,945 cd |
| `spot-36` | 36° | 62° | 1.470,069 cd |
| `downlight-60` | 60° | 96° | 590,403 cd |
| `downlight-90` | 90° | 132° | 296,583 cd |

O leitor aceita fotometria tipo C axialmente simétrica, com um plano horizontal em 0° e `TILT=NONE`. A inclinação vem da planta. O cálculo rejeita tabelas incompletas, intensidades negativas e distribuições sem fluxo útil abaixo da luminária.

## 21 fontes do apartamento

Força e brilho são multiplicadores do motor para luz lançada e emissor visível, respectivamente. A câmera trata 4000 K como branco. Uma cor explícita em `cor` tem prioridade sobre `kelvin`. As TVs usam a cor e a intensidade variáveis da tela. Todas as fontes sem IES são modelos geométricos próprios.

| Circuito | Fonte e direção | Perfil | Temperatura | Força | Brilho |
| --- | --- | --- | ---: | ---: | ---: |
| `teto` | Plafon do quarto | Disco difuso | 3000 K | 30 | 3,2 |
| `abajures` | Abajures esquerdo e direito | Esferas com cúpula | 2700 K | 0,42 | 1,15 |
| `mesa` | Luminária da escrivaninha | Disco difuso inclinado | 3500 K | 26 | 7 |
| `tv` | TV do quarto | Retângulo | variável | variável | variável |
| `sala` | Embutidos 1 e 2 ao norte, mira de 30° | `spot-36` | 3000 K | 125 | 7 |
| `sala` | Embutidos 3 e 4 ao sul, mira de 25° | `spot-36` | 3000 K | 125 | 7 |
| `sala` | Embutido 5 com giro de 131° e mira de 30° | `spot-36` | 3000 K | 125 | 7 |
| `luminaria` | Luminária de piso | Esfera com cúpula | 2700 K | 1,05 | 1,15 |
| `jantar` | Dois pendentes sobre a mesa | Esferas | 2700 K | 0,75 | 9 |
| `cozinha` | Três embutidos verticais | `downlight-60` | 3500 K | 62 | 7 |
| `bancada` | Fita sob o armário superior | Faixa difusa | 4000 K | 34,1 | 7 |
| `banheiro` | Embutido central vertical | `downlight-90` | 3800 K | 24 | 4 |
| `banheiro` | Embutido vertical do box | `downlight-60` | 3800 K | 24 | 4 |
| `tv-sala` | TV da sala | Retângulo | variável | variável | variável |
| `varanda` | Embutido vertical | `downlight-60` | 3000 K | 70 | 7 |

A luz de trabalho da escrivaninha é mais neutra que as luzes de descanso do quarto. A cena Tarefa reúne mesa, plafon, sala, cozinha, bancada e banheiro. Descanso acende os dois abajures e a luminária de piso. Estar acrescenta os spots da sala e a varanda a Descanso. Jantar combina pendentes, bancada, luminária de piso e varanda.

## Conferência

`node tools/testar-luzes.mjs` compara as intensidades angulares dos IES com a fórmula e integra a tabela usada no cálculo. Verifica os ângulos de meia intensidade e de campo, a orientação dos embutidos, as faixas de temperatura, as camadas dos circuitos e as cenas.

O teste também lê a camada da fita no atlas da qualidade Média. Compara o canal verde no centro das faces do tampo com o teto e a parte inferior do gabinete. Exige pelo menos dez vezes mais luz no tampo. Na revisão de referência `c192b3b`, o menor valor no tampo foi 0,03296 e o maior nas faces de controle foi 0,00060. A medição inclui rebatimentos e cobre essas superfícies específicas.

`node tools/revisar-luzes.mjs` abre o Chrome em Média, 960 × 600, à noite. O roteiro clica nos botões, verifica se cada comando preserva os demais e compara os canais de luz lançada e emissão com o circuito solicitado. Gera folhas em `fotos/luzes/` com tudo apagado, circuitos isolados e cenas. Para refazer parte delas, passe nomes como em `node tools/revisar-luzes.mjs cozinha quarto escrivaninha`. A pose da escrivaninha complementa a vista da cama. A exposição acompanha a visita, portanto compare a distribuição da luz e a textura dos brancos, sem inferir lux a partir do JPEG.
