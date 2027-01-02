# Fotorrealismo: contrato e metas

**Objetivo:** quem entra em um cômodo pelo celular ou pelo computador deve reconhecer materiais, distância e luz como em uma foto, sem perder fluidez.

Junta as issues #10 (paisagem), #11 (brancos e exposição), #12 (madeira, tecidos, vidro e plantas), #13 (garagem, academia e salão) e #14 (vistas iniciais). A linha de base no Apple M1 vem da #22.

## Metas de verificação

`node tools/conferir-imagem.mjs --base <cópia do original>` testa as automáticas em um navegador de verdade. `--fotos <pasta>` fotografa as poses fixas nos três horários, para as metas de olhar: compare sempre a mesma pose, antes e depois.

| Meta | Cumprida quando | Prova |
| --- | --- | --- |
| F1 Abre | as seis plantas abrem na Alta e na Mínima, nos três horários, sem erro na página | conferidor |
| F2 Brancos | até 0,5% da cama e da sala estourados ao sol | conferidor |
| F3 Exposição | parada, varia até 2%, inclusive com a TV ligada; ao sair e voltar à varanda, retorna ao mesmo valor; os três horários continuam diferentes | conferidor |
| F4 Medidas | nos imóveis que compartilham peças, a colisão é idêntica e nenhum móvel muda mais de 3 cm (plantas, 12 cm) | conferidor |
| F5 Peso | triângulos, atlas de luz e download até 15% acima (garagem e academia, até 60% mais triângulos) | conferidor |
| F6 Desempenho | no mínimo 30 FPS (até 33,3 ms por quadro) na Média, em janela de 1920×1080, em um Apple M1; com `--base`, a comparação com o original é só informativa | conferidor, com o computador livre |
| F7 Luz | a luz calculada é desta geometria, na qualidade final | conferidor |
| F8 Chegada | o modelo abre com sofá e janela à vista | conferidor |
| F9 Sol real | a posição do sol fica a até 0,05 grau da referência em nove datas e horas; cada hora usa o seu sol e a tela inicial diz data e limites | conferidor |
| F10 Shaders | o Direct3D do Chrome no Windows aceita todos os programas, na Alta e na Mínima; em outros sistemas, só a busca por `sign()` junto de inteiro sem ponto no mesmo `vec` | conferidor, de preferência no Windows |
| O1 Paisagem | da varanda se distinguem copas próximas, prédios no meio e horizonte; fachadas vizinhas não se repetem no centro do quadro; caixilhos legíveis contra o céu; à noite as luzes não piscam ao girar | olhar: varanda, varanda-lado, sala-varanda, 3 horários |
| O2 Tecido e sombra | dobras do edredom visíveis ao sol; tapete e manta distinguíveis do piso; pés de cadeira com sombra de contato, sem halo preto; banheiro apagado com orientação possível | olhar: cama, cama-perto, sofa, jantar, box com `--luzes nenhuma` |
| O3 Madeira | portas vizinhas não repetem o mesmo nó na mesma posição; o veio segue a direção em que a peça seria fabricada | olhar: cozinha, jantar, cama, estudio/cozinha |
| O4 Maciez | almofadas e manta assimétricas, com queda natural e sem atravessar assento ou colchão | olhar: cama-perto, sofa |
| O5 Vidro e metal | no box, de dois ângulos, o vidro se percebe sem esconder os frascos nem duplicar o fundo; o contorno não domina; a torneira tem volume | olhar: box, box-lado, pia |
| O6 Plantas e livros | plantas vizinhas distinguíveis; lombadas variadas em altura, inclinação e cor | olhar: varanda-lado, sala, estante, lazer/estar |
| O7 Garagem | carros com vidro, faróis, pneus e aros convincentes; quatro pneus no chão; silhuetas diferentes; pilar e luminária sem se atravessar; numeração e vagas legíveis | olhar: garagem inteira |
| O8 Academia | a chegada mostra cardio e força sem cortar o painel da esteira principal; aço, borracha e estofado se distinguem | olhar: academia inteira |
| O9 Salão | sem ler o título, não se confunde com a sala do apartamento: mesa comprida, pendentes e varanda no quadro | olhar: lazer/chegada e apartamento/sala |
| O10 Estúdio | a chegada separa cama, estar e cozinha, sem o abajur alinhado à mesa e à janela | olhar: estudio/chegada |

## Donos

