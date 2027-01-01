# A visita: apartamento, prédio e bairro

Página em `visita/` que junta o imóvel navegável ao que ajuda a vender: o prédio, o bairro e o contato com o corretor. É um protótipo para testar com clientes.

**Objetivo:** em poucos minutos, no celular, o comprador anda pelo apartamento, vê o que há no prédio, descobre a distância a pé do que importa para ele e manda ao corretor uma mensagem que já diz o que interessou.

## Metas de verificação

Uma meta só está cumprida com a prova ao lado. `node tools/conferir-visita.mjs` testa as automáticas em um navegador de verdade; as de olhar exigem abrir as imagens de `--fotos`.

| Meta | Cumprida quando | Prova |
| --- | --- | --- |
| V1 Abre | as três abas abrem sem erro na página e nada é pedido a outro site | conferidor |
| V2 Apartamento | cada destino tem caminho livre desde a entrada, inclusive em retrato. A planta leva ao mesmo destino dos atalhos, com orientação prevista e troca imediata ao reduzir movimento | conferidor |
| V3 Prédio | cada área tem ficha dizendo o que será entregue e o que é ilustrativo; toda área com 3D abre navegável e amplia; + e − andam um passo a partir do valor mostrado; o andar escolhido muda a vista da varanda nos três horários, e a página diz que ela é ilustrativa | conferidor |
| V4 Dados do bairro | toda rota sai do endereço, chega ao lugar, segue ruas (90% do trajeto a até 25 m de uma), bate com a distância mostrada (até 3% ou 15 m) e termina no ponto que vai para o Google (até 3 m) | conferidor |
| V5 Bairro | filtrar e escolher qualquer lugar mostra distância, minutos e links do Google Maps com as coordenadas certas | conferidor |
| V6 Contato | o que a pessoa marcou aparece na mensagem; nada é enviado sem ela abrir o WhatsApp | conferidor |
| V7 Celular | em 375 × 812 nada passa da largura e todo botão visível tem 40 px ou mais de altura, também dentro do 3D e com as fichas abertas | conferidor |
| V8 Desempenho | o 3D para de desenhar quando a aba dele não está à vista; o motor (`src/`, fora a biblioteca de peças) não tem mudança pendente | conferidor |
| V9 Honestidade | crédito do OpenStreetMap, aviso de demonstração e "tempo aproximado" estão visíveis | conferidor |
| V10 Sem regressão | nenhuma planta tem erro e a luz do apartamento continua em dia | conferidor |
| V11 Aparência | nada cortado, sobreposto ou ilegível; o mapa e o prédio se entendem sem explicação | olhar as fotos |
| V12 Uso real | sem instruções, dá para ir de "entrar" até a mensagem pronta, no computador e no celular | validador usa a página |
| V13 Chegada | em 320, 360, 390, 844 e 1366 px de largura a câmera chega na sala, em chão livre e a mais de 20 cm de qualquer obstáculo; arrastar só vira a câmera e girar o aparelho não a move. Assento, luz natural e passagem à vista: olhar `fotos/visita-chegada-*.jpg` | conferidor e fotos |
| V14 Cores | cada opção muda a imagem sem recarregar o 3D nem mover a câmera, dá o mesmo resultado que montar a planta com aquelas cores e volta à original; a escolha sobrevive a recarregar e entra na mensagem | conferidor |

## Partes e donos

Cada arquivo tem um dono só. Quem precisa de mudança em arquivo alheio pede ao integrador.

| Parte | Arquivos | Papel |
| --- | --- | --- |
| Base | `visita/index.html`, `visita.css`, `visita.js`, `tour.js`, `server.mjs`, este documento, conferidor | integrador |
| Apartamento e contato | `visita/apartamento.js`, `apartamento.css`, `contato.js`, `contato.css`, `apartamento.json` | implementador |
| Prédio | `visita/predio.js`, `predio.css`, `apartamento-predio.json`, `plantas/lazer.json`, `plantas/academia.json`, `plantas/garagem.json` | implementador |
| Bairro | `visita/bairro.js`, `bairro.css`, `tools/bairro.mjs`, `apartamento-bairro.json` (gerado) | implementador |

