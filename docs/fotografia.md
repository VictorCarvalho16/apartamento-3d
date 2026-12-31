# Fotografia arquitetônica · #54

Entre na visita e pressione **F** ou selecione **Foto**. Escolha uma vista ou enquadre do ponto atual. Arrastar muda o giro e o deslocamento vertical. Em **Ajustes**, escolha a lente, a altura, o horário, o deslocamento e as guias. Toque na imagem para recuperar os controles ocultos. **Esc**, **F** ou **Sair** devolvem a câmera de navegação. Com o mouse solto, arraste para olhar.

**PNG 4K** grava a área de 3840 × 2160 do canvas sem os controles. Em telas de outra proporção o primeiro toque mostra a prévia 16∶9 a partir da mesma posição. A prévia é desenhada no teto de pixels do nível ativo (1600 × 900 na Média), qualquer que seja a tela. A exportação conserva o nível de qualidade ativo. Use Alta para comparar com as imagens de revisão. Se a GPU limitar o buffer, a exportação falha. As imagens verticais nativas do comparador são um teste separado.

## Evidências da B3

Pares em qualidade Alta, de dia, no Chrome 159 em Apple M1. Cada lado mantém a resolução indicada. A câmera inclinada à esquerda e a nivelada à direita usam a mesma posição, lente, exposição e alvo central. As guias ciano marcam colunas fixas para comparar as verticais. As pranchas usam WebP.

| Ambiente | Paisagem | Retrato |
| --- | --- | --- |
| Sala | [1366×768](fotografia-54/sala-1366x768.webp) | [390×844](fotografia-54/sala-390x844.webp) |
| Quarto | [1366×768](fotografia-54/quarto-1366x768.webp) | [390×844](fotografia-54/quarto-390x844.webp) |
| Banheiro | [1366×768](fotografia-54/banheiro-1366x768.webp) | [390×844](fotografia-54/banheiro-390x844.webp) |

## Modelo de câmera

As composições ficam em `plantas/fotografias/vistas.json`, agrupadas pelo id da planta. Uma vista tem id, nome, em [x,z], giro em graus, altura em metros, mm (distância focal), dx e dy em milímetros. O campo comodo identifica a zona física quando difere do id. retrato é a composição vertical. A orientação é escolhida ao selecionar a vista. Redimensionar a janela mantém a posição. Imóveis sem presets abrem com a vista atual.

A projeção usa um sensor de 36 × 24 mm girado em retrato, com recorte central para a proporção de saída. O deslocamento positivo move o quadro para a direita e para cima. O centro óptico em pixels, com origem inferior esquerda, é (W × (0,5 − sx), H × (0,5 − sy)). A reconstrução de profundidade e a reprojeção de contatos usam esse mesmo centro. A projeção das sondas cúbicas permanece simétrica.

## Critérios de enquadramento

A composição B3 da sala usa 24 mm nas duas orientações. A posição de chegada da visita continua definida separadamente. A comparação sem correção mira o mesmo ponto central de B por giro e inclinação, inclusive quando há deslocamento horizontal.

O teste local projeta todos os vértices do sofá e exige pelo menos 2% de margem em cada lado na opção B. Também verifica um ponto do assento, um do piso e um da passagem nas duas opções. Essas verificações detectam cortes pelo quadro. A oclusão por outros móveis e a legibilidade ainda exigem inspeção das imagens.

Com `--navegador`, o teste percorre os seis presets nas duas orientações, troca o horário, verifica o retorno durante uma transição de zoom e aciona o botão de exportação com guias visíveis. O PNG obtido do botão é gravado em `fotos/revisao54/exportacao-sala-noite.png` para conferir se as guias e o painel ficaram fora da imagem.

## Rodada aprovada B3

Os presets ativos ficam em `plantas/fotografias/vistas.json`. Em paisagem, sala, quarto e varanda conservam a B2. Em retrato, o banheiro conserva a B2. A chegada da visita segue independente.

Abra `fotos/final54b3/index.html` para comparar B2, B3, B3 sem correção e Cycles B3. No lote, os nomes iniciados por `B-` correspondem à B3. O arquivo `registro.json` identifica a origem de cada PNG e seu SHA-256. O ZIP fica em `fotos/final54b3.zip`. Essas saídas são locais e ignoradas pelo Git.

A série reaproveita os 36 controles B2, os três resultados das 14 combinações de vista, horário e resolução sem mudança e as 16 capturas aprovadas na prévia. As demais capturas usam os circuitos, a exposição e o balanço de branco dos mesmos pares da B2.

## Preservação das rodadas anteriores

O comparador B1 está em `fotos/fotografia54/index.html` e o B2 em `fotos/recomposicao54/index.html`. Para conferir os originais B1 sem renderizar, use `node tools/comparar-fotografia.mjs --recompor --verificar`.

Os comandos de revisão abaixo geram séries nos caminhos históricos. Execute-os em uma cópia separada para preservar os lotes existentes. A opção `--recompor` lê B1 e grava em `fotos/recomposicao54` usando os presets ativos.

## Revisão reproduzível

Na raiz do projeto, execute `npm run revisar-fotografia`. O comando baixa a main numa pasta temporária e conserva a branch de trabalho. Ele procura o Python do PR #81 em `/tmp/cycles60/bin/python`, com opção de indicar outro executável pela variável `PYTHON_CYCLES`. A comparação WebGL2 pode ser gerada mesmo se o Blender estiver indisponível. O ZIP completo exige as referências Cycles. Os testes da visita e de luz podem registrar pendências independentes das capturas, como mudanças locais em src/ (V8) e um mestre de luz divergente (F7).

Para executar as etapas individualmente, usar uma cópia limpa da main atualizada em `../main-54`. A cópia de referência precisa conter o PR #81. Rodar na raiz do projeto, com Chrome, Node e Python com bpy 4.5.3 e NumPy disponíveis.

```sh
node tools/conferir.mjs apartamento
node tools/conferir-fotografia.mjs --navegador
node tools/conferir-imagem.mjs --base ../main-54
node tools/conferir-imagem.mjs --fotos fotos/revisao54
node tools/conferir-visita.mjs --fotos
node tools/comparar-fotografia.mjs ../main-54
node tools/exportar-referencia.mjs fotos/cena54 fotos/fotografia54/3840x2160
for formato in 3840x2160 390x844 1366x768; do
  python3 tools/referencia-cycles.py fotos/cena54 --fotografia "fotos/fotografia54/$formato" || exit 1
done
node tools/comparar-fotografia.mjs --zip
```

O comparador abre em `fotos/fotografia54/index.html`. O ZIP reúne os PNGs originais, as poses e o registro da execução. As guias ajustáveis ficam sobre as imagens. Em 100%, um pixel do arquivo corresponde a um pixel físico da tela.

* Main usa o código da referência com a óptica livre em cada ponto de teste. A chegada original da #9 é conferida separadamente na visita.
* A usa altura de 1,40 m, lente de 28 mm e deslocamento vertical de −2,5 mm.
* B usa a composição salva para a orientação escolhida. A variante inclinada mantém posição e lente de B e mira o mesmo centro vertical. As quatro lentes avulsas isolam a distância focal.
* Cycles usa a malha exportada, materiais aproximados e a câmera de B. O comparador mantém horário, circuitos, exposição e balanço de branco por cena.

Verificar batentes, mobiliário, áreas encobertas pelos controles e conexão com a varanda. A aprovação visual e o teste de cinco segundos com visitantes da #9 permanecem separados dos testes automatizados.
