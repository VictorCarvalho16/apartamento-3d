# Luminárias, fachos e cenas · #61

As luzes de teto usam perfis no formato IES (LM-63-2002), aplicados no cálculo da luz. O perfil muda só a direção: a tabela é normalizada para emitir o mesmo fluxo de uma superfície difusa.

## Perfis

Os arquivos de `tools/ies/` são do projeto, gerados por fórmula com `node tools/gerar-ies.mjs`. Não são medições de laboratório nem cópia de arquivo de fabricante, e por isso não têm licença de terceiros.

| Perfil | Facho (50%) | Campo (10%) |
| --- | --- | --- |
| `spot-24` | 24° | 44° |
| `spot-36` | 36° | 62° |
| `downlight-60` | 60° | 96° |
| `downlight-90` | 90° | 132° |

## Fontes do apartamento

A intensidade é a força relativa do motor, não lúmens.

| Circuito | Fonte | Perfil | Temperatura | Força |
| --- | --- | --- | --- | --- |
| `teto` | plafon do quarto | difuso | 3000 K | 30 |
| `abajures` | dois abajures | esfera com cúpula | 2700 K | da peça |
| `mesa` | luminária da escrivaninha | difuso | 3500 K | 26 |
| `sala` | cinco embutidos | `spot-36`, inclinados 25° a 30° para as paredes | 3000 K | 125 |
| `luminaria` | luminária de piso | esfera com cúpula | 2700 K | da peça |
| `jantar` | dois pendentes | esfera | 2700 K | 0,75 |
| `cozinha` | três embutidos | `downlight-60` | 3500 K | 62 |
| `bancada` | fita sob o armário | difuso | 4000 K | 34,1 |
| `banheiro` | embutido central e o do box | `downlight-90` e `downlight-60` | 3800 K | 24 |
| `varanda` | um embutido | `downlight-60` | 3000 K | 70 |

A câmera trata 4000 K como branco. Uma cor escrita em `cor` no circuito vale mais que `kelvin`.

## Conferir

```bash
node tools/testar-luzes.mjs
```

Confere os arquivos contra as fórmulas, os ângulos de facho e campo, o fluxo, a direção dos spots da sala, os circuitos e as cenas.
