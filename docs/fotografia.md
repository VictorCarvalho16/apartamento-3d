# Fotografia de interiores · #54

## Usar

Na raiz, rode `node server.mjs` e abra o endereço indicado. Escolha Alta para a luz natural do apartamento. Entre no 3D e pressione **F** ou toque em **Foto** junto às luzes. O mesmo controle funciona dentro da visita. A chegada e os atalhos de #9 continuam com a câmera livre. Ajuste hora e circuitos antes de entrar na fotografia.

A câmera começa na posição atual, com a altura fotográfica de 1,40 m. Selecione uma vista para aplicar os ajustes da câmera física (B). A opção A permanece disponível apenas nas ferramentas de comparação e nos testes. O giro é em graus, a altura é em metros e a lente em milímetros. Toque na imagem ou use **H** para ocultar ou recuperar os controles. **Sair**, **Esc** ou **F** volta à visita. O mouse pode continuar no modo de arraste após soltar a captura do ponteiro.

**Salvar PNG** desenha diretamente na resolução escolhida com escala 1 e o nível de qualidade ativo. Full HD usa 1920 × 1080, 2K usa 2048 × 1152 (largura 2048 em 16:9), 4K UHD usa 3840 × 2160. Em pé, os eixos se invertem. O enquadramento é recalculado na proporção de saída, portanto uma tela mais comprida pode mostrar um recorte diferente. Espere a luz estabilizar antes de exportar. O limite de memória do dispositivo pode impedir uma exportação grande. O PNG vem só do canvas WebGL, sem DOM, mira ou guias.

## Projeção e composição

- **A** usa sensor equivalente a 36 × 24 mm, focal inicial de 30 mm, câmera nivelada e deslocamento vertical. A faixa de 28 a 35 mm e a altura de 1,30 a 1,50 m evitam depender de uma grande angular extrema.
- **B** permite mudar o lado longo do sensor 3:2, a focal e os dois deslocamentos. As poses definem lente, giro e deslocamentos por ambiente e orientação. Desmarcar **Dois pontos** libera a inclinação para inspecionar a convergência das verticais. A troca de vista escurece e reaparece sem percorrer o espaço entre duas posições, respeitando a preferência por movimento reduzido.
- A lente usa a altura útil do sensor girado e recortado na proporção da tela. O campo vertical é `2 atan(altura útil / (2 focal))`. Para um pixel quadrado, a escala horizontal na matriz é a vertical dividida pelo aspecto. As entradas 8 e 9 são `2 sx` e `2 sy`. O centro óptico em coordenadas WebGL fica em `(0,5 − sx; 0,5 − sy)`. Um deslocamento vertical negativo mostra mais piso sem inclinar a câmera. A reconstrução para contatos usa esse mesmo centro.
- O painel mostra o ângulo do raio extremo em relação ao eixo óptico. Acima de 40° sugere revisar os cantos. É um indicador geométrico de alongamento em projeção retilínea. Confira batentes contra as verticais, horizonte, assento, piso e passagem. Juízo de composição e teste de cinco segundos de #9 continuam humanos.
- A configuração de apresentação está em `visita/fotografia.json`, por ID da planta. Cada vista tem `id`, `nome`, `em` (x,z), `giro`, `inclina`, `mm`, `sy` e opcionalmente `sx`, `altura` e substituições em `retrato`. Uma planta pode fornecer a própria lista `fotografias`. Sem lista, a posição atual continua disponível. Ao adicionar uma vista, confira o chão livre. Mudar a apresentação dispensa bake.

## Reproduzir no macOS Apple Silicon

Use Node 24 e Google Chrome nativos. O lançador do projeto procura o Chrome em Aplicativos e usa ANGLE Metal. Se necessário, defina CHROME com o caminho do executável. Rode os comandos na raiz, sem dependências npm.

