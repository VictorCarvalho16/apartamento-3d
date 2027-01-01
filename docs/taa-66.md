# Estabilidade em movimento · #66

Na Alta e na Média, o motor combina MSAA com TAA. Para comparar com MSAA sozinho, acrescente `&aa=msaa` ao endereço que já tem `?planta=...`. A Baixa, a Mínima e a exportação 4K continuam sem histórico temporal.

O motor guarda dois quadros RGBA16F e a profundidade resolvida, cerca de 28,8 MB extras a 1600 × 900. O deslocamento subpixel segue oito posições. Durante o movimento, a reprojeção rejeita pontos fora da tela e profundidades incompatíveis. O filtro limita a cor anterior aos vizinhos atuais. Na parada, o peso do histórico sobe até 15/16. A nitidez adaptativa é aplicada depois da acumulação, para que o realce não se multiplique a cada quadro.

A paisagem panorâmica não tem profundidade por edifício. O teste de reprojeção aumentou a oscilação nas luzes distantes. Por isso ela mantém a projeção original e dispensa tanto a acumulação quanto a nitidez extra.

## Comparação local

Referência em `824ab4d`, Apple M1, Chrome 159 com ANGLE Metal. Giros em Alta, 1280 × 720. Os PNGs de cada par usam a mesma câmera, relógio, exposição e balanço de branco. Cada giro avança 0,004 radiano por quadro, para por 30 quadros e recomeça. O vídeo reproduz a 30 quadros por segundo e não mede o desempenho do motor.

| Região e etapa | Oscilação MSAA | Oscilação com TAA | Contraste MSAA | Contraste com TAA |
| --- | ---: | ---: | ---: | ---: |
| Rack, giro | 2,967 | 2,525 | 7,686 | 6,853 |
| Rack, parada | 0,689 | 0,761 | 9,861 | 9,816 |
| Rack, retomada | 2,887 | 2,374 | 7,857 | 6,943 |
| Varanda, giro | 0,968 | 0,968 | 3,769 | 3,768 |
| Varanda, parada | 0,687 | 0,687 | 4,144 | 4,142 |
| Varanda, retomada | 0,940 | 0,940 | 3,748 | 3,747 |

A oscilação é a média do desvio padrão temporal por pixel após alinhar as vistas pela rotação da câmera. O contraste é a diferença absoluta média entre pixels vizinhos na horizontal. Ambos usam tons de cinza de 0 a 255. O recorte do rack ficou mais estável durante o giro, com perda de contraste em movimento. Na parada a variação subiu 0,072 nível de cinza. A medição inclui o ruído de quantização da imagem final.

## Reprodução

```sh
node tools/comparar-taa.mjs antes
node tools/comparar-taa.mjs depois
python3 tools/medir-taa.py
node tools/conferir-taa.mjs
```

A medição requer NumPy e Pillow. Os arquivos ficam em `fotos/taa/`. Compare os quadros 30, 59 e 60 para ver a parada, a estabilização e a retomada. Na Média, o teste de transições verifica o peso zero no primeiro quadro após TV, luz, horário, redimensionamento, zoom, pintura e salto de cômodo.

## Verificações no M1

F1, F2, F8 e F9 passaram. F3 excedeu 2% com capturas simultâneas e passou isoladamente, com máximo de 1,3% na Alta. F7 acusou a mesma divergência em `824ab4d` e nesta alteração. O mestre local de `sol-real` identifica a cena 1417293800, enquanto o índice distribuído identifica 1407348351.

F6 em janela de 1920 × 1080, Média a 1600 × 900. Estúdio, academia, garagem e lazer passaram na primeira execução. O apartamento variou entre rodadas. Os tempos abaixo são em ms por quadro, com limite de 33,3 ms.

| Pose | Primeira rodada | Original na comparação | TAA na comparação | Última rodada |
| --- | ---: | ---: | ---: | ---: |
| Cama | 26,80 | 20,80 | 24,59 | 23,46 |
| Cama de perto | 34,01 | 24,43 | 26,70 | 28,10 |
| Sala | 41,57 | 23,90 | 27,15 | 27,69 |
| Sala para a varanda | 24,84 | 20,28 | 47,41 | 23,92 |
| Sofá | 38,23 | 21,70 | 22,96 | 23,61 |

A última rodada passou em todas as poses. As anteriores mostram que o resultado não se repetiu consistentemente. F6 usa câmeras fixas e não mede o tempo de reprojeção durante o giro.
