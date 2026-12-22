# Usar com ferramentas de IA

Um imóvel é um arquivo de texto com regras claras, e há comandos que dizem se ele está certo e mostram como ficou. Por isso uma IA consegue criar, conferir, olhar e corrigir sozinha.

## O que já vem pronto

| Arquivo | Para quem |
| --- | --- |
| `AGENTS.md` | regras e comandos do projeto, para qualquer agente de programação |
| `CLAUDE.md` | aponta para o `AGENTS.md`; é o arquivo que o Claude Code lê |
| `.claude/skills/` | cinco Skills, com o passo a passo das tarefas comuns |
| [`llms.txt`](../llms.txt) | índice da documentação, para IAs que leem páginas da web |
| [`docs/catalogo.json`](catalogo.json) | todas as peças e limites, para programas |

## As Skills

| Skill | Peça algo como |
| --- | --- |
| `criar-imovel` | "crie um apartamento de 50 m² com dois quartos" ou "monte esta planta" com uma imagem |
| `editar-imovel` | "troque o sofá por um verde e ponha uma mesa perto da janela" |
| `ver-imovel` | "mostre como ficou a sala à noite" |
| `criar-movel` | "crie uma cama de solteiro com gavetas" |
| `calcular-luz` | "a luz está desatualizada, refaça" |

A IA escolhe a Skill pelo pedido. No Claude Code também dá para chamar pelo nome, como `/criar-imovel loft com escritório e varanda`.

## Em cada ferramenta

Abra a pasta do projeto na ferramenta e faça o pedido.

- **Claude Code** (terminal, app ou editor): lê o `CLAUDE.md` e as Skills sozinho.
- **Cursor:** também encontra Skills em `.claude/skills/` ([documentação](https://cursor.com/docs/skills)).
- **GitHub Copilot** (agente no VS Code, terminal ou nuvem): também encontra Skills em `.claude/skills/` ([documentação](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)).
- **Codex:** lê o `AGENTS.md`, que diz qual Skill abrir em cada tarefa. Para elas aparecerem no menu dele, copie `.claude/skills` para `.agents/skills`, que é onde ele procura ([documentação](https://developers.openai.com/codex/skills)).
- **Outros agentes:** se a ferramenta não abrir o `AGENTS.md` sozinha, comece com "leia o AGENTS.md".

As Skills foram escritas no formato aberto `SKILL.md` e seus comandos foram testados. O uso dentro de Cursor, Copilot e Codex segue a documentação deles e ainda não foi testado neste projeto.

## Em um assistente de conversa

Claude, ChatGPT e outros, sem acesso à pasta, podem escrever a planta para você salvar. Use um que abra páginas da web e envie:

```text
Leia https://victorcarvalho16.github.io/apartamento-3d/llms.txt e os documentos
"A planta" e "Catálogo" que ele indica. Depois escreva o JSON de um imóvel com:
sala com cozinha aberta, dois quartos e um banheiro, cerca de 55 m².
Responda só com o JSON.
```

Salve a resposta em `plantas/`, com o mesmo nome do `id`, e rode `npm run conferir -- nome`. Se houver erros ou avisos, cole-os de volta na conversa.

## Pedir bem

- **Diga o tamanho e o que fica ao lado do quê.** "Sala de 4 por 5 m com a varanda ao norte" dá menos retrabalho do que "sala grande".
- **Imagem de planta baixa ajuda**, mas informe pelo menos uma medida real para a escala.
- **Peça para ver.** "Mostre fotos antes de calcular a luz" evita esperar pelo cálculo com um móvel no lugar errado.
- **Deixe a luz para o fim.** Enquanto você muda a planta, a luz provisória basta. Ela é mais escura e sem sombras suaves.

## Limites

- A IA não edita o imóvel dentro da página; ela muda o arquivo e você recarrega.
- Só existem as peças do catálogo. As que faltam precisam ser criadas por código, com a Skill `criar-movel`.
- Os [limites da planta](planta.md#limites) valem também para a IA: cômodos retangulares e um andar.
