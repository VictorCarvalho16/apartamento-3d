# Uso de rede e escala

Quanto este projeto baixa, como ele se adapta a cada aparelho e o que esperar de um imóvel de 400 m². Medido em 22/12/2026; o que é estimativa está indicado.

## Antes e depois

O apartamento tem cerca de 68 m², com a varanda. "Entrar" é o que precisa chegar antes de o botão aparecer; o resto vem durante a visita.

| | Antes | Alta | Média | Baixa e Mínima |
| --- | --- | --- | --- | --- |
| Download para entrar | 39,9 MB | 9,3 MB | 6,0 MB | 3,5 MB |
| Download da casa toda | 39,9 MB | 20,2 MB | 13,5 MB | 7,5 MB |
| Espera para entrar a 10 Mbps | cerca de 32 s (conta) | 9,5 s | 6,3 s | 3,5 s |
| Segunda visita | 39,9 MB | quase zero | quase zero | quase zero |

- A Alta ficou visualmente igual à versão anterior: diferença média de 0,2 em 255 por ponto da imagem, em seis vistas.
- O código soma 0,1 MB, já comprimido. Móveis e texturas são gerados no navegador, menos a madeira, que vem de fotos e soma 0,23 MB em qualquer nível. Em 29/12/2026 as fotos de materiais e do céu já somam 4,0 MB, em qualquer nível, e chegam antes do botão Entrar: veja [a medição](#medição-de-29122026).

## Como funciona

- **Cache:** o nome de cada arquivo de luz contém um código do conteúdo, então o navegador o guarda por um ano. Os outros arquivos são reconferidos a cada visita e só baixam de novo se mudaram. Em outra hospedagem, configure o mesmo: `immutable` para os `.bin` de `assets/luz/` e `no-cache` para o resto.
- **Luz por cômodo:** `assets/luz/<planta>/` tem um arquivo por cômodo e por nível. Entram primeiro os cômodos que ocupam a tela, depois os vizinhos. Até um cômodo chegar, ele aparece com a luz média dele, e o detalhe surge em 0,7 s.
- **Menos pontos onde a luz varia pouco:** cada superfície usa só a resolução necessária. É o passo `npm run luz`, que leva 30 s e não recalcula a luz.
- **Teto de memória:** quando a luz passa do limite do nível, os cômodos fora de vista há mais de 4 s são soltos. Se o visitante volta, vêm do cache.
- **Falha de rede:** cada cômodo é tentado de novo sozinho, com aviso na tela depois de três falhas.
- **Economia de dados:** se o navegador pede economia, os vizinhos não são baixados antes da hora.

## Níveis de qualidade

O seletor fica na tela inicial e no botão Menu (ou Esc).

| Nível | Imagem até | Memória de vídeo | Tempo por quadro no M1 | O que muda |
| --- | --- | --- | --- | --- |
| Alta | 1920 × 1080 | 580 MB | 6 a 10 ms | tudo ligado |
| Média | 1600 × 900 | 333 MB | 5 a 7 ms | texturas de 512, espelho e sombra mais simples |
| Baixa | 1280 × 720 | 150 MB | 3 a 5 ms | luz com menos pontos, antialiasing 2x |
| Mínima | 960 × 540 | 99 MB | 2 a 3 ms | espelhos aproximados, sem relevo fino, sombra de borda dura |

Os tempos são de sete vistas em uma janela 4:3; para 60 FPS, o limite é 16,7 ms.

- **Automática** é o padrão. Ela mede o aparelho antes de baixar a luz e escolhe o nível. Se depois o aparelho não acompanhar nem com a resolução reduzida, desce um nível e lembra disso por um dia.
- **iPhone:** o Safari não informa a memória e diz 4 núcleos em qualquer modelo. Por isso a escolha começa na Média e quem decide é a medição.
- **Economia de bateria:** se a tela fica limitada a 30 quadros, a página percebe que reduzir a imagem não ajuda e mantém a nitidez.
- Ao escolher Alta manualmente, a resolução fica na escala de 100%, respeitando o limite de 1920 × 1080. A Automática, inclusive quando escolhe Alta, e os outros níveis ajustam a escala para tentar manter 60 FPS.
- Se faltar memória de vídeo, a página recarrega na Automática, um nível abaixo.
- Os ajustes de cada nível estão em `src/quality.js`.

## Medição de 29/12/2026

MacBook com M1 (8 núcleos, 16 GB), macOS 27.3, Chrome 159 sem janela, 1920 × 1080. Para repetir: `node tools/medir.mjs`.

| Imóvel | Automática escolhe | Entrar, sem limite de rede | Entrar a 10 Mbps | Baixado até Entrar | FPS na Alta | Quadros atrasados | GPU por quadro |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Apartamento | Alta | 1,6 s | 12,2 s | 13,3 MB | 60 | 0 de 2.401 | 9,3 ms |
| Estúdio | Alta | 1,2 s | 10,4 s | 11,3 MB | 60 | 0 de 2.401 | 9,3 ms |
| Academia | Alta | 0,9 s | 7,2 s | 7,6 MB | 60 | 0 de 2.401 | 9,5 ms |
| Garagem | Alta | 1,8 s | 6,5 s | 6,4 MB | 60 | 0 de 2.401 | 9,0 ms |
| Salão de festas | Alta | 1,3 s | 11,0 s | 12,0 MB | 60 | 0 de 2.401 | 9,2 ms |

- **O passeio** dura 40 s, passa por todos os cômodos com todas as luzes acesas e começa no botão Entrar, com o resto da luz ainda chegando a 10 Mbps.
- **A espera** é medida sem cache. "Sem limite de rede" é só o trabalho do aparelho. O download e a espera são na Alta, com o texto comprimido como no GitHub Pages.
- **Condições:** na bateria, sem economia de energia, com outros programas abertos (carga entre 5 e 37). Em uma rodada anterior, com a carga menor, a GPU ficou entre 7 e 9 ms; o apartamento passou parte do passeio em 90% da resolução e não atrasou nenhum quadro.
- **Com o computador disputado** a escolha muda: em um ensaio curto no estúdio, com o Steam e a indexação do macOS rodando (carga 21), a Automática escolheu a Média e a Alta caiu até metade da resolução.

## Apartamento em 01/01/2027

Apple M1 na tomada, sem economia de energia, macOS 27.3 e Chrome 159. Uma rodada de 40 s por configuração em janela de 1920 × 1080, com resolução adaptativa. A referência é `3155225`. Para repetir, use `node tools/medir.mjs apartamento --qualidade alta` e depois troque `alta` por `media`.

| Nível e versão | Entrada a 10 Mbps | Download inicial | FPS | Quadros acima de 25 ms | Pior quadro | Quadros na resolução máxima |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Alta anterior | 22,4 s | 23,1 MB | 19,5 | 267 de 782 | 617 ms | 2,4% |
| Alta otimizada | 16,2 s | 19,1 MB | 33,7 | 277 de 1.347 | 217 ms | 0% |
| Média anterior | 8,8 s | 8,0 MB | 59,5 | 13 de 2.381 | 50 ms | 6,4% |
| Média otimizada | 8,8 s | 8,0 MB | 59,8 | 6 de 2.391 | 100 ms | 1,6% |

A Automática escolheu Baixa em todas essas rodadas. Os dois níveis manuais chegaram a 960 × 540. A carga inicial da máquina na Alta variou de 4,0 para 7,1. A medição isolada da câmera inicial a 960 × 535 passou de cerca de 60 para 40 ms por quadro com a GPU sincronizada. A Alta ainda tem pausas perceptíveis. A meta F6 da Média passou nas 21 vistas, com máximo de 25,9 ms a 1600 × 900.

O atlas direcional da Alta passou de 9.248.474 para 5.181.130 bytes. O empacotador guarda a diferença vertical por canal antes do gzip. A descompressão recuperou os mesmos 26.214.400 bytes. Em três comparações a 800 × 450, com o estado da cena fixo, trocar o cálculo de horizonte pelo anterior produziu os mesmos pixels na sala de dia, no quarto à tarde e na sala à noite.

## Alta manual com resolução fixa em 01/01/2027

Para medir o apartamento, rode `node tools/medir.mjs apartamento --qualidade alta --segundos 40`. Compare rodadas com a mesma resolução interna ao longo do passeio. O teste F6 continua avaliando a Média com câmeras paradas.

Apple M1 na tomada, macOS 27.3, Chrome 159, 1920 × 1080 em todos os quadros. Na referência `3b81804`, o ensaio travou a escala em 1 antes de entrar. A nova versão mantém essa escala na Alta manual. Uma rodada por versão com todas as luzes ligadas.

| Versão | FPS | Quadros acima de 25 ms | Percentil 99 | Pior quadro |
| --- | ---: | ---: | ---: | ---: |
| Referência em escala fixa | 13,9 | 273 de 558 | 350 ms | 417 ms |
| Pré-passe de profundidade e programa difuso especializado | 15,5 | 294 de 619 | 317 ms | 383 ms |

A meta de 60 FPS exige 16,7 ms por quadro. O teste sincronizado com a GPU em três câmeras levou de 81 a 110 ms por quadro na versão nova. A leitura sincronizada força a conclusão de cada quadro, enquanto o passeio mede os intervalos entre callbacks do navegador.

O pré-passe grava a profundidade das superfícies opacas no próprio destino antes do cálculo dos materiais. A passagem difusa e a principal mantêm suas respectivas amostras de profundidade. A busca de luz indireta termina quando a trajetória sai da tela, pois todos os pontos seguintes dariam a mesma contribuição de borda. A comparação entre os dois renderizadores com o mesmo estado de câmera e iluminação deu pixels idênticos em três vistas a 1920 × 1080 (sala de dia, quarto à tarde e sala à noite). Um giro de 0,004 radiano por quadro seguido de uma parada também teve pixels idênticos nos 16 quadros comparados com TAA. Em capturas independentes da sala, a diferença máxima foi de 1 em 255 por canal.

## Experimento de iluminação híbrida em 01/01/2027

O WebGL2 continua como padrão. Para testar a pré-computação de sombras, abra `?planta=apartamento&sombras=webgpu` e selecione Alta. O recurso depende do atlas direcional e de WebGPU por hardware. Sem esses recursos, o WebGL2 calcula as sombras como antes.

O motor extrai os extremos da profundidade de cada bloco de 4 × 4 do mapa de sombra. Uma passagem em WebGPU expande esses limites para abranger toda a região que o filtro pode consultar, incluindo a penumbra máxima. O resultado só vale para o sol atual. Se todos os pontos do filtro dariam a mesma resposta, o fragmento usa essa resposta. Nas regiões ambíguas ele executa o filtro completo. Os dois feixes do apartamento usam 4 MiB adicionais para guardar os limites em RG32F.

No M1 na tomada, macOS 27.3 e Chrome 159, cada passeio durou 40 segundos com todas as luzes acesas e 100% dos quadros em 1920 × 1080. Para repetir, rode `node tools/medir.mjs apartamento --qualidade alta --sombras webgl` e depois `node tools/medir.mjs apartamento --qualidade alta --sombras webgpu`. Confira o caminho ativo informado no fim.

| Caminho | FPS | Quadros acima de 25 ms | Percentil 99 | Pior quadro |
| --- | ---: | ---: | ---: | ---: |
| WebGL2 em `10add28` | 15,7 | 299 de 629 | 317 ms | 450 ms |
| Sombras com pré-cálculo WebGPU | 15,6 | 292 de 626 | 300 ms | 417 ms |

O teste não demonstrou ganho de FPS. Nas comparações com o mesmo estado, os pixels coincidiram nas três vistas e nos 16 quadros de giro e parada com TAA. As fotos independentes da sala diferiram no máximo 1 em 255 por canal.

### Luz rebatida e oclusão

`node tools/medir-webgpu.mjs apartamento` testa o cálculo das 108 amostras de horizonte em WGSL na câmera inicial. O teste captura posição, normal, profundidade e cor difusa da cena real. Nos contornos com MSAA, o shader usa o resultado do WebGPU apenas quando a posição e a normal coincidem com as do fragmento. O restante segue no shader original.

O ensaio cronometra cinco repetições após aquecimento e informa a mediana de cada etapa em ms. O envio inclui rasterização, leitura e transferência. O retorno inclui o mapeamento e a submissão da textura ao WebGL2. O ensaio transfere 132.710.400 bytes por quadro entre as APIs e não inclui o restante da renderização nos tempos. Ele fica separado do passeio.

Em duas rodadas isoladas, o envio levou 75,6 e 67,7 ms, o cálculo com cor e profundidade agrupadas em RGBA32F levou 28,5 e 30,8 ms e o retorno levou 6,6 e 6,5 ms. A primeira comparação diferiu em um canal de um pixel por 1 em 255. A segunda foi idêntica. Mesmo sem transferência, o cálculo já excedeu os 16,7 ms disponíveis por quadro a 60 FPS.

## O que foi testado, e o que falta

- **Falhas:** erros do servidor, quedas no meio do download, perda da placa de vídeo e trocas rápidas de nível.
- **Celular:** em um iPhone 14 Pro, 60 FPS na Média, em 22/12/2026. Em 29/12/2026, quem mantém o projeto testou no celular e achou o desempenho bom; aparelho, navegador e números não foram anotados.
- **Sem placa de vídeo:** abre na Mínima, mas a cerca de 2 a 4 FPS. Não é utilizável.

## Estimativa para 400 m²

Conta por área, a partir deste apartamento. O valor menor supõe cômodos maiores, com menos parede e móveis por m².

| | Alta | Baixa |
| --- | --- | --- |
| Download da casa toda | 80 a 120 MB | 30 a 45 MB |
| Download para entrar | 10 a 15 MB | 4 a 6 MB |
| Memória de vídeo para a luz | até 400 MB, pelo teto | até 80 MB, pelo teto |

- O download para entrar depende do tamanho da sala e do que se vê dela, não do imóvel inteiro.
- Quem não visita a casa toda baixa menos: só vêm os cômodos vistos e os vizinhos deles.
- O teto não solta o que está na tela. Uma planta muito aberta pode passar dele.
- O cálculo da luz deve levar uns 30 minutos (aqui são 5).

## Sol real: quanto pesa cada hora

Medido com a mesma planta, com e sem as horas a mais de [`solReal`](planta.md#sol-real), na qualidade final. Uma hora só usa o mesmo número de camadas que o `sol` de sempre.

| Estúdio (39 m² internos) | Alta | Média | Leve |
| --- | --- | --- | --- |
| Download da luz, um sol | 9,47 MB | 5,90 MB | 3,36 MB |
| Com três horas | 11,57 MB (+22%) | 7,20 MB (+22%) | 4,11 MB (+22%) |
| Memória da luz, casa toda, um sol | 94,4 MB | 70,8 MB | 23,6 MB |
| Com três horas | 110,1 MB (+17%) | 82,6 MB (+17%) | 27,5 MB (+17%) |

| `sol-real` (uma sala e varanda) | Alta | Média | Leve |
| --- | --- | --- | --- |
| Download, uma hora | 1,37 MB | 1,13 MB | 0,53 MB |
| Com três horas | 2,27 MB (+66%) | 1,87 MB (+65%) | 0,89 MB (+68%) |
| Memória, uma hora | 29,1 MB | 22,0 MB | 7,5 MB |
| Com três horas | 38,8 MB (+33%) | 29,4 MB (+34%) | 10,0 MB (+33%) |

- O aumento é menor onde já há muitos circuitos: cada hora é uma camada a mais ao lado das que existem.
- A Leve é a luz da Baixa e da Mínima.
- Fora dessa conta, a paisagem guarda uma camada por momento: três horas e a noite são quatro, uma a mais que sem `solReal`. São mais 21 MB na Alta, 13 na Média, 5 na Baixa e 3 na Mínima (contas pelo tamanho da textura).
- A sombra direta usa mapas de um sol por vez, refeitos quando a hora muda. Em 01/01/2027, no M1 em `3155225`, o passeio na Alta em `sol-real` chegou a 59,8 FPS, com 1,5% dos quadros na resolução máxima e mínimo de 960 × 540.

## Próximos passos possíveis

1. Medir a distribuição da resolução interna durante o passeio e a duração das pausas por cômodo.
2. Em imóveis grandes, dividir também os móveis por cômodo. Hoje a geometria da casa inteira é montada ao abrir.

Veja também: [transformar o projeto em engine](engine.md).