## Contrato

Cada aba é um módulo que exporta `montar(el, ctx)` e devolve `{ abrir(alvo), fechar() }`. `montar` recebe a `<section>` vazia da aba; `abrir` roda sempre que ela aparece e `fechar` quando some. `contato.js` tem o mesmo formato e recebe um `<dialog>`.

`ctx`:

- `imovel`, `predio`, `bairro`: conteúdo de `<id>.json`, `<id>-predio.json` e `<id>-bairro.json`.
- `estado`: `{ andar, interesses: [área], rotina: [lugar], comodos: [cômodo visitado], acabamentos: { grupo: opção } }`. Leia direto; para mudar, `mudar({ campo: valor })`. `aoMudar(fn)` avisa depois de cada mudança.
- `ir(aba, alvo)`: troca de aba. `contato()`: abre a mensagem.
- `alturaDoPiso(andar)`: metros da rua ao piso, estimados (8 m no 1º andar e 3 m por andar).
- `minutos(metros)`: tempo a pé a 80 m por minuto, no mínimo 1.
- `criarTour(el, planta)` (de `tour.js`): põe o 3D dentro de `el`. Aceita `{ aoSair, altura, cores, passeio }` como terceiro parâmetro: `aoSair` é chamada no Esc e `altura` são os metros do piso à rua, para a paisagem, e `cores`, as trocas de cor. Devolve `{ pronto, pintar(trocas), irPara({ em, giro, inclina }), focar(), vista(metros), pausar(sim), reservar(esquerda, direita), fechar(), casa }`. `vista` troca a altura da paisagem com o 3D aberto; `null` volta à da planta. `reservar` diz quantos pixels do alto do 3D a aba cobre de cada lado; o analógico e o zoom ficam abaixo disso.

Dados viram texto com `textContent`, nunca com `innerHTML`: nomes de lugares vêm de fora.

### Marcas que o conferidor procura

| Onde | Marca |
| --- | --- |
| Base | `[data-aba=apartamento\|predio\|bairro]`, `[data-painel=…]`, `[data-contato]` |
| Apartamento | `[data-comodo=<id>]`; o 3D fica no `iframe` do painel |
| Prédio | `[data-area=<id>]` seleciona; `[data-ficha]` é a ficha; `[data-interesse=<id>]` marca (`aria-pressed`); `[data-tres-d=<id>]` abre o 3D; `[data-fechar-3d]` fecha; `[data-ampliar]` amplia e reduz; `[data-andar]` é um `input` com o andar |
| Bairro | `[data-tipo=<tipo>]` filtra (`aria-pressed`); `[data-lugar=<id>]` na lista; `[data-ficha]`; `[data-rotina=<id>]` marca (`aria-pressed`); `a[data-google=rota]` e `a[data-google=rua]` |
| Contato | `textarea#mensagem`, `a#enviar` |

### Dados

- `<id>.json`: `nome`, `endereco`, `aviso`, `planta`, `telefone` (vazio no protótipo), `resumo` (lista de `{ rotulo, valor }`), `comodos` (lista de `{ id, nome, comodo, em, giro, inclina }`, em que `comodo` é o id na planta). `retrato` é opcional: outro `{ em, giro, inclina }`, usado quando a tela está em pé.
- `acabamentos`, em `<id>.json`, é opcional: lista de `{ id, nome, opcoes: [{ id, nome, amostra, trocas? }] }`. `amostra` é a cor do botão, em CSS. A primeira opção é a da planta e não tem `trocas`. Nas outras, `trocas` diz o que muda na planta: `{ "comodos.sala.paredes.sul.cor": [r, g, b] }`, com o caminho até o valor; em listas, use o `id` ou o `lado` do elemento. Só cores: material, medida ou peça diferente muda a luz, e a troca para com erro.
- `pontos` em `<id>.json` é uma lista opcional de `{ nome, em: [x, y, z], material, referencia, entrega, grupo? }`. Use metros no sistema da planta e posicione cada ponto na face visível. Os valores de `entrega` são Incluído, Opcional e Ilustrativo. O campo `grupo` vincula a ficha à cor escolhida em `acabamentos`.
- `<id>-predio.json`: `andares`, `areas` (lista de `{ id, nome, piso, texto, entrega: [], ilustrativo: [], planta?, entrada? }`; `entrada` é `{ em, giro }`).
- `<id>-bairro.json`: gerado por `tools/bairro.mjs`. Metros a partir do endereço, `x` para o leste e `z` para o sul. `lat` e `lon` são o fim da rota, não o centro do terreno. `lugares`: `{ id, tipo, nome, lat, lon, em, metros, rota, horario?, site?, fone?, rede? }`.

