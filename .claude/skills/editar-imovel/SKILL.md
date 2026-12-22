---
name: editar-imovel
description: Muda um imóvel que já existe em plantas/ - trocar, mover, tirar ou acrescentar móveis, mudar cores, acabamentos, luzes, portas, janelas ou o tamanho de um cômodo. Use quando a pessoa pedir qualquer alteração de decoração, layout ou reforma em um imóvel do projeto.
---

# Editar um imóvel

1. **Ache o que mudar.** Rode `node tools/conferir.mjs <id>` para saber o estado de partida e procure a peça na planta pelo `id` ou pelo `tipo`. Se "a mesa" ou "a luz" puder ser mais de uma, olhe uma foto do cômodo (`node tools/foto.mjs <id> <cômodo>`) antes de perguntar.
2. **Consulte a peça:** `node tools/catalogo.mjs <tipo>` mostra ajustes, limites e tamanho.
3. **Mude só o pedido**, uma linha por item, no formato do arquivo. Lembre que:
   - quem tem `base` acompanha o móvel de apoio. Ao tirar ou trocar um móvel, procure `"base": "<id>"` e resolva os objetos que estavam nele;
   - mudar o tamanho de um cômodo desloca o que encosta nas paredes, os vizinhos (parede de 0.15) e as aberturas;
   - luz nova entra em um `circuito` existente, ou ganha um botão próprio.
4. **Confira e olhe:** `node tools/conferir.mjs <id>` e depois a foto do cômodo. Compare os avisos com os de antes: só os novos são culpa da mudança.
5. **Conte o efeito na luz.** Posição ou cor: a página abre com a luz antiga e avisa. Tamanho ou quantidade de peças: volta para a provisória. Junte as mudanças e calcule uma vez no fim (Skill `calcular-luz`).

## Cuidado com o apartamento

`plantas/apartamento.json` é a página inicial do site. Qualquer mudança nele exige recalcular a luz antes de publicar. Diga isso antes de mudar. Para experimentar, copie para outro `id`, e troque também o `id` dentro do arquivo.

## Trocas comuns

| Pedido | Onde |
| --- | --- |
| cor da parede | `paredes` do cômodo: `{"lado": "norte", "cor": "sage"}` |
| piso | `piso`: `{"mat": "floor", "cor": "oak"}`; materiais em `node tools/catalogo.mjs cores` |
| cor de um móvel | `ajustes`, com o nome certo do catálogo (`cor`, `madeira`, `tecido`…) |
| luz mais quente ou forte | no circuito, `cor: [r, g, b]`; na peça, `forca` |
| luz acesa ao entrar | `acesas`; ao anoitecer, `noite` |
| onde a visita começa | `inicio` |
