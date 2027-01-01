# Issue #70 · Acabamentos e medidas

Base `476a6d1`, alterações locais na branch `melhoria/acabamentos-medidas-70`. Mac com Apple Silicon, macOS 27.3, Chrome 159 sem janela, qualidade Baixa, dia, zoom 1×. Capturas a 1280 × 800 e 375 × 812 pixels CSS, escala 1. A segunda resolução usa emulação de celular com eventos de toque. Não houve teste em aparelho móvel físico.

## Comparação na sala

A posição inicial é x = −1,35 m e z = 4 m. Cada par mantém o enquadramento da visita, com giro 62° e inclinação −4° no desktop e 59,7° e −2° em retrato.

| Tela | Antes | Acabamentos | Ficha | Medição | Sequência de capturas |
| --- | --- | --- | --- | --- | --- |
| Desktop | [Antes](antes701280.jpg) | [Depois](marcas701280.jpg) | [Porta](ficha701280.jpg) | [Régua](b701280.jpg) | [GIF](visita70-1280.gif) |
| Celular emulado | [Antes](antes70375.jpg) | [Depois](marcas70375.jpg) | [Porta](ficha70375.jpg) | [Régua](b70375.jpg) | [GIF](visita70-375.gif) |

A ficha abriu por Espaço no desktop e por toque no celular emulado. Fechar devolveu o foco a “Porta da varanda”. Os GIFs reúnem capturas de cada etapa, com intervalos uniformes. A régua passou de 1,59 m para 1,31 m no desktop e de 0,91 m para 1,12 m em retrato depois de desfazer e escolher outro ponto. Os toques atingem posições distintas nos dois enquadramentos. Após cancelar, os dois últimos quadros mostram o mesmo ponto do banheiro pela porta aberta e depois oculto pela parede ao mudar para a cozinha.

## Precisão da régua

`node tools/conferir-medidas.mjs` usa a geometria do apartamento. Os cantos nominais da folha da porta da varanda vêm do vão, da espessura e dos perfis. O teste simula toques deslocados para dentro do perfil, verifica o encaixe e compara a distância entre os pontos selecionados com a medida nominal. As coordenadas seguem a ordem x, y, z em metros.

| Início | Fim | Esperado (m) | Medido (m) | Erro (cm) |
| --- | --- | ---: | ---: | ---: |
| 2.51, 2.27, 3.18 | 2.51, 2.27, 4.03 | 0,8500 | 0,8420 | 0,80 |
| 2.51, 2.27, 4.03 | 2.51, 0.01, 4.03 | 2,2600 | 2,2520 | 0,80 |
| 2.51, 2.27, 3.18 | 2.51, 0.01, 4.03 | 2,4146 | 2,4043 | 1,03 |

A meta de 2 cm vale para o encaixe. Toques livres dependem da superfície atingida. O teste também verifica que o céu não retorna medida e que a parede oculta o ponto do banheiro.

[Resultado de node tools/conferir-visita.mjs](visita70.txt)
