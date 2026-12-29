# Engine de interiores 3D

Você descreve um imóvel em um arquivo e ele abre no navegador: dá para andar, acender as luzes e mudar a hora do dia. Não há bibliotecas nem `npm install`.

## Ver funcionando

- [Apartamento](../): 68 m², com quarto, sala, cozinha, banheiro e varanda.
- [Estúdio](../?planta=estudio): outro imóvel, com as mesmas peças em outros tamanhos.
- [Modelo](../?planta=modelo): dois cômodos simples, para copiar e começar. Abre com a luz provisória, mais escura, como todo imóvel antes do cálculo.

## Começar

É preciso ter o [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm start
```

Abra o endereço que aparece no terminal. Para criar o seu imóvel:

1. Copie `plantas/modelo.json` para `plantas/meu-imovel.json` e troque o `id` para `meu-imovel`.
2. Mude cômodos, portas e móveis, seguindo [a planta](planta.md) e [os móveis](moveis.md).
3. Rode `npm run conferir -- meu-imovel`, que aponta erros e móveis mal colocados.
4. Veja em `http://localhost:5173/?planta=meu-imovel`.
5. No fim, calcule a luz definitiva com `npm run bake -- meu-imovel`.

Se você usa uma IA para programar, peça a ela: "crie um imóvel com dois quartos e cozinha aberta". O projeto já traz as instruções de que ela precisa. Veja [usar com IA](ia.md).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm start` | abre o servidor local |
| `npm run celular` | o mesmo, acessível pelo celular na mesma rede Wi-Fi |
| `npm run conferir -- nome` | aponta erros, móveis mal colocados, portas tapadas e luz desatualizada. `--mapa` desenha o chão em texto |
| `npm run catalogo -- sofa` | mostra os ajustes e limites de uma peça |
| `npm run foto -- nome sala` | salva em `fotos/` duas imagens do cômodo. Precisa do Chrome, Edge ou Chromium |
| `npm run fotos-pecas -- sofa` | refaz a foto de uma peça no catálogo; sem nome, refaz todas, em uns 5 minutos |
| `npm run bake -- nome 0.1` | rascunho da luz, em cerca de um minuto |
| `npm run bake -- nome` | luz final, em alguns minutos |

## Documentos

- [A planta](planta.md): o formato do arquivo que descreve um imóvel.
- [Os móveis](moveis.md): como usar as peças e criar outras.
- [Catálogo](catalogo.md): todas as peças e seus ajustes.
- [Usar com IA](ia.md): Claude, Codex, Cursor, Copilot e assistentes de conversa.
- [Origem das texturas](texturas.md): autor e licença de cada imagem.
- [Situação da engine](engine.md), [rede e escala](rede-e-escala.md) e [exportação](exportacao.md): decisões e limites do projeto.