### Chegada na sala

Em 27/12/2026 a vista de chegada passou de (1,95; 3,6), virada para a porta, para (−1,35; 4,0), virada para o sofá e a varanda. Entre dez enquadramentos em pé e oito deitados, este mostra assento, luz natural e a passagem para a varanda em 320, 360, 390, 844 e 1366 px. A altura de 1,50 m quase não mudou o quadro, então ficou a de andar, 1,62 m.

Em 29/12/2026, a V13 passou a testar as cinco larguras. A câmera fica a 65 cm do obstáculo mais próximo, e o corte próximo é de 4 cm. Nas fotos, sofá, janela e varanda aparecem em todas. Em 320 e 360 px, os botões cobrem parte do sofá, mas ele ainda se reconhece.

#### Teste de cinco segundos (falta fazer)

Versão A é a antiga: `em` (1,95; 3,6), giro 318,7, inclinação −8,8. Versão B é a atual.

1. Chame pessoas que nunca viram a visita. Cada uma vê **uma** versão só, no celular em pé ou no computador; alterne A e B.
2. Mostre a imagem por cinco segundos, sem explicar nada, e esconda.
3. Pergunte, nesta ordem: "O que você viu?", "Que ambientes eram?", "Dava para ir para algum outro lugar? Qual?". Não diga a palavra varanda.
4. Anote sem dados pessoais. Vale "sim" só para o que a pessoa disse sozinha.

| Pessoa | Tela | Versão | Citou a sala | Citou a varanda | Outros ambientes citados |
| --- | --- | --- | --- | --- | --- |

### Cores do piso e das paredes

Decidido em 29/12/2026: as opções usam a **luz aproximada**, que é a já calculada para as cores originais. Só a luz que rebate na superfície trocada fica com o tom antigo.

A comparação foi com um cálculo completo de cada opção, em três vistas (sala, cozinha e quarto), de dia e à noite, na Alta. A diferença é a média do ΔE (CIE76) na imagem, em que 1 mal se percebe.

| Opção | Diferença média | 95% da imagem até |
| --- | --- | --- |
| Piso nogueira | 0,7 a 1,4 | 3,5 |
| Paredes brancas | 0,6 a 0,7 | 1,8 |
| Paredes sálvia | 0,6 a 0,9 | 2,1 |

O maior erro é no piso escuro: o ambiente fica um pouco mais claro do que deveria. Calcular a luz de cada combinação custaria mais uma pasta como `assets/luz/apartamento/` para cada uma das cinco novas, e um download a cada troca. Refaça a comparação se entrar uma cor muito mais escura ou saturada. As combinações de piso e parede novos não foram comparadas.

A troca leva de 12 a 22 ms em um Apple M1, e o tempo por quadro não muda. Falta medir em um celular. Trocar o sofá fica para uma segunda etapa.

### Vista por andar

