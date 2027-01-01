# Iluminação e vistas por andar

Quem visita distingue os circuitos à noite e sabe se a paisagem corresponde à unidade.

1. Luz — conferir fachos, orientação, fontes, temperatura e acionamento independente. Registrar os perfis e comparar fotos noturnas em poses fixas com circuitos apagados, isolados e combinados.
2. Panorama — duas amostras distintas em dois andares, com horizonte e azimute configuráveis. Sem autorização, arquivo, andar ou horário correspondente, mostrar a simulação. Trocas rápidas não podem restaurar uma foto antiga. Conferir por teste e fotos.
3. Visita — a procedência acompanha a imagem na visita, na galeria e ao reabrir o link. Amostras são sempre ilustrativas. Verificar V3, falha de rede e troca de período.
4. Integração — conferir a planta, as metas F1–3 e F7–9, visita e desempenho em Média. Documentar máquina, navegador e revisão.

## Divisão e interfaces
- Luz cuida de src/fotometria.js, tools/testar-luzes.mjs, tools/revisar-luzes.mjs e docs/luminarias.md. Preservar a planta e os arquivos calculados.
- Panorama cuida de src/renderer.js, src/paisagem.js, src/main.js, src/panoramas.js, index.html e tools/testar-panoramas.mjs.
- Integração cuida de tools/conferir-imagem.mjs, tools/navegador.mjs, server.mjs, docs/visita.md, tools/revisar-panoramas.mjs, visita/, assets/panoramas/, docs/luz-panoramas.md e tools/conferir-luz-panoramas.mjs.

casa.vista(metros, registros = [], andar = null) seleciona o piso e o cadastro. casa.origemVista devolve texto público atualizado. await casa.esperarVista() aguarda a seleção atual. Registros em imovel.panoramas com andar, altura (piso em m), hora (nome do momento), azimute (graus do centro desde o norte, sentido horário), horizonte (fração desde o topo), data, horario, autoria, autorizacao, arquivo (assets/panoramas/...), amostra (booleano), privacidadeRevisada (booleano). Somente amostra explicitamente falsa pode ser real.

## Origem das imagens

O Residencial Modelo é fictício. As alturas de 8 m e 41 m pertencem ao desenho. A posição das câmeras originais e a data e hora das tomadas não foram verificadas. Os dois arquivos são amostras [CC0 da Poly Haven](https://polyhaven.com/license), convertidas dos JPEGs tonemapeados para 4096 × 2048, sem metadados pessoais. A linha do horizonte cruza a metade da imagem. Ajustamos o enquadramento para a fachada leste usando referências visuais da própria foto.

| Andar de demonstração | Imagem e autoria | Marco voltado a leste | Azimute do centro |
| --- | --- | --- | --- |
| 1º | [Urban Courtyard 02](https://polyhaven.com/a/urban_courtyard_02), Sergej Majboroda | Árvore junto ao portão, a 45% da largura | 108° |
| 12º | [Hotel Rooftop Balcony](https://polyhaven.com/a/hotel_rooftop_balcony), Dimitrios Savva e Jarod Guest | Torre próxima ao mar, a 87,5% da largura | 315° |

O pátio foi fotografado ao nível do chão. Na cobertura, o guarda-corpo da foto aparece atrás do guarda-corpo do modelo. Para verificar alturas reais, use capturas sem obstáculos feitas na altura e na direção da unidade.

## Cadastro de uma unidade

Cadastre em `visita/<id>.json` uma foto equiretangular JPEG 2:1 de até 4096 px de largura por andar e momento. Use o nome exato do momento, como `Dia`. O horizonte vai de 0 a 1 a partir da borda superior, sem incluir os extremos. Meça o azimute verdadeiro do marco e subtraia 360° vezes a posição horizontal do marco em relação ao centro em frações da largura (negativa à esquerda, positiva à direita). Reduza o resultado ao intervalo de 0° a menos de 360°. Confirme a orientação com outro marco.

Para uma captura real, confira a autorização de publicação, remova dados pessoais e metadados e oculte rostos, placas e interiores identificáveis antes de disponibilizar o arquivo. Guarde a autorização em local privado. No JSON entram somente o crédito público, a referência pública da autorização, data local AAAA-MM-DD e horário HH:MM. Use `amostra: false` e `privacidadeRevisada: true` apenas após essa conferência. A aplicação valida os campos e o formato, mas não autentica a declaração. O link contém os identificadores de andar e hora e resolve novamente a origem no destino, inclusive em falha de rede.

## Reprodução

- `node tools/conferir-luz-panoramas.mjs` valida o cadastro, os perfis e os links. Com `--navegador` também executa as miras WebGL, a visita e os circuitos.
- `node tools/revisar-panoramas.mjs --base /caminho/da/base` e o mesmo comando sem argumentos gravam os pares em `fotos/panoramas/`. A câmera olha a leste, inclinada −0,08 rad, na varanda. O teste bloqueia JPEGs pelo Chrome e verifica a recuperação, amplia a galeria e reabre o link sem enviar mensagens.

## Verificação local

Base `c192b3b` e alterações da worktree em Apple M1, Chrome 159.0.8154.113. O teste da visita usa 1280 × 800 na qualidade Média. A verificação independente em 375 × 812, Baixa, cobriu trocas rápidas entre 1º, 7º e 12º, ampliação e retorno. As duas miras WebGL em 640 × 400 chegaram a (320, 200) com azimutes de 0° e 90° e dois horizontes diferentes. Veja as [fontes e provas de iluminação](luminarias.md).

O teste F6 do apartamento alternou base, versão atual, versão atual e base. Janela de 1920 × 1080 e renderização interna em 1600 × 900 na Média. Tempos em ms por quadro, com limite de 33,3. As rodadas simultâneas com outros testes de GPU excederam o limite, chegando a 128,07 ms na primeira e 86,36 ms em outra. Estes valores da tabela são da comparação final com a base.

| Pose | Base | Atual |
| --- | ---: | ---: |
| Cama | 25,88 | 25,10 |
| Cama de perto | 25,45 | 29,07 |
| Sala | 30,44 | 30,36 |
| Sala e varanda | 24,77 | 24,98 |
| Sofá | 25,35 | 25,43 |

O F6 padrão usa a paisagem simulada. Para testar as amostras, o roteiro da visita seleciona o 1º e o 12º andares durante o dia. A camada de foto é descartada ao trocar de período. Os arquivos de luz, a ordem dos itens e a planta permaneceram intactos.

Na varanda a 1920 × 1080, em Média, depois de dez quadros de aquecimento, as duas medições de 40 quadros com cada panorama deram 22,28 e 23,66 ms para o pátio e 25,31 e 21,44 ms para a cobertura, sem erros WebGL.

Na Alta com iluminação direcional, a transição acompanha intervalos de até 800 ms entre quadros sem mudar o passo da colisão. Com intervalos acima de 200 ms e reflexos de nível 2 pendentes, o motor lê diretamente o brilho de um pixel para evitar que leituras antigas prolonguem a exposição diurna. O modo Foto mantém a leitura assíncrona. Em F3, a variação noturna medida na sala caiu de 17,0% para 0,2% e de 13,8% para 0,4% com a TV ligada. A meta é no máximo 2%.

A verificação da visita passou nas 70 provas de V3 e nas 35 de V14. V8 também exige que o Git não indique mudanças no motor. Repetir o comando após o commit aprovado.
