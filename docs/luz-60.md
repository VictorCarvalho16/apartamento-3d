# Luz direcional, contatos e cúpulas · #60

Na qualidade Alta, o campo `direcoes` no índice da iluminação ativa o atlas direcional, os contatos e a transmissão pelas cúpulas. A ausência do arquivo mantém a luz difusa disponível. Os demais níveis usam a luz recalculada com sete rebatimentos.

## Evidência visual

Colunas da esquerda para a direita — versão com difusão, versão com penumbra e referência em Cycles. As linhas mostram a sala de dia e à noite e depois o quarto nos mesmos horários.

![Comparação da luminária da sala e do abajur do quarto](luz-60.png)

A prévia reúne 12 capturas originais de 3840 × 2160 em PNG. As comparações usam a mesma câmera, exposição e balanço de branco. O Cycles 4.5.3 usa materiais aproximados, até 16 amostras adaptativas e redução de ruído. O acabamento do tecido e a compressão dos realces diferem entre os motores.

No Apple M1, Chrome 159.0.8154.113, a diferença absoluta média de brilho em relação ao Cycles caiu nos quatro recortes noturnos. Valores em escala de 0 a 255, calculados com pesos RGB de 0,2126, 0,7152 e 0,0722 nos PNGs. Coordenadas em pixels a partir do canto superior esquerdo.

| Recorte | x, y, largura, altura | Antes | Depois |
|---|---|---:|---:|
| Cúpula da sala | 1720, 1020, 400, 300 | 26,09 | 17,48 |
| Parede da sala | 1370, 530, 650, 430 | 12,67 | 7,27 |
| Cúpula do quarto | 1740, 1100, 360, 320 | 20,83 | 15,45 |
| Parede do quarto | 1540, 600, 680, 420 | 14,68 | 9,56 |

## Regerar o atlas

Com a planta aprovada, em uma cópia de trabalho, execute na ordem abaixo. O cálculo substitui a iluminação gerada. Os arquivos intermediários de direções e contatos ficam fora do Git.

```sh
node tools/conferir.mjs apartamento
node tools/bake.mjs apartamento --direcional --penumbra
node tools/bake.mjs apartamento --contatos
node tools/gerar-direcoes.mjs apartamento --contatos --empacotar
node tools/conferir-imagem.mjs --planta apartamento --so F1,F2,F3,F6,F7
```

## Reproduzir os closes

Use uma cópia da main anterior à #60 para fixar a exposição e outra com o código deste PR para calcular o antes com `--dispersao` no lugar de `--penumbra`. Execute os dois passos de contatos e empacotamento também nessa cópia. A raiz atual deve conter o resultado com penumbra. O render de referência requer Python com bpy 4.5.3 e NumPy.

```sh
node tools/comparar-luz.mjs antes ../main-anterior
node tools/comparar-luz.mjs cupula-antes ../difusao
node tools/comparar-luz.mjs cupula
node tools/exportar-referencia.mjs fotos/cena60
python3 tools/referencia-cycles.py fotos/cena60 --cupula
node tools/galeria-natural.mjs --cupula
```

Abra `fotos/cupula60/index.html` e use **Ver detalhe** para conferir o tecido e a transição dos fachos. Os PNGs completos permanecem em `fotos/`.
