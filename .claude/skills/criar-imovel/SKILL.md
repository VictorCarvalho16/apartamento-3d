---
name: criar-imovel
description: Cria um imóvel novo (casa, apartamento, estúdio, loft, escritório) em plantas/, a partir de uma descrição, de medidas ou da imagem de uma planta baixa. Use quando a pessoa pedir para criar, montar, projetar ou desenhar um imóvel, planta, casa ou apartamento.
---

# Criar um imóvel

Entrega: `plantas/<id>.json` sem erros, visto em fotos, com luz provisória. A luz definitiva é outro passo.

## 1. Fechar o programa

Junte do pedido: cômodos, área ou medidas, o que se liga a quê, estilo e cores. Com imagem de planta baixa, tire a escala de uma medida escrita nela. Se faltar algo que muda a planta inteira (quantos quartos, tamanho total), pergunte de uma vez só. O resto, decida e conte no fim.

## 2. Desenhar os cômodos

Leia `docs/planta.md` e copie `plantas/modelo.json`. Comece só com cômodos e aberturas, sem móveis:

- Cada cômodo é um retângulo **interno**. Entre vizinhos fica a parede: se um termina em `x = 4.4`, o próximo começa em `4.55`.
- Declare a porta uma vez só, no cômodo para onde a folha abre. Ela liga ao vizinho do outro lado daquela parede sozinha.
- Todo cômodo precisa de um caminho até o `inicio`. Cômodo em L: dois retângulos com um `vao`.
- Medidas que funcionam: altura 2.6; porta de 0.75 a 0.9 por 2.1; peitoril de 0.95 (1.5 no banheiro); corredor de 0.9 ou mais; banheiro a partir de 1.5 × 2.2; quarto a partir de 2.6 × 3.
- `sol` aponta **para** o sol. Para entrar sol por uma janela sul, o `z` dele é positivo. Se a pessoa der endereço e orientação, `solReal` calcula a posição por data e hora (`docs/planta.md`), mas pesa mais no download.

Rode `node tools/conferir.mjs <id> --mapa` e veja se o desenho bate com o pedido antes de mobiliar.

## 3. Mobiliar

Escolha com `node tools/catalogo.mjs` e veja cada peça com `node tools/catalogo.mjs <tipo>`. Para cada cômodo, nesta ordem: móveis grandes contra as paredes, luzes, móveis soltos, objetos com `base`, quadros e plantas.

- Deixe 0.6 m para passar e 0.75 m na frente de cama, sofá e bancada.
- Conta de quem encosta: em uma parede de `a` a `b`, o centro fica entre `a + largura/2` e `b - largura/2`.
- Cozinha é uma `bancada-cozinha` só, com `modulos`; copie a de `plantas/estudio.json` e ajuste.
- Banheiro: `gabinete-banheiro`, `espelho-parede`, `vaso-sanitario`, `box-banheiro` e `chuveiro`. Varanda: `externo` e um `guarda-corpo` nesse lado.
- Toda luz que deve acender junto usa o mesmo `circuito`. Um cômodo guarda até 7 circuitos: primeiro os dele, depois os dos vizinhos que couberem.
- Ponha objetos pequenos em 2 ou 3 lugares por cômodo; sem eles parece vazio, com muitos o cálculo da luz fica lento.

Mobílie um cômodo, confira, e só então passe ao próximo.

## 4. Ver e corrigir

`node tools/foto.mjs <id>` faz duas fotos por cômodo. Abra a imagem e procure: móvel de costas, atravessado ou flutuando, quadro atrás de armário, cor destoando, canto vazio. Corrija e repita até não ter o que apontar.

## 5. Entregar

Mostre as fotos, diga o que você decidiu por conta própria e o endereço: `npm start` e depois `http://localhost:5173/?planta=<id>`. Avise que a luz é provisória e ofereça calcular a definitiva (Skill `calcular-luz`).
