# Passeio e planta interativa · #68

Base `807cb8c` do PR #89. Mac com Apple Silicon, macOS 27.3, Chrome 159 sem janela, qualidade Baixa, dia, zoom 1×. Os vídeos registram a tela do Chrome durante o teste com eventos de toque e emulação de celular. Não houve teste em dispositivo móvel físico.

| Resolução em pixels CSS | Sala antes | Sala depois | Planta | Banheiro | Percurso |
| --- | --- | --- | --- | --- | --- |
| 390 × 844 | [Antes](antes68390.jpg) | [Depois](depois68390.jpg) | [Sala](planta68390.jpg) | [Banheiro](banho68390.jpg) | [Retrato](tour68-390-visita.mp4) |
| 844 × 390 | [Antes](antes68844.jpg) | [Depois](depois68844.jpg) | [Sala](planta68844.jpg) | [Banheiro](banho68844.jpg) | [Paisagem](tour68-844-visita.mp4) |
| 1280 × 800 | [Antes](antes681280.jpg) | [Depois](depois681280.jpg) | | | |

As comparações usam o mesmo atalho da sala, em (−1,35 m, 4 m), com giro de 59,7° em retrato e 62° em paisagem. A mudança de altura de 1,62 para 1,60 m e o campo de visão inicial de 66° fazem parte da alteração.

## Percurso

A gravação começa na entrada definida em `planta.inicio`, em (−1,45 m, 6,50 m). A chegada normal da página continua na sala. O teste toca no número 4 da planta para ir ao banheiro e volta pelo nome Sala. A câmera chegou ao banheiro em (−3 m, 2 m) com giro 225° nas duas orientações e retornou ao enquadramento da sala correspondente.

A verificação V2 testa o caminho livre em grade de 5 cm desde a entrada, a posição dos atalhos, a orientação no destino e a troca imediata com movimento reduzido. O motor permite cruzar a porta do banheiro. Nos testes com passos de 2 cm contra a parede, a quina do vão e o sofá, a câmera foi contida. O gesto interrompido por cancelamento parou e a abertura da planta zerou o movimento e as teclas pressionadas. O controle de campo de visão foi testado em 75°.

A orientação foi verificada por automação. Falta observar uma pessoa fazendo o percurso sem instruções e registrar os erros de orientação que ela encontrar.