A paisagem sobe e desce com o andar marcado em Prédio: do 1º se veem troncos e copas na altura dos olhos; do 12º, telhados e ruas. Sem andar, ela fica a 26 m, como antes. Prédios, copas e ruas são os mesmos em todos os andares, só muda de onde se olha. É ilustrativa: uma vista fiel ao endereço pediria fotos ou o volume dos prédios vizinhos. O panorama só é redesenhado quando o andar muda, então o custo por quadro não muda. Falta medir a troca de andar em um celular mais fraco (#22).

### Visual

Cores e medidas são variáveis em `visita.css`. A paleta vem do apartamento: verde da cozinha, terracota da poltrona, madeira do piso. Fonte do sistema, frases em caixa normal, sem emoji. `.dividido` tem um `.palco` (o que se explora) e uma `.lateral` (o que se lê); no celular um fica sobre o outro. Animação some com `prefers-reduced-motion`.


### Acabamentos e medidas

Em **Acabamentos**, abra uma ficha com toque, clique, Espaço ou Enter. Fechar devolve o foco ao marcador. Em **Medir**, marque A e B sobre superfícies do imóvel. Arrastar gira a câmera. Use **Desfazer** para corrigir um ponto e **Cancelar** ou Esc para sair. A distância em linha reta é aproximada e pode atravessar móveis.

Rode `node tools/conferir-medidas.mjs` para verificar a oclusão, o céu e três segmentos da folha da porta da varanda. A referência usa os limites nominais da esquadria. O encaixe usa a geometria com os cantos arredondados e admite erro de até 2 cm por segmento.


### Orientação durante o passeio

A aba do apartamento ativa `passeio` em `criarTour`. A câmera fica a 1,60 m. Na planta ampliada, o controle de campo de visão vertical vai de 50° a 85° e inicia em 66°. Alterar esse valor volta o zoom a 1×.

`visita/mapa.js` desenha as zonas e caixas de colisão do imóvel com o norte para cima. A seta indica a posição e a direção do olhar. Os números identificam os ambientes e correspondem à lista de destinos. Escolher um número ou nome usa o mesmo enquadramento dos atalhos de cômodo. A câmera troca de lugar com a cena coberta. Com redução de movimento, a troca é imediata e a câmera não oscila a cada passo.

Para revisar o percurso, comece na entrada da planta, abra o mapa, escolha o banheiro e volte à sala. Repita em retrato e paisagem, com teclado e por toque. Interrompa o arraste abrindo o mapa, girando o aparelho e saindo da aba. Depois de cada interrupção, confira se a câmera parou. A V2 confere conectividade em grade de 5 cm, chão livre e enquadramentos.

### Galeria e links de vista

O botão Galeria usa as vistas de `plantas/fotografias/vistas.json`. O tour renderiza primeiro a foto escolhida, depois as demais. A proporção fica em 16:9 para conservar a composição entre telas. Em retrato, amplie e arraste para ver as laterais. Voltar ao 3D, ou Esc, restaura a câmera anterior, mesmo que a geração ainda esteja em andamento. Cada foto leva a exposição e o branco direto ao valor final (`casa.assentar()`) e espera três leituras novas do brilho, senão sairia com o brilho do cômodo anterior. O tempo em segundo plano não conta no limite de espera, e uma foto que falha não impede as outras.

O link contém `imovel`, `vista`, `andar` (número ou `padrao`), `hora` (nome do momento da planta) e, para cada escolha, `opcao.<grupo>`. Opções ausentes usam o acabamento original. A visita ignora o conjunto inteiro se algum identificador obrigatório faltar, estiver repetido ou não existir mais. Links antigos sem vista mantêm a navegação por aba. O link vale uma vez: depois de mostrar a vista, ou quando a pessoa muda o andar ou uma cor, `vista`, `andar`, `hora` e `opcao.*` saem do endereço. O andar e as cores do link não são guardados; só o que a própria pessoa escolher. Na mensagem já editada, a vista entra como um parágrafo próprio e troca a anterior, sem mexer no resto. O texto editável, os interesses no prédio e a rotina no bairro ficam fora do link.

- [Quarto no sétimo andar, ao entardecer, com piso nogueira](../visita/?imovel=apartamento&vista=quarto&andar=7&hora=Entardecer&opcao.piso=nogueira#apartamento)
- [Opção removida](../visita/?imovel=apartamento&vista=quarto&andar=7&hora=Entardecer&opcao.piso=removida#apartamento)
- [Link incompleto](../visita/?imovel=apartamento&vista=quarto)

Para verificar, execute `node tools/testar-links.mjs`, `node tools/conferir-galeria.mjs` e `node tools/conferir-visita.mjs` na raiz. A prova da galeria usa Chrome em qualidade Baixa, simula a cópia, limpa o armazenamento do perfil temporário e grava capturas em `evidencias-71/`. Nenhuma mensagem é enviada.
