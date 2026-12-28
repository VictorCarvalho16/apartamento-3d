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
- O código soma 0,1 MB, já comprimido. Móveis e texturas são gerados no navegador, menos a madeira, que vem de fotos e soma 0,23 MB em qualquer nível.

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
- Em qualquer nível, a resolução interna continua caindo e subindo sozinha para manter 60 FPS.
- Se faltar memória de vídeo, a página recarrega na Automática, um nível abaixo.
- Os ajustes de cada nível estão em `src/quality.js`.

## O que foi testado, e o que falta

- **Neste Mac (M1), em 1080p na Alta:** passeio de 40 s com todas as luzes acesas e a luz ainda chegando. 60 FPS, nenhum quadro atrasado em 2.401.
- **Falhas:** erros do servidor, quedas no meio do download, perda da placa de vídeo e trocas rápidas de nível.
- **Celular:** em um iPhone 14 Pro, 60 FPS na Média. O resto foi só simulado. **Falta medir em aparelhos mais fracos.**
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
- A sombra direta não pesa mais: os mapas são de um sol por vez, refeitos quando a hora muda. O desempenho com `solReal` **ainda não foi medido em um M1**.

## Próximos passos possíveis

1. Medir em dois ou três celulares reais e ajustar os níveis.
2. Em imóveis grandes, dividir também os móveis por cômodo. Hoje a geometria da casa inteira é montada ao abrir.

Veja também: [transformar o projeto em engine](engine.md).