Cada arquivo tem um dono só. Quem precisa de algo em arquivo alheio pede no relatório.

| Parte | Issues | Arquivos |
| --- | --- | --- |
| A. Paisagem | #10 | `src/paisagem.js` |
| B. Luz da imagem | #11 e o vidro da #12 | `src/shaders.js`, `src/renderer.js` e, em `src/main.js`, só a linha da exposição em `advance` |
| C. Materiais e móveis | #12 | `src/textures.js`, `src/materials.js`, `src/geometry.js`, `src/parts.js`, `src/casca.js` e, em `src/moveis/`: `banheiro`, `cozinha`, `decoracao`, `escritorio`, `jantar`, `luzes`, `quarto`, `sala`, `varanda` |
| D. Áreas comuns | #13 | `src/moveis/garagem.js`, `src/moveis/academia.js`, `plantas/garagem.json`, `plantas/academia.json`, `plantas/lazer.json` |
| Integração | #14 | `plantas/estudio.json`, `plantas/modelo.json`, `src/quality.js`, `index.html`, `tools/`, `assets/luz/`, `docs/`, `fotos/` |

`plantas/apartamento.json` não muda.

## Contrato entre as partes

- **Paisagem:** `src/paisagem.js` exporta `PANO_FS(Q, semente)`, `SKY_FS(momentos)`, `sementeDe(id)` e `alturaDoOlho(piso)`; `uAlt` é a altura do olho acima da rua, e 26 m é a referência quando a altura do piso não foi especificada. O panorama é desenhado uma vez por horário (`uMode` = dia, entardecer, noite) em `Q.pano` pontos; `Q.pano[0] <= 1280` é o perfil econômico. `SKY_FS` roda a cada quadro e precisa ser barato. `uSkyK` e `enc()` já cuidam da exposição: a paisagem devolve luz linear, com o céu de dia perto de 1 e as luzes da noite abaixo de 1. A cidade usa um plano a 180 m e as copas próximas usam outro a 42 m. As projeções ocupam faixas distintas do panorama para não misturar profundidades nas fachadas. O modo `solReal` usa a direção do sol da planta durante o dia. Os horários ilustrativos usam direções predefinidas. De dia e à tarde o céu vem de foto (`assets/texturas/ceu-<horario>.webp`, preparada por `tools/preparar-ceu.mjs`), com o sol à direita e fora do quadro, espelhada quando o sol de verdade está à esquerda; sem a foto, e à noite, vale a fórmula.
- **`shaders.js`** continua exportando `NOISE` e `OUTPUT` com os mesmos nomes e uniforms (`uExp`, `uRaw`, `enc`, `dec`). A exposição escreve em `R.exposure` e lê `R.avgLum`.
- **Materiais:** índices nunca mudam de ordem; novo material só no fim da lista. Já existem para os carros e a academia: `borracha`, `pintura`, `cromo` e `couro`. O tom médio de cada camada de textura é 1× a tinta: a luz calculada só enxerga a tinta.
- **Geometria:** a luz calculada depende da quantidade, da ordem e do tamanho dos retângulos (`patches`). Mudar só `UV` não a invalida. Toda variação sai de `b.rnd()` ou da semente da peça, nunca de `Math.random()`: a mesma planta dá sempre a mesma casa.
- **Peças:** nomes, ajustes, padrões e `ocupa` não mudam. Ajuste novo é opcional e tem padrão que não altera plantas existentes.

## Resultado da primeira entrega (27/12/2026)

- F1 a F5, F7 e F8 passam.
- F6: o limite absoluto tem folga (pior quadro na Alta a 1080p: 12,3 ms, para um teto de 16,7). A comparação com o original oscila de uma medição para outra: no apartamento, a soma das poses foi de -6% a +14%, e parte das rodadas passou dos 8%. Uma medição que alterna antes e depois quadro a quadro deu cerca de +1% na Alta e de +7% a +8% na Mínima. Para decidir de novo, meça com a máquina livre e mais de uma vez.
- Falta conferir em celular de verdade, em outros navegadores e em um Apple M1.

## Correções de 28/12/2026

