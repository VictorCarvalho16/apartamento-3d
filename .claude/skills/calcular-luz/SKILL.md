---
name: calcular-luz
description: Calcula a iluminação definitiva de um imóvel (bake) e resolve avisos de luz provisória ou desatualizada. Use quando a planta estiver pronta, quando a página avisar que a luz é antiga ou provisória, ou quando pedirem luz realista, final ou bake.
---

# Calcular a luz

Usa metade dos núcleos do processador por vários minutos; com `NUCLEOS=2` na frente do comando pesa menos e demora mais. Faça só com a planta aprovada, e avise antes de começar.

1. `node tools/conferir.mjs <id>`: precisa estar sem erros. A última linha diz se a luz está em dia; se estiver, não há o que fazer.
2. **Rascunho**, para ver o clima geral em cerca de um minuto: `node tools/bake.mjs <id> 0.1`. Tem manchas, que somem na versão final.
3. `node tools/foto.mjs <id>` e também `--hora noite`. Se algum cômodo ficou escuro ou estourado, ajuste `forca` da luz ou o tamanho das janelas e refaça o rascunho.
4. **Final:** `node tools/bake.mjs <id>`. Com todos os 8 núcleos de um Apple M1, um estúdio de 45 m² levou 3 minutos e o apartamento, de 68 m², uns 5; com metade, conte mais. Rode em segundo plano se a ferramenta tiver limite de tempo, e um cálculo por vez.
5. Fotografe de novo e confira se a luz aparece "em dia".

Sempre passe o `<id>`: sem ele, o comando recalcula o apartamento.

## Arquivos

- `assets/luz/<id>/`: o que a página baixa. Faz parte do projeto; são uns 18 MB para um estúdio.
- `tools/luz/<id>.bin` e `.json`: o resultado completo, uns 25 MB. Serve para gerar de novo os arquivos acima com `node tools/luz.mjs <id>`, sem recalcular. Em imóvel de teste, deixe fora do repositório pelo `.gitignore`, como no estúdio.

Rascunho não vai para o site: antes de publicar, faça o cálculo final. Publique só se a pessoa pedir, e diga o tamanho que será acrescentado.
