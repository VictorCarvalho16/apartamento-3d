---
name: dividir-trabalho
description: Divide uma entrega grande entre agentes - implementadores isolados, validadores independentes e um integrador - com contrato, dono por arquivo e metas de verificação. Use quando a pessoa pedir para separar o trabalho, usar vários agentes ou definir metas de verificação para uma entrega.
---

# Dividir o trabalho entre agentes

Vale a pena quando há duas ou mais partes que não mexem nos mesmos arquivos. Uma mudança pequena é mais rápida em um agente só.

## 1. Escrever o contrato antes do código

Em um documento em `docs/` (exemplo: `docs/visita.md`):

- **Objetivo** em uma frase, do ponto de vista de quem usa.
- **Metas** numeradas. Cada uma diz o que se observa e qual é a prova. "Ficar bom" não é meta; "em 375 px nada passa da largura" é.
- **Donos:** cada arquivo em uma linha só. Dois donos para um arquivo é sinal de corte errado.
- **Contrato:** funções, dados e marcas que uma parte espera da outra.

## 2. Criar o conferidor

Um comando em `tools/` que teste as metas automáticas e saia com código 1 se alguma falhar, como `tools/conferir-visita.mjs`. Ele nasce antes das partes e falha no começo. O que depende de gosto fica como meta de olhar.

## 3. Distribuir

| Papel | Definição | Quantos | Escreve em |
| --- | --- | --- | --- |
| Implementador | `.claude/agents/implementador.md` | um por parte, ao mesmo tempo | só os arquivos dele |
| Integrador | `.claude/agents/integrador.md` | um; em geral a sessão principal | base, contrato, conferidor |
| Validador | `.claude/agents/validador.md` | um ou dois, depois de integrar | nada do projeto |

No pedido a cada um: a parte, os arquivos dele, o documento do contrato, as metas e o que já se sabe. Sem isso ele redescobre tudo.

Se a base já está em um commit, dê a cada implementador uma cópia própria (worktree). Se não está, eles trabalham na mesma pasta, e a separação é a tabela de donos.

## 4. Fechar o ciclo

Implementar → integrar → conferidor verde → validar → corrigir → conferidor de novo. Quem escreveu não valida. Pare quando todas as metas tiverem prova; o que sobrar sem prova vai escrito na entrega.
