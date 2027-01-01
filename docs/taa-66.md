# Medir a soma de quadros · #66

O motor soma os quadros anteriores ao atual (TAA) na Alta, na Média e na Baixa. Para ver a mesma cena só com MSAA, acrescente `&aa=msaa` ao endereço que já tem `?planta=...`.

## Ferramentas

```sh
node tools/comparar-taa.mjs antes
node tools/comparar-taa.mjs depois
node tools/medir-taa.mjs
node tools/conferir-taa.mjs
```

Os arquivos ficam em `fotos/taa/`. Rode o `antes` primeiro, porque o `depois` usa a exposição e o balanço de branco dele.

- `comparar-taa.mjs` grava o mesmo giro na sala de dia e na varanda à noite, em Alta, 1280 × 720. O `antes` usa `?aa=msaa`. A câmera avança 0,004 radiano por quadro, para por 30 quadros e recomeça.
- `medir-taa.mjs` calcula a oscilação (desvio padrão de cada pixel no tempo, com as vistas alinhadas) e o contraste (diferença média entre pixels vizinhos na horizontal), em tons de cinza de 0 a 255. Borrar também reduz a oscilação, por isso os dois números devem ser lidos juntos.
- `conferir-taa.mjs` lê o peso do quadro novo logo após cada mudança, na Média. Tamanho, material e salto de cômodo devem descartar o histórico (peso 1). TV, luz e horário usam peso 0,5. Em repouso e no zoom gradual, o peso fica entre 0,05 e 0,1.

## Medição de 01/01/2027

Sobre `bf9be6a`, Apple M1, Chrome 159 com ANGLE Metal.

| Região e etapa | Oscilação MSAA | Oscilação com TAA | Contraste MSAA | Contraste com TAA |
| --- | ---: | ---: | ---: | ---: |
| Rack, giro | 2,906 | 1,411 | 7,546 | 5,674 |
| Rack, parada | 0,690 | 0,924 | 9,680 | 7,991 |
| Rack, retomada | 2,833 | 1,448 | 7,720 | 5,935 |
| Varanda, giro | 0,968 | 0,941 | 3,771 | 3,696 |
| Varanda, parada | 0,688 | 0,719 | 4,146 | 4,221 |
| Varanda, retomada | 0,940 | 0,942 | 3,750 | 3,706 |

No rack, a oscilação cai pela metade em movimento, com perda de 23% a 25% do contraste. Com a câmera parada, a oscilação sobe 0,23 nível e o contraste fica 17% menor. O filtro alternativo do PR #96 manteve o contraste na parada (9,816, contra 9,860 só com MSAA), mas reduziu a oscilação em movimento só de 15% a 18%. Recuperar a nitidez na parada é o ponto a melhorar.
