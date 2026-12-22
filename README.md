# Apartamento 3D

Apartamento navegável: quarto, sala com jantar e cozinha integrada, banheiro e varanda. Feito em WebGL2 puro: sem bibliotecas, sem `npm install`, sem imagens ou modelos externos.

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
| 1 a 5 | luzes e TV do cômodo onde você está (os botões embaixo mostram quais) |
| T | dia, entardecer, noite |
| + e − | aproximar e afastar, até 3× (a roda do mouse também) |
| H | esconder a interface |
| Esc ou botão Menu | pausar e trocar a qualidade |

Para abrir no celular, rode `npm run celular` e acesse o endereço de rede que aparece no terminal, com o aparelho no mesmo Wi-Fi. No celular, use o analógico na esquerda da tela para andar (quanto mais longe do centro, mais rápido) e arraste na direita para olhar. A barra à direita controla o zoom.

## Qualidade

Na tela inicial e no Menu há cinco opções: Automática, Alta, Média, Baixa e Mínima. A Automática mede o aparelho e escolhe; as menores pesam menos na placa de vídeo, na memória e na rede. Os detalhes estão em [Uso de rede e escala](docs/rede-e-escala.md).

## Como funciona

- `src/layout.js` tem a planta: medidas, portas, vidros, espelhos e luzes. Cada cômodo tem seu arquivo: `bedroom.js`, `social.js` (sala, jantar, entrada e varanda), `kitchen.js` e `bathroom.js`, com peças comuns em `parts.js`. `src/scene.js` junta tudo e define os obstáculos; `src/geometry.js` gera as malhas.
- `tools/bake.mjs` calcula a iluminação global com ray tracing na CPU e grava `tools/luz-mestre.bin`. Depois, `tools/luz.mjs` divide o resultado em arquivos por cômodo e por qualidade, em `assets/luz/`. São doze grupos de luz calculados em separado, e por isso cada um liga e desliga em tempo real.
- `src/renderer.js` e `src/shaders.js` desenham a cena: sombra do sol, reflexos por cômodo, espelhos, vidros, bloom e exposição automática. Só os cômodos visíveis pelas portas são desenhados.
- `src/textures.js` cria madeira, mármore, cimento, tecidos e quadros ao carregar a página.
- `src/loader.js` e `src/luz-worker.js` baixam a luz por cômodo, primeiro o que está na tela. `src/quality.js` tem os níveis de qualidade.
- Na qualidade Alta, a imagem é desenhada em até 1080p (1920 × 1080 pixels no total) com antialiasing 4x. Se a máquina não sustentar 60 quadros por segundo, a resolução interna cai sozinha.

Mudou um móvel de lugar? Refaça a luz com `npm run bake`, que leva alguns minutos (`node tools/bake.mjs 0.1` faz um rascunho rápido). Para mudar só o tamanho dos arquivos de luz, ajuste `LEVELS` em `tools/luz.mjs` e rode `npm run luz`, que leva 30 segundos.

## Documentos

- [Uso de rede e escala](docs/rede-e-escala.md): quanto a página baixa, os níveis de qualidade e a estimativa para 400 m².
- [Transformar em engine](docs/engine.md): esforço, ganho e plano para reaproveitar o projeto em outros imóveis.
- [Exportar para Blender, Unity e outros](docs/exportacao.md): o que passa, o que dá trabalho e o esforço por etapa.