- Sombra da manta serrilhada na Mínima: o sol passou de 1 para 5 amostras (`src/quality.js`).
- Ponto claro no canto do teto do salão: era sol vazando no encontro da parede com o teto (`src/shaders.js`).
- Almofadas soltas afundadas no assento no salão, no modelo e no `sol-real`: subiram 2 cm nas plantas.
- Luminária do estúdio encostada na janela: andou 15 cm. O F4 acusa essa mudança, que é intencional.
- Almofadas soltas (#56): agora assentam no sofá e recostam no encosto, e o F4 acusa de 6 a 12 cm no apartamento, no estúdio e no modelo em relação à versão anterior. É intencional; a colisão não mudou, e `node tools/conferir-tecidos.mjs` confere o contato.
- Sombra em dentes sob o sedã (#60): o carro era aberto por baixo e o cálculo descartava pontos do piso; o fundo foi fechado (`src/moveis/garagem.js`).
- Pontos escuros nas molduras da porta branca e tracejado no rodapé do salão (#60): a leitura da luz saía do triângulo na borda (`src/shaders.js`).
- Halo escuro em volta dos pés finos (#60): a sombra de contato do piso alcançava 5,5 cm e parecia mancha. Agora cai mais depressa e para em 4,5 cm, com o centro um pouco mais forte (`_contato`, em `src/renderer.js`, e `CON_BLUR`, em `src/shaders.js`). Vale para todos os imóveis e níveis.
- Vão acima dos pneus (#60): o miolo do carro era mais baixo que o arco da roda e deixava ver o outro lado. Ele agora passa do arco (`src/moveis/garagem.js`). A faixa clara no piso, atrás da roda dianteira do sedã, é luz que passa entre o pneu e o arco: uma referência em Cycles com a mesma malha mostra a mesma faixa.
- Risco de sol no rodapé do estúdio (#60): a amostra do sol agora se afasta das paredes nos dois sentidos (`src/shaders.js`).
- Pontos claros junto ao rejunte do box (#60): o chanfro das peças era menor que o filtro e refletia a lâmpada em pixels soltos. O que não cabe no pixel agora vira aspereza (`src/shaders.js`).
- Pontos soltos no batente das portas (#60): batente, moldura e a parede de trás terminavam na mesma linha, e a parede aparecia em alguns pixels. Um filete de 3 mm cobre a emenda, e a travessa da moldura ganhou a face de baixo (`casing`, em `src/parts.js`).
- Cintilação do detalhe fino ao girar (#66): os quadros anteriores se somam ao atual (TAA), e uma nitidez adaptativa (CAS) compensa o borrão. Vale na Alta, na Média e na Baixa (`taa` em `src/quality.js`); a Mínima segue só com MSAA. O histórico recomeça em salto de cômodo, zoom brusco, mudança de tamanho, de cores, de sol ou de paisagem; enquanto a luz muda, o quadro novo pesa mais. No espelho, o movimento é o da cena refletida. Como medir: [taa-66.md](taa-66.md).
- Fachos, temperatura de cor e cenas do apartamento (#61): em [luminarias.md](luminarias.md).
- Encosto da cadeira de escritório rasgado: as pregas do tecido eram maiores que a espessura dele e o pano se dobrava sobre si mesmo. O encosto ficou sem pregas (`src/moveis/escritorio.js`).
- Ponto preto na tampa do vaso sanitário: a superfície terminava em um furo de 2 mm de raio (`src/moveis/banheiro.js`).
- Copas da vista: vêm de árvores 3D reais, e os prédios ganharam escorridos e pintura de idades diferentes (`src/paisagem.js`).
- Garagem e academia: pisos com fotos de concreto e borracha, tubulação, placa de saída, espaldar e relógio. Os carros têm vidro com película e interior modelado. O vidro curvo é desenhado por cima do resto (`vidroCurvo`, em `src/materials.js`) e não entra no cálculo da luz.

## Exposição e sol (02/01/2027, #102 e #103)

- O sol do dia e o da tarde ficaram três vezes mais fortes, no direto e na luz rebatida (`sol`, em `src/main.js`). No piso da varanda, o sol direto soma 3,6 vezes a luz que chega à sombra; antes, 1,5. A luz calculada não mudou.
- A exposição sobe de dia e menos à noite (`alvoExposicao`, em `src/main.js`), e a curva chega ao branco (`POST_FS`, em `src/shaders.js`). A mediana de L* de seis poses internas de dia passou de 44 a 49 para 61 a 65.
- Os cantos escurecem 8% no máximo, em vez de 32%, e nada no modo de fotografia (`VINHETA`, em `src/renderer.js`).
- F1 a F10 passam. Em uma RTX 4070 SUPER, o custo por quadro ficou igual. Falta medir em um Apple M1.
