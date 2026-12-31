# Engine de interiores 3D

Imóveis navegáveis em WebGL2. Cada imóvel é um arquivo em `plantas/`; paredes, colisão, luzes, botões e móveis saem dele. Responda e escreva comentários em português do Brasil.

## Decisão e aprovação

- **Antes de cada nova implementação**, apresente duas opções e aguarde a escolha do usuário para começar a implementar.
- **Em toda alteração visual**, capture e mostre imagens do antes e do depois com o mesmo enquadramento. Após mostrar a comparação, aguarde a confirmação explícita do usuário para fazer o commit.

## Ciclo de trabalho

1. Mude `plantas/<id>.json` (ou a peça, em `src/moveis/`).
2. `node tools/conferir.mjs <id>` até ficar sem erros. Leia cada aviso: corrija ou diga por que é intencional. `--mapa` desenha o chão.
3. `node tools/foto.mjs <id> <cômodo>` e **olhe a imagem** gerada em `fotos/`. O conferidor não vê gosto, proporção nem móvel virado para a parede.
4. Só com a planta aprovada, `node tools/bake.mjs <id>` (minutos de processador no máximo).

Consulte `node tools/catalogo.mjs <peça>` antes de usar uma peça; não adivinhe nomes de ajustes nem limites.

## Skills

Antes de começar uma destas tarefas, abra o arquivo correspondente:

- imóvel novo: `.claude/skills/criar-imovel/SKILL.md`
- mudar um imóvel: `.claude/skills/editar-imovel/SKILL.md`
- ver o resultado: `.claude/skills/ver-imovel/SKILL.md`
- móvel novo na biblioteca: `.claude/skills/criar-movel/SKILL.md`
- luz definitiva: `.claude/skills/calcular-luz/SKILL.md`
- entrega grande, dividida entre agentes: `.claude/skills/dividir-trabalho/SKILL.md`

Mudou algo em `visita/`? As metas e o contrato estão em `docs/visita.md`; `node tools/conferir-visita.mjs` precisa passar. Mudou a imagem do 3D (sombreado, texturas, peças)? As de `docs/fotorrealismo.md`, com `node tools/conferir-imagem.mjs`.

## Coordenadas

- Metros. `x` cresce para o leste, `z` para o **sul**, `y` para cima. Norte é `-z`.
- `giro` é para onde a **frente** olha: 0 sul, 90 leste, 180 norte, 270 oeste.
- Móvel encostado na parede oeste olha para o leste: `"em": [<x da parede>, z], "giro": 90`. Na leste, 270; na norte, 0; na sul, 180.
- Peças de encostar são posicionadas pelo meio da borda de trás; as soltas, pelo centro. O catálogo diz qual.
- Com `base`, `em` e `giro` são relativos ao móvel de apoio, e o `z` local cresce para a frente dele.

## Regras

- **Bibliotecas e assets de terceiros são permitidos** (modelos, texturas, HDRIs e afins) quando melhorarem o realismo. Anote a origem e a licença de cada um, que precisa permitir o uso em site público.
- **No mínimo 30 FPS** (33,3 ms por quadro) em um Apple M1, na qualidade Média, em janela de 1920×1080. Mudou `src/renderer.js` ou `src/shaders.js`? Meça.
- **Nada de um imóvel específico em `src/`.** O que é do imóvel fica na planta.
- **Não mude `plantas/apartamento.json`, a ordem dos seus itens nem as peças que ele usa sem avisar:** a luz dele, já calculada, depende da ordem e do tamanho de cada superfície.
- Não edite à mão o que é gerado: `assets/luz/`, `tools/luz/`, `docs/catalogo.json`, `docs/catalogo.md`, `docs/pecas/`, `assets/modelos/`, `src/moveis/modelos-indice.js` e `fotos/`.
- Arquivo novo em `src/` também entra na lista de `modulepreload` do `index.html`.
- Commit, publicação e apagar um imóvel, só quando a pessoa pedir. O site publicado sai da `main`.

## Onde está cada coisa

| Caminho | O que é |
| --- | --- |
| `plantas/` | os imóveis; `modelo.json` é o ponto de partida |
| `src/planta.js`, `src/conferir.js` | leem e validam a planta |
| `src/moveis/`, `src/catalogo.js` | biblioteca de peças |
| `src/modelos.js`, `assets/modelos/` | modelos 3D importados, baixados só por quem usa |
| `src/casca.js`, `src/pecas.js`, `src/scene.js` | constroem paredes e colocam as peças |
| `src/renderer.js`, `src/shaders.js` | desenham |
| `src/paisagem.js` | vista das janelas |
| `tools/` | conferir, catálogo, fotos e cálculo da luz |
| `visita/` | página de venda: apartamento, prédio, bairro e contato |
| `docs/planta.md`, `docs/moveis.md` | formato completo da planta e das peças |
