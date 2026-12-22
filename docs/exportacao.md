# Exportar para Blender, Unity e outros

Análise de 21/12/2026, para decidir no futuro. Nada disto foi implementado.

## Resumo

Um único arquivo **GLB** (glTF binário, formato aberto) atende os dois. O Blender importa direto e o Unity importa com o pacote oficial glTFast. O mesmo arquivo serve para Unreal, Godot e Three.js.

A recomendação é fazer as etapas 1 e 2, com um comando `npm run exportar` que gera o `apartamento.glb`.

## O que passa e o que dá trabalho

| Parte | Situação |
| --- | --- |
| Formas e medidas | Quase direto: 324 mil triângulos, já em metros e com Y para cima, como no glTF |
| Cores, brilho e metal | Quase direto: `src/materials.js` vira material padrão |
| Nomes dos objetos | Falta criar: `src/geometry.js` junta tudo por cômodo, sem "cama" ou "geladeira" separadas |
| Texturas | `src/textures.js` gera na placa de vídeo; precisam ser salvas como imagem, pelo navegador |
| Piso de tábuas e azulejos | O desenho é feito em `src/shaders.js` e precisa virar imagem |
| Espelhos, vidros e TVs | Vão como material simples, com ajuste final no destino |
| Luz pré-calculada | O glTF não tem um padrão para isso |
| Andar, colisão e botões | Não vão; precisam ser refeitos no destino |

## A luz em cada programa

- **Blender:** não levar a luz pronta. O arquivo leva o sol e as lâmpadas, e o Cycles recalcula.
- **Unity, caminho simples:** levar as lâmpadas e recalcular a luz lá dentro. O segundo mapa de coordenadas, usado para isso, já existe no projeto.
- **Unity, caminho fiel:** exportar a nossa luz em imagens e criar um shader próprio. Mantém o visual e o liga e desliga de cada lâmpada, mas é mais trabalhoso.

## Esforço

As estimativas são do tempo de trabalho do Claude, sem contar as revisões.

| Etapa | Tempo |
| --- | --- |
| 1. GLB com objetos separados e nomeados, cores e lâmpadas | 20 a 40 min |
| 2. Texturas, piso e azulejos como imagem | 30 a 60 min |
| 3. Luz fiel no Unity, com shader próprio | 1 a 2 h |
| 4. Andar e colisão no Unity | cerca de 30 min |

O arquivo deve ficar entre 30 e 60 MB com texturas (estimativa). Só a geometria dá uns 12 MB.

## O que pesa na decisão

- **As etapas 1 e 2** resolvem o Blender e dão uma boa base no Unity.
- **As etapas 3 e 4** só valem se o destino for mesmo um aplicativo em Unity.
- **Ajuda a engine:** separar e nomear os objetos é parte do que a biblioteca de móveis precisa.
- **É só de ida:** mudanças feitas no Blender ou no Unity não voltam para este projeto.

## Decisão em aberto

Para que será a exportação: imagens e vídeos no Blender, um aplicativo em Unity ou os dois? Isso define se as etapas 3 e 4 entram.

Veja também: [transformar o projeto em engine](engine.md) e [uso de rede e escala](rede-e-escala.md).
