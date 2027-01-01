# Exportar para Blender, Unity e outros

O comando gera um arquivo GLB (glTF binário 2.0) por planta. As malhas, os materiais, as imagens e as luzes ficam no mesmo arquivo. A exportação é de mão única. As edições no Blender ou Unity ficam no programa de destino.

## Gerar os arquivos

Na raiz do projeto, use Node.js 22 ou mais recente com WebSocket disponível e um navegador da família Chromium com WebGL2. A ferramenta abre o servidor local e o navegador em segundo plano, gera as imagens e fecha os dois. Não há pacotes npm para instalar.

```sh
npm run exportar
npm run exportar -- apartamento estudio
npm run exportar -- --saida meus-arquivos estudio
```

Sem argumentos, o comando grava `exportados/apartamento.glb`. A segunda chamada cria os dois arquivos em `exportados/`, pasta ignorada pelo Git. A terceira grava `meus-arquivos/estudio.glb`. Se repetir a chamada, o arquivo de mesmo nome será substituído.

O navegador é procurado nos locais de instalação habituais. Se necessário, defina `CHROME` com o caminho do executável. No macOS, por exemplo, use `export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`. Em Linux sem GPU, a variável pode apontar para um script que invoque o Chromium com SwiftShader e repasse os argumentos.

## Usar a cena

No Blender, escolha **Arquivo → Importar → glTF 2.0**. No Unity, instale o pacote glTFast e importe o GLB para o projeto. Confira o suporte do importador a cores de vértice e à extensão `KHR_lights_punctual`.

- **Organização.** A raiz leva o nome da planta. Cada cômodo tem sua malha estrutural e agrupa os móveis por identificador. Procure `cama` ou `geladeira` na árvore. Os objetos apoiados são filhos do móvel de base. Ao mover uma mesa, seus objetos acompanham o movimento.
- **Escala.** Uma unidade equivale a um metro. O glTF usa Y para cima. O Blender converte (x, y, z) para (x, −z, y). O pivô é o ponto de inserção definido na planta. Giros, escalas e espelhamentos já estão aplicados aos vértices.
- **Materiais.** A cor final combina a imagem em sRGB com a tinta linear em `COLOR_0`. As imagens comuns têm 1024 × 1024 pixels. As tábuas e os azulejos usam padrões repetíveis de 2048 × 2048 com as medidas de `src/materials.js` e do shader. A repetição pode mudar a distribuição dos veios. Metal e rugosidade são valores do material. O relevo fino do shader, o reflexo dos espelhos, os vidros e as telas têm representação simplificada.
- **Iluminação.** O arquivo inclui o primeiro sol da planta e as luminárias, com cor, posição e direção. Lâmpadas pontuais permanecem pontuais. Discos e fitas direcionais usam cones. A intensidade é aproximada e todos os circuitos de iluminação são exportados ligados. Ajuste as potências e recalcule a luz no destino. A TV não entra como luminária.

As etapas 1 e 2 da [issue #24](https://github.com/VictorCarvalho16/apartamento-3d/issues/24) cobrem a cena estática. A paisagem do navegador, a luz pré-calculada, o controle de circuitos, as colisões e a navegação da visita ficam fora do GLB. A ferramenta não altera a planta nem recalcula o bake.

## Conferir

Gere os dois arquivos e execute os testes na raiz do repositório.

```sh
npm run exportar -- apartamento estudio
node tools/testar-glb.mjs
node tools/conferir-imagem.mjs --so F7
blender -b --factory-startup --python-exit-code 1 -P tools/conferir-glb.py -- exportados/apartamento.glb exportados/estudio.glb
```

No macOS, se o Blender não estiver no PATH, use `/Applications/Blender.app/Contents/MacOS/Blender` no lugar de `blender`. O teste Node compara hierarquia, limites, pivôs, triângulos, imagens, luzes e assinatura da cena com as plantas. O teste Blender abre cada arquivo em uma cena vazia e verifica a importação e a conversão de eixos.

Para a validação independente do formato, abra os arquivos no [glTF Validator da Khronos](https://github.khronos.org/glTF-Validator/). A ferramenta de validação é externa ao exportador.
