# Paisagem e tratamento de imagem (#62 e #65)

Comparar a paisagem em três horários e escolher a curva de cor sem mudar a posição, luz ou exposição de entrada.

- P1. A varanda mostra copas, fachadas variadas e horizonte. Comparar frente e lateral nos três horários com a referência 288d699 usando o ACES original nas duas versões. Conferir estabilidade das luzes, retidão das fachadas e paralaxe ao andar.
- P2. Abrir em Alta e Mínima e preservar F9. Usar área ilustrativa, respeitando andar, momentos, perfis e semente.
- C1. Expor atual, AgX e ACES recalibrado nos três horários. A mesma câmera deve manter a exposição ao alternar. Abrir com ACES recalibrado por padrão.
- C2. Inspecionar brancos, cor e textura na sala e na cama. Medir a área estourada com a máscara F2 e verificar F3.
- I1. O comparador separa a troca de paisagem da troca de tratamento. Capturas diretas da engine, mesma resolução por vista.

## Divisão
- Paisagem controla src/paisagem.js. Manter as exportações, uniforms e integração WebGL2 atuais.
- Cor controla src/shaders.js e src/renderer.js. Exportar TRATAMENTOS como array de strings ['atual','agx','aces']. Atribuir casa.R.tratamento a um dos nomes antes de render para alternar sem recarregar. Aceitar ?tratamento=agx ou aces. Padrão aces. Nenhuma alteração no bake ou na leitura de exposição.
- Integração controla docs/paisagem-cor.md e tools/comparar-paisagem-cor.mjs. As metas F1, F2, F3 e F9 usam tools/conferir-imagem.mjs. Desempenho fica na #74.

## Como comparar

1. Rodar `node tools/comparar-paisagem-cor.mjs --base /caminho/da/referencia` com a cópia de 288d699.
2. Rodar `node tools/comparar-paisagem-cor.mjs` no projeto atualizado. Usar o mesmo Chrome nas duas etapas.
3. Abrir `fotos/paisagem-cor/comparar.html` ou os painéis `paisagem.jpg` e `tratamentos.jpg`. O comparador funciona offline. Para abrir diretamente no tratamento de cor, acrescentar `#cor` ao endereço do comparador.
4. Na visita 3D, usar `/?tratamento=agx`, `/?tratamento=aces` ou `/?tratamento=atual`. Sem parâmetro ou com um nome desconhecido, a visita usa ACES recalibrado. O valor `atual` mantém o ACES original para comparação. A vista é ilustrativa.

O comparador trava a exposição e o balanço de branco de cada vista externa nos valores da referência. Nas demais poses, usa a medição da cena nova. As três curvas recebem o mesmo quadro linear. A imagem de referência mantém a curva ACES e o contraste original. AgX comprime os realces e reduz a saturação. O ACES recalibrado aumenta a leitura das sombras e comprime os realces antes da curva, com reforço de saturação nos meios-tons. A adaptação acontece antes dessa escolha.

`medidas.json` contém exposição, balanço de branco e percentual de pixels com os três canais ≥ 250 antes da compressão JPEG. Nas quatro regiões diurnas da F2, o comparador usa os retângulos inteiros em 960 × 600 e verifica o limite de 0,5%. A F2 oficial desconsidera as quatro últimas linhas e colunas de cada região para comparar as dobras. As demais imagens usam o quadro inteiro como informação. A verificação oficial de F2 e F3 permanece em `node tools/conferir-imagem.mjs --so F1,F2,F3,F9`.

A paisagem guarda as copas próximas em 31,25% da altura da textura. Dois canais guardam vermelho e verde pré-multiplicados, o terceiro guarda cobertura. O azul dessas copas é aproximado conforme o horário. A vegetação próxima e os edifícios se deslocam separadamente. São duas distâncias de referência para a paralaxe, sem reconstrução individual da geometria urbana.
