# Apartamento 3D

Apartamento navegável: quarto, sala com jantar e cozinha integrada, banheiro e varanda. Feito em WebGL2. Bibliotecas e assets de terceiros são permitidos, com a origem e a licença anotadas. Hoje as imagens são as texturas da madeira, dos tecidos, do couro, do tapete, do mármore e do cimento, feitas a partir de [Stretch Poplin](https://polyhaven.com/a/stretch_poplin), [Rough Linen](https://polyhaven.com/a/rough_linen), [Terry Cloth](https://polyhaven.com/a/terry_cloth), [Leather White](https://polyhaven.com/a/leather_white), [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01), [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) e [Hessian 230](https://polyhaven.com/a/hessian_230), do Poly Haven (CC0), e de [Marble 012](https://ambientcg.com/a/Marble012), [Concrete 034](https://ambientcg.com/a/Concrete034) e [Fabric 085](https://ambientcg.com/a/Fabric085), do ambientCG (CC0). O céu do dia e da tarde, na vista das janelas, vem de [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), de Greg Zaal e Jarod Guest, e de [Evening Road 01](https://polyhaven.com/a/evening_road_01_puresky), de Sergej Majboroda e Jarod Guest, ambas do Poly Haven (CC0); a cidade, a serra e as árvores continuam desenhadas por código.

**Abrir no navegador:** https://victorcarvalho16.github.io/apartamento-3d/

Para rodar no seu computador:

```bash
npm start
```

Depois abra o endereço que aparece no terminal (http://localhost:5173, ou a próxima porta livre).

## Controles

| Tecla | Ação |
| --- | --- |
| W A S D ou setas | andar |
| Mouse | olhar |
| Shift / C | andar mais rápido / agachar |
| E ou clique | acender ou apagar o que está na mira |
| 1 a 9 | luzes e TV do cômodo onde você está; os botões embaixo e a tela inicial mostram quais |
| T | dia, entardecer, noite (ou as horas da planta, com [sol real](docs/planta.md#sol-real)) |
| + e − | aproximar e afastar, até 3× (a roda do mouse também) |
| H | esconder a interface |
| Esc ou botão Menu | pausar e trocar a qualidade |

Para abrir no celular, rode `npm run celular` e acesse o endereço de rede que aparece no terminal, com o aparelho no mesmo Wi-Fi. No celular, use o analógico na esquerda da tela para andar (quanto mais longe do centro, mais rápido) e arraste na direita para olhar. A barra à direita controla o zoom.

## Qualidade

Na tela inicial e no Menu há cinco opções: Automática, Alta, Média, Baixa e Mínima. A Automática mede o aparelho e escolhe; as menores pesam menos na placa de vídeo, na memória e na rede. Os detalhes estão em [Uso de rede e escala](docs/rede-e-escala.md).

## Como funciona

- **Planta:** cada imóvel é um arquivo em `plantas/`, com cômodos, portas, janelas, luzes e móveis. `src/planta.js` deduz dele colisão, reflexos, botões e entrada de luz, `src/conferir.js` aponta erros e `src/casca.js` constrói paredes e aberturas.
- **Móveis:** `src/moveis/` tem 95 peças com medidas e cores ajustáveis, reunidas em `src/catalogo.js`. `src/pecas.js` coloca cada uma no lugar, `src/parts.js` tem as formas comuns, `src/geometry.js` gera as malhas e `src/scene.js` junta tudo.
- `tools/bake.mjs` calcula a iluminação global com ray tracing na CPU e grava em `tools/luz/`. Depois, `tools/luz.mjs` divide o resultado em arquivos por cômodo e por qualidade, em `assets/luz/`. Cada circuito de luz é calculado em separado, e por isso liga e desliga em tempo real.
- `src/renderer.js` e `src/shaders.js` desenham a cena: sombra do sol, reflexos por cômodo, espelhos, vidros, sombra de contato, bloom e exposição automática. Só os cômodos visíveis pelas portas são desenhados. `src/paisagem.js` cria a vista das janelas, uma cidade ilustrativa diferente para cada imóvel.
- `src/textures.js` cria madeira, mármore, cimento, tecidos e quadros ao carregar a página.
- `src/loader.js` e `src/luz-worker.js` baixam a luz por cômodo, primeiro o que está na tela. `src/quality.js` tem os níveis de qualidade.
- Na qualidade Alta, a imagem é desenhada em até 1080p (1920 × 1080 pixels no total) com antialiasing 4x. Se a máquina não sustentar 60 quadros por segundo, a resolução interna cai sozinha.

Mudou um móvel? A página avisa que a luz ficou desatualizada até você refazer o cálculo com `npm run bake`, que leva alguns minutos (`node tools/bake.mjs apartamento 0.1` faz um rascunho rápido). Para outra planta, use o nome dela: `node tools/bake.mjs estudio`. Para mudar só o tamanho dos arquivos de luz, ajuste `LEVELS` em `tools/luz.mjs` e rode `npm run luz`, que leva 30 segundos.

## Usar com IA

O projeto traz instruções (`AGENTS.md`) e Skills (`.claude/skills/`) para ferramentas de IA criarem e editarem imóveis. Abra a pasta no Claude Code, Cursor, Copilot ou Codex e peça, por exemplo, "crie um apartamento de 50 m² com dois quartos". Veja [Usar com IA](docs/ia.md).

## Documentos

Tudo também está em página, em `/docs/`: https://victorcarvalho16.github.io/apartamento-3d/docs/

- [Início](docs/inicio.md): como criar um imóvel e todos os comandos.
- [O arquivo de planta](docs/planta.md): como criar um imóvel novo.
- [Biblioteca de móveis](docs/moveis.md): como usar as peças e criar outras.
- [Catálogo](docs/catalogo.md): as 95 peças, com tamanhos, limites, cores e materiais.
- [Uso de rede e escala](docs/rede-e-escala.md): quanto a página baixa, os níveis de qualidade e a estimativa para 400 m².
- [Transformar em engine](docs/engine.md): esforço, ganho e plano para reaproveitar o projeto em outros imóveis.
- [Exportar para Blender, Unity e outros](docs/exportacao.md): o que passa, o que dá trabalho e o esforço por etapa.
