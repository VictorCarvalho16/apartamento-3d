# Transformar o projeto em uma engine de interiores

Análise de esforço e ganho, de 21/12/2026. Em 22/12/2026 foram feitas as etapas 1, 2 e 3. Falta só o editor visual.

## Resumo

Um imóvel novo agora é só um arquivo de [planta](planta.md), montado com a [biblioteca de móveis](moveis.md). A prova é o estúdio em `plantas/estudio.json`: outra forma, janelas em três fachadas e varanda para outro lado, com as mesmas peças em outros tamanhos e nenhuma linha de código própria.

## O que mudou

- O apartamento saiu do código e virou `plantas/apartamento.json`. Os 4.986 retângulos que o formam continuam iguais, com diferença menor que um milésimo de milímetro, então a luz já calculada segue valendo.
- O desenho da tela, o cálculo da luz e a colisão não citam mais nenhum imóvel.
- A passagem livre no apartamento muda alguns centímetros em volta de peças giradas, como a cadeira do escritório e a poltrona: o obstáculo agora gira junto com elas.
- Os dois imóveis mantêm 60 quadros por segundo a 1080p em um Apple M1.

## Esforço

As estimativas são do tempo de trabalho do Claude, sem contar as revisões. A referência é este apartamento, que levou uns 40 minutos a partir do quarto.

| Etapa | O que entrega | Tempo |
| --- | --- | --- |
| 1. Núcleo | A planta vira um arquivo de dados; paredes, portas, colisão e luzes saem dele | feita, veja [a planta](planta.md) |
| 2. Carregamento por cômodo | Imóveis grandes sem estourar a rede e a memória | feita, veja [rede e escala](rede-e-escala.md) |
| 3. Biblioteca de móveis | 95 peças com medidas e cores ajustáveis | feita, veja [os móveis](moveis.md) |
| 4. Editor visual | Desenhar a planta e arrastar móveis na tela | não feita; estimativa de 3 a 6 h, a parte mais incerta |

## Ganho

- **Imóvel novo:** em vez de uns 40 minutos de código, um arquivo de planta feito em 5 a 10 minutos, mais o cálculo da luz.
- **Variações:** trocar piso, cores ou móveis passa a ser editar dados, mas a luz precisa ser recalculada.
- **Qualidade:** cada melhoria ou correção vale para todos os imóveis.
- **Independência:** sem licença nem biblioteca externa, com uns 0,3 MB de código (0,1 MB comprimido).

## Limites

- **Formas:** hoje só há paredes retas e um andar. Escada, parede inclinada e pé-direito duplo são trabalho extra.
- **Móveis de catálogo:** as peças são geradas por código. Usar modelos reais de fabricantes exigiria um importador.
- **Concorrência:** Three.js, Blender e Unreal já fazem muito disso. A vantagem aqui é ser leve, abrir no navegador e já vir com luz realista, não ter mais recursos.

## Plano recomendado

1. Criar mais um ou dois imóveis reais só com arquivos de planta e anotar o que faltar na biblioteca.
2. Fazer o editor apenas se outras pessoas forem criar os imóveis. Os dados já estão prontos para ele.

## Decisão em aberto

Qual será o uso: imóveis próprios, projetos para clientes ou um produto para outras pessoas montarem os delas? Isso define se o editor entra no plano.

Veja também: [uso de rede e escala](rede-e-escala.md) e [exportar para Blender e Unity](exportacao.md).
