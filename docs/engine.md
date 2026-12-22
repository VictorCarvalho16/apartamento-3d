# Transformar o projeto em uma engine de interiores

Análise de esforço e ganho, de 21/12/2026. Em 22/12/2026 a etapa 2 foi feita; o resto não foi implementado.

## Resumo

Vale a pena a partir de uns três imóveis. Para um ou dois, sai mais barato copiar o projeto e adaptar. A recomendação é começar pela etapa 1, sem editor visual.

## Ponto de partida

Dos 188 KB de JavaScript em `src/`:

- **56% já são genéricos:** `geometry`, `gl`, `main`, `materials`, `parts`, `renderer`, `shaders` e `textures`.
- **44% são este apartamento:** `layout`, `scene`, `bedroom`, `social`, `kitchen` e `bathroom`.

Partes do código genérico ainda citam este apartamento e teriam de virar dados:

- `src/renderer.js`: os feixes de sol e os cômodos que recebem sua sombra, em `_sun()`; a janela do quarto, em `PORTALS[3]`.
- `src/main.js`: os botões de cada cômodo (`BAR`), a cor e a força de cada luz e a ligação das TVs com os cômodos, em `updateLights()`.
- `src/scene.js`: os obstáculos e os pontos de interação, escritos à mão.

## Esforço

As estimativas são do tempo de trabalho do Claude, sem contar as revisões. A referência é este apartamento, que levou uns 40 minutos a partir do quarto.

| Etapa | O que entrega | Tempo |
| --- | --- | --- |
| 1. Núcleo | A planta vira um arquivo de dados; paredes, portas, colisão e luzes saem dele | 1 a 2 h |
| 2. Carregamento por cômodo | Imóveis grandes sem estourar a rede e a memória | feita, veja [rede e escala](rede-e-escala.md) |
| 3. Biblioteca de móveis | 30 a 40 peças com medidas e cores ajustáveis | 1 a 2 h |
| 4. Editor visual | Desenhar a planta e arrastar móveis na tela | 3 a 6 h, a parte mais incerta |

## Ganho

- **Imóvel novo:** em vez de uns 40 minutos de código, um arquivo de planta feito em 5 a 10 minutos, mais o cálculo da luz.
- **Variações:** trocar piso, cores ou móveis passa a ser editar dados, mas a luz precisa ser recalculada.
- **Qualidade:** cada melhoria ou correção vale para todos os imóveis.
- **Independência:** sem licença nem biblioteca externa, com menos de 0,2 MB de código.

## Limites

- **Formas:** hoje só há paredes retas e um andar. Escada, parede inclinada e pé-direito duplo são trabalho extra.
- **Móveis de catálogo:** as peças são geradas por código. Usar modelos reais de fabricantes exigiria um importador.
- **Concorrência:** Three.js, Blender e Unreal já fazem muito disso. A vantagem aqui é ser leve, abrir no navegador e já vir com luz realista, não ter mais recursos.

## Plano recomendado

1. Fazer a etapa 1 (a 2 já está pronta).
2. Montar um segundo apartamento, bem diferente, só com o arquivo de planta. Se ele sair sem mexer no núcleo, a engine está provada.
3. Só então crescer a biblioteca de móveis.
4. Fazer o editor apenas se outras pessoas forem criar os imóveis.

## Decisão em aberto

Qual será o uso: imóveis próprios, projetos para clientes ou um produto para outras pessoas montarem os delas? Isso define se o editor entra no plano.

Veja também: [uso de rede e escala](rede-e-escala.md) e [exportar para Blender e Unity](exportacao.md).
