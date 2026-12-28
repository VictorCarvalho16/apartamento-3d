---
name: ver-imovel
description: Tira fotos de um imóvel do projeto e confere se está tudo no lugar, sem abrir a janela do navegador. Use para mostrar como ficou um cômodo, comparar antes e depois, ver de dia ou de noite, revisar uma planta ou investigar um móvel que parece errado.
---

# Ver um imóvel

```bash
node tools/conferir.mjs <id> --mapa                     # erros, avisos e desenho do chão
node tools/foto.mjs <id>                                # duas fotos por cômodo
node tools/foto.mjs <id> sala quarto --hora noite       # só alguns cômodos; dia, tarde ou noite; com solReal, 9h, 13h...
node tools/foto.mjs <id> --de 4,0.5 --para 0,1.8        # de um ponto, olhando para outro (x,z ou x,y,z)
node tools/foto.mjs <id> sala --luzes teto,abajur       # escolhe o que está aceso; "nenhuma" apaga tudo
node tools/foto.mjs <id> varanda --altura 41            # paisagem vista de um piso a 41 m da rua
```

A imagem vai para `fotos/`, que não entra no repositório, e o comando escreve o caminho. **Abra a imagem e olhe** antes de dizer como ficou; depois mostre-a à pessoa. Para guardar o antes e o depois, use `--saida fotos/antes.jpg`.

## Ler o resultado

- Cada foto traz o cômodo e o ponto da câmera em `(x, z)`. Use-o como `--de` para refazer a mesma vista ou se aproximar.
- "Luz provisória" é mais escura, sem sombras suaves nem luz rebatida. Não julgue a iluminação por ela, só posição, tamanho e cor.
- De dia, só aparece aceso o que está em `acesas`; cômodo sem janela é a exceção, com a luz dele ligada. Use `--luzes` para escolher.
- No mapa, `#` é obstáculo, `.` é chão livre, `?` é livre mas isolado e `@` é o início. Ele já desconta o corpo de quem anda, então os móveis parecem 20 cm maiores.
- Câmera dentro de um móvel mostra faces por dentro. Mude o `--de`.
- "Não encontrei o Chrome": instale um navegador baseado em Chromium ou use `CHROME=/caminho/do/programa`.

## O que procurar

Móvel de costas ou atravessado, objeto flutuando ou afundado, quadro ou TV atrás de outra peça, passagem apertada, porta que abre sobre um móvel, cores que brigam, canto vazio. Relate o que viu, com o `id` da peça, e corrija se foi isso que pediram (Skill `editar-imovel`).