```sh
node -p 'process.version + " " + process.arch'
node tools/conferir.mjs apartamento
node tools/testar-fotografia.mjs
node tools/testar-fotografia.mjs --webgl
node tools/testar-fotografia.mjs --webgl --2k
node tools/testar-fotografia.mjs --webgl --4k
node tools/conferir-imagem.mjs --so F1,F2,F3,F7,F8,F9
node tools/conferir-visita.mjs
node tools/medir.mjs apartamento --segundos 40 --saida fotos/medicao.json
node tools/comparar-fotografia.mjs sala,quarto,banheiro dia 1366,390
node tools/comparar-fotografia.mjs sala dia 3840 --mesma-luz
node tools/comparar-fotografia.mjs
node tools/testar-fotografia.mjs --arquivos
open fotos/fotografia/index.html
```

O comando com `--mesma-luz` reutiliza apenas exposição e balanço de branco do JSON de 1366 com a mesma pose e circuitos. Ele renderiza todo o trio de novo em UHD. A execução sem filtros mede separadamente em cada tamanho.

O último gerador sem filtros produz 108 originais e 108 cópias com guias. Para retomar a mesma série, acrescente `--continuar` depois dos três filtros. Ele pula trios com todos os PNGs e JSONs presentes. Retire a opção se tiver mudado poses, luz ou código. Os filtros posicionais aceitam IDs, horas e larguras separados por vírgulas. O HTML funciona direto da pasta, inclusive sem servidor. Selecione duas variantes e use 100% ou o controle de zoom. Role uma imagem para mover as duas. O download aponta sempre ao original.

O controle **main** usa a perspectiva simétrica da revisão 83a753c com FOV vertical de 1,15 rad, inclinação da vista e a mesma posição das alternativas. É o caminho de câmera livre dentro do mesmo renderizador. A comparação congela o estado da luz, balanço de branco e exposição medidos no controle para o trio. Cada PNG tem um JSON com a pose, projeção e luz usadas. Os painéis verticais servem para comparar paralelismo. A matriz completa inclui sala, quarto, banheiro, cozinha, jantar e varanda, dia e noite, em 1366 × 768, 390 × 844 e 3840 × 2160 nativos.

O teste WebGL mede também três quadros ou o limite de tempo do benchmark interno na Média em 1920 × 1080. Para a meta de 33,3 ms, repita no M1 com o computador livre, na tomada, e registre a versão do navegador. O ensaio de passeio de medir.mjs inclui a Alta. V8 da visita também examina o estado do Git em src, portanto sinaliza o diff da engine antes do commit.

## Cycles

Com Blender 4.5 em Aplicativos, após gerar a matriz WebGL, rode na raiz:

```sh
node tools/exportar-referencia.mjs fotos/cena54 --foto
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
"$BLENDER" -b --python-exit-code 1 -P tools/referencia-cycles.py -- fotos/cena54 --foto fotos/fotografia/sala-dia-1366-B.json
for ref in fotos/fotografia/*-3840-*.json; do
  "$BLENDER" -b --python-exit-code 1 -P tools/referencia-cycles.py -- fotos/cena54 --foto "$ref" || break
done
```

Cada JSON fornece a direção, FOV e deslocamentos. No ajuste vertical do Blender o deslocamento horizontal é multiplicado pela razão largura/altura. A referência usa a cena exportada pelo PR #81, com materiais aproximados e integrador independente. O script tenta Metal no macOS e usa CPU no Linux. Saídas PT- ficam na pasta da comparação. Selecione Cycles · A ou Cycles · B no HTML para compará-las com a engine. Uma combinação que ainda não foi gerada mostra o nome do arquivo ausente. Arquivos já existentes são preservados pelo script de referência. Para refazer uma referência, mova a saída anterior.

No Cloud preparado, use o Python do ambiente Cycles com bpy 4.5.3, pois a compilação Debian do Blender 4.3 não fornece OpenImageDenoise. A partir da raiz do projeto, depois da exportação:

```sh
../cycles/bin/python tools/referencia-cycles.py fotos/cena54 --foto fotos/fotografia/sala-dia-1366-B.json
```

Se o navegador restringir HTML local, use `python3 -m http.server 5184 --bind 127.0.0.1 --directory fotos/fotografia` e abra a raiz do servidor local na porta 5184.
