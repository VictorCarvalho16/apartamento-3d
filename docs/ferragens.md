# Marcenaria e ferragens · #58

A opção B combina perfis modelados em metros com mapas de normais e rugosidade do metal escovado. A referência de montagem é a geometria dos móveis na revisão `2e40fc6`. As medidas dos acessórios são escolhas de modelagem compatíveis com esses apoios, sem vínculo com um fabricante.

| Conjunto | Encaixe e referência dimensional |
| --- | --- |
| Gabinete e cuba | Frentes de 18 mm com 4 mm entre gavetas e puxadores com 240 mm entre eixos. Filete de silicone na base da cuba, flange e vedação sob a tampa da válvula. |
| Torneiras | Canopla de 56 mm sobre junta de 58 mm. Saída com luva de aproximadamente 26 mm de diâmetro e tela recuada. A trama tem passo de 1,65 mm. |
| Box | Vidro de 8 mm entre vedações laterais, presilhas de 56 × 36 mm com parafusos sextavados e uma luva no encontro da barra superior. Mantém a abertura definida pela peça. |
| Rack | Contraface de 12 mm atrás das ripas. A pega de 100 mm avança 4 mm sobre a frente do móvel, dentro dos 20 mm reservados na ocupação. Rente às ripas, projeta uma sombra de contato curta. A versão lisa usa só a pega. |
| Cozinha | Chanfros de 2 mm no bordo de 42 mm da pedra. Fita aparente de 0,35 mm por lado deixa 2,3 mm livres nas juntas verticais de 3 mm. Rosetas de 21 mm nos puxadores, perfil sob as portas superiores e nervuras na válvula da pia. |

## Luz e materiais

Os acessórios usam `Builder.detalhe`. Cada grupo recebe uma amostra da superfície de apoio, sem gerar novos retângulos no atlas ou alterar os sorteios das outras peças. Isso limita a precisão das sombras indiretas nas frestas pequenas. A testeira usa o molde plano anterior para distribuir a luz. O relevo dos riscos é gerado na inicialização das texturas e filtrado com mipmaps. O custo adicional dos dois mapas RGBA8 é de aproximadamente 10,7 MiB quando a camada mede 1024 × 1024. O metal mantém a referência difusa de `metal`. A planta, os circuitos e os arquivos da iluminação permanecem iguais.

## Reprodução

Na raiz da branch, use Node.js 24, Git e Chrome ou Chromium com WebGL2. No macOS com Chrome no local padrão, as ferramentas selecionam o navegador automaticamente. Para outro executável, defina `CHROME`. Use um diretório livre para a cópia de referência.

```sh
git worktree add --detach ../base58 2e40fc6
node tools/conferir.mjs apartamento --mapa
node tools/testar-ferragens.mjs ../base58
node tools/testar-decoracao.mjs
node tools/conferir-imagem.mjs --base ../base58 --so F4,F5,F7
node tools/comparar-ferragens.mjs ../base58 fotos/base58 1366
node tools/comparar-ferragens.mjs . fotos/b58 1366
cp tools/revisar-ferragens.html fotos/
open fotos/revisar-ferragens.html
```

O comparador funciona localmente com os dois diretórios de PNG ao lado do HTML. Para repetir em 3840 × 2160, substitua 1366 por 3840 e troque a pasta de saída nas duas chamadas, preservando os nomes base58 e b58. O comando abaixo gera as duas resoluções da cozinha em subpastas separadas.

```sh
node tools/comparar-ferragens.mjs . fotos/final58 1366,3840 '^cozinha-'
```

Cada série completa inclui oito poses de dia e dois estados dos circuitos da sala, cozinha e banheiro. As demais luzes ficam desligadas. A exposição é fixa entre revisões para cada condição. No banheiro, usa 7 com luz acesa e 28 com luz apagada. Nas outras vistas, usa 4. Essas escolhas só valem para a captura. Compare as revisões na mesma condição. A ferramenta lê o canvas WebGL2 na qualidade Alta, escala 1, sem redimensionar o PNG.

## Verificações complementares

```sh
node tools/conferir-imagem.mjs --so F1,F2,F3,F7,F8,F9
node tools/conferir-imagem.mjs --fotos fotos/revisao
node tools/conferir-imagem.mjs --so F6 --base ../base58
```

Para F6 use o Apple M1, qualidade Média, janela de 1920 × 1080, sem outras tarefas pesadas. A renderização por software no Linux serve para conferir a montagem e as imagens. A meta de 30 FPS depende da medição no M1.
