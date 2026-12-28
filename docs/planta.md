# O arquivo de planta

Cada imóvel é um arquivo em `plantas/`. Paredes, portas, colisão, luzes, reflexos, botões e móveis saem dele; não há código por imóvel. Os exemplos são `modelo.json` (pequeno, para copiar), `estudio.json` e `apartamento.json`.

Para abrir uma planta, use `?planta=nome` no endereço, por exemplo http://localhost:5173/?planta=estudio. Sem isso, abre o apartamento.

## Criar um imóvel

1. Copie `plantas/modelo.json` com outro nome e troque o `id` para o mesmo nome do arquivo.
2. Edite e recarregue a página. Sem a luz calculada, o imóvel abre com uma **luz provisória**, igual no cômodo todo, boa para posicionar as coisas.
3. Se houver erro, a tela diz qual peça ou cômodo está errado e o que é aceito. `npm run conferir -- nome` diz o mesmo no terminal e também avisa de móvel atravessado, porta tapada e cômodo sem acesso.
4. Quando estiver pronto, rode `node tools/bake.mjs nome` para calcular a luz (`node tools/bake.mjs nome 0.1` faz um rascunho em cerca de um minuto).

Mudou a planta depois do cálculo? Se só mudou a posição ou a cor de algo, a página continua com a luz antiga e avisa na tela inicial. Se mudou o tamanho ou a quantidade de peças, ela volta para a provisória. Nos dois casos, basta calcular de novo.

## Medidas e direções

- Tudo em metros, e ângulos em graus. Vista de cima, `x` cresce para o **leste** e `z` cresce para o **sul**.
- Giro: 0 olha para o sul, 90 para o leste, 180 para o norte e 270 para o oeste.
- Cores: um nome da paleta (no fim do [catálogo](catalogo.md#cores)) ou `[r, g, b]` de 0 a 1 em espaço linear, que é mais escuro que o do CSS: o cinza médio da tela é 0.21, não 0.5.
- Acabamento: `{ "mat": "floor", "cor": "oak", "pontos": 80 }`. `mat` é um [material](catalogo.md#materiais); `pontos` é a quantidade de pontos de luz por metro (mais pontos, sombras mais nítidas e arquivo maior).

## Partes do arquivo

| Chave | O que é |
| --- | --- |
| `versao`, `id`, `nome`, `tipo` | `versao` é sempre 1; `tipo` entra no texto "para andar pelo…" |
| `parede` | espessura das paredes, 0.15 se omitida |
| `sol` | direção para onde está o sol, `[x, y, z]` |
| `alturaDaRua` | metros da rua ao piso, de 0 a 60, para a paisagem. Sem ela, a vista é a de um 6º ou 7º andar. `?altura=41` no endereço da página experimenta outra |
| `inicio` | onde a visita começa: `em`, `giro` e `inclina` (negativo olha para baixo) |
| `circuitos` | conjuntos de luzes que acendem juntos, na ordem dos botões |
| `acesas`, `noite` | circuitos acesos ao entrar, e os que acendem quando anoitece |
| `comodos` | os cômodos e o que há neles |
| `aberturas` | portas e janelas |

### Cômodos

Cada um é um retângulo: `x: [menor, maior]`, `z: [menor, maior]` e `altura`. Entre dois cômodos vizinhos, deixe a espessura da parede.

- `piso`, `teto` e `paredes`: acabamentos. Em `paredes`, cada lado é `{ "lado": "norte", "cor": "sage" }`, e `trechos` divide a parede em mais de um acabamento.
- `externo: "leste"`: área aberta, como varanda, que olha para esse lado. Ponha uma peça `guarda-corpo` nesse lado.
- `rodape` e `moldura`: use `false` para não ter. `rodape` também aceita os trechos escritos à mão, `[lado, começo, fim]`.
- `interruptores`: `{ "lado", "em", "circuito" }`. Sem `circuito`, é uma tomada; `y` muda a altura.
- `itens`: as peças. Veja [a biblioteca de móveis](moveis.md).
- Só para ajuste fino: `pontos` (padrão do cômodo), `sonda` (de onde se calcula o reflexo), `luzes` (quais circuitos o cômodo guarda, no máximo 7 e uma TV) e `ordem`.

`ordem` e `semente` existem para o apartamento continuar usando a luz já calculada. Numa planta nova, não precisa deles.

### Aberturas

Declare no cômodo interno: `{ "id", "tipo", "comodo", "lado", "de", "ate", "altura" }`. `de` e `ate` são as posições ao longo da parede.

| Tipo | O que desenha |
| --- | --- |
| `porta` | porta aberta para dentro do cômodo. `folha`: `{ "dobradica": "inicio" ou "fim", "cor" }`, ou `false` para não ter |
| `vao` | passagem sem porta |
| `entrada` | porta de entrada, fechada |
| `janela` | duas folhas de correr; precisa de `peitoril` |
| `porta-vidro` | quatro folhas de correr, com as do meio abertas |

## Limites

- Cômodos retangulares e um andar só. Um cômodo em L pode ser feito com dois retângulos e um `vao`.
- Cada cômodo guarda até 7 circuitos de luz e uma TV. Se houver mais, ficam os mais próximos.
- Peças com espelho ou vidro só giram de 90 em 90 graus.
- A paisagem lá fora é a mesma em todas as fachadas. Só a altura muda, com `alturaDaRua`.
