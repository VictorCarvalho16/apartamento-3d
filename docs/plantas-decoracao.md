# Plantas e decoração · #59

A opção B usa a semente de cada peça. A espécie determina o perfil, a largura e o caimento. A fachada da planta orienta uma pequena parte da curvatura. A iluminação não interfere na montagem. Mudar o horário preserva a composição.

A lâmina tem uma base única, bordas assimétricas, nervuras, variação de rugosidade e de transmissão direta, manchas e algumas pontas secas. A distância até as paredes e os vidros limita o comprimento. A brisa desloca somente as lâminas externas, com amplitude proporcional ao quadrado da distância paramétrica à base. O deslocamento máximo é inferior a 5 mm. A brisa para no modo fotografia, com a preferência de movimento reduzido do sistema ou com `?planta=apartamento&brisa=0`.

Os livros mantêm a localização, as coleções, as pilhas e as inclinações da planta. Têm diferenças de pigmento, papel, filetes, vinhetas e fitas de leitura. A ânfora tem filetes irregulares de esmalte. As esferas têm apoios e afastamento entre si. A xícara recebeu alça, descanso, colher e um vestígio de espuma.

## Luz

O molde de referência define o tamanho de cada retângulo no atlas. A lâmina mais subdividida usa a mesma alocação. Os detalhes pequenos compartilham uma amostra do apoio, sem consumir a sequência aleatória da peça. A planta, a ordem dos itens e os arquivos de iluminação são os da base.

A compatibilidade do atlas permite a revisão com a iluminação existente. As sombras indiretas ainda correspondem à geometria anterior. O teste F7 verifica o atlas e a assinatura da planta, sem comparar a posição de cada vértice. A brisa não move as sombras pré-calculadas. Os detalhes não têm texels exclusivos para oclusão. Conferir essas aproximações antes de decidir sobre um bake final.

## Reproduzir

Na raiz do projeto, use Node.js 24, Chrome ou Chromium com WebGL2 e FFmpeg para o vídeo. No macOS com Chrome em Aplicativos, a detecção é automática. Em outra instalação, defina `CHROME` com o caminho do executável.

```sh
node tools/conferir.mjs apartamento --mapa
node tools/testar-decoracao.mjs
node tools/conferir-imagem.mjs --so F1,F2,F3,F7,F8,F9
node tools/conferir-imagem.mjs --fotos fotos/revisao
git worktree add --detach ../base59 6c7e57c
node tools/conferir-imagem.mjs --base ../base59 --so F4,F5
node tools/comparar-decoracao.mjs ../base59 fotos/base59
node tools/comparar-decoracao.mjs . fotos/final59
node tools/comparar-decoracao.mjs . fotos/reabertura59 1366 contraluz-dia
node tools/comparar-decoracao.mjs . fotos/video59 640 video
ffmpeg -framerate 12 -i fotos/video59/quadro-%03d.png -c:v libx264 -crf 15 -pix_fmt yuv420p fotos/contraluz59.mp4
```

O terceiro argumento é a largura nativa do PNG. O padrão é 1366 × 768. Use 3840 para 3840 × 2160. O quarto argumento opcional filtra nomes por expressão regular ou seleciona o vídeo. Exemplo para ver as nervuras de perto em resolução nativa de 4K

```sh
node tools/comparar-decoracao.mjs . fotos/detalhe59 3840 contraluz-dia
```

As duas revisões usam as mesmas câmeras, qualidade Alta, escala 1, tempo de animação fixo nos PNGs, circuitos da planta e exposição manual de comparação igual entre versões (4 de dia e 12 à noite). O balanço de branco segue a luz do ambiente. O vídeo usa 48 quadros renderizados com passo de 1/12 s. A taxa do arquivo não mede o desempenho interativo.

## Ajustes após a revisão do PR #85

A [revisão de 9a1cb9b](https://github.com/VictorCarvalho16/apartamento-3d/pull/85#issuecomment-8255822623) registrou aprovação de F1, F2, F3, F6, F7, F8 e F9. No Apple M1, o pior quadro medido foi de 24,33 ms em Média, janela de 1920 × 1080 e renderização de 1600 × 900. Essa medição antecede os ajustes abaixo.

- **F4** — A colher fica mais próxima do descanso e a alça gira de forma independente. O conjunto varia até 2,84 cm em relação à base. A folga junto às paredes passou para 15 mm, mantendo 25 mm nos vidros. A maior mudança no vaso verde é de 11,25 cm.
- **F5** — Folhas menores que 18 cm usam as linhas do molde. As maiores recebem 50% mais linhas, arredondando para cima. Os vasos têm 8 ou 16 torrões conforme o raio.

| Imóvel | Triângulos na base | Antes do ajuste | Após o ajuste | Variação sobre a base |
| --- | ---: | ---: | ---: | ---: |
| Apartamento | 353.160 | 416.534 | 372.534 | +5,5% |
| Lazer | 174.124 | 214.536 | 190.240 | +9,3% |

O teste de decoração agora inclui as 394 folhas do apartamento e as 222 do lazer. A ferramenta de comparação ganhou a vista `vaso-verde` para inspecionar a folga junto à parede e ao guarda-corpo.

## Revisão inicial no Codex Cloud (9a1cb9b)

Base `6c7e57c`, branch `plantas-decoracao-59`. Linux x86-64, AMD EPYC 9V74, limite de quatro CPUs, Chromium 156.0.8078.79, WebGL2 via ANGLE e Mesa llvmpipe (LLVM 19.1.7).

- Conferência do apartamento com mapa sem erros ou avisos. F7 aprovado nos seis imóveis com bake.
- Teste de montagem aprovado para 394 folhas. Verifica posições dos vértices, folga nos vidros, inserções e uma faixa junto às bordas dos vasos. Essa amostragem não é um teste exaustivo de interseção de triângulos.
- Dezesseis pares de imagens 1366 × 768, oito câmeras, dia e noite. A segunda abertura de contraluz produziu um PNG idêntico ao primeiro. Vídeo 640 × 360 de quatro segundos.
- Movimento reduzido emulado pelo Chromium desativou a brisa. Medição isolada com `casa.bench(5, 1)` na câmera inicial em Média, 1920 × 1080, resultou em 1.158,55 ms por quadro. O teste em software não comprova a meta de 30 FPS no Apple M1.
- A execução conjunta F1/F2/F3/F7/F8/F9 foi interrompida em F1 após cinco minutos. A geração geral de poses fixas atingiu o limite de três minutos. Só F7 foi concluído à parte. As imagens deste comparativo foram produzidas pela ferramenta específica da issue.

## Comparativos iniciais (6c7e57c e 9a1cb9b)

A coluna esquerda mostra a base e a direita mostra a opção B na mesma pose e horário.

![Folhas em contraluz, estante e xícara](decoracao-59/detalhes59.jpg)
![Sala, varanda e estante à noite](decoracao-59/ambientes59.jpg)
![Vistas laterais à noite](decoracao-59/noite59.jpg)

[Vídeo da brisa na varanda](decoracao-59/contraluz59.mp4)

Na comparação abaixo, as duas colunas mostram a opção B em aberturas independentes com a mesma semente. Os PNGs originais foram comparados antes da redução para a documentação.

![Duas aberturas de contraluz](decoracao-59/reabertura.jpg)
