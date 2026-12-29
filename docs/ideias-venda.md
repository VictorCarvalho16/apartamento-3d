# Ideias para vender, e o que encaixa no projeto

Discovery de 23/12/2026. O protótipo que testa as primeiras ideias está em `visita/`; as metas dele, em [A visita](visita.md). O público ainda não foi validado com clientes.

## A ideia central

O comprador não decide só pelo apartamento. Ele pergunta "como seria a minha vida aqui?". A visita responde em três lugares (**apartamento, prédio e bairro**) e transforma o que a pessoa marcou em uma mensagem para o corretor.

O corretor deixa de receber "tenho interesse" e recebe "gostei do 7º andar, quero saber do salão, e a escola fica a 2 minutos a pé".

## O que encaixa no que já temos

| Ideia | O que aproveita | O que falta | Encaixe |
| --- | --- | --- | --- |
| Rotina a pé: escola, mercado, metrô e rota no mapa | medidas em metros, página sem dependências | nada para testar; está no protótipo | alto |
| Mensagem pronta para o corretor | tudo o que a pessoa marcou | número do cliente | alto |
| Salão de convivência em 3D | os móveis e a engine, sem mudança | nada; está no protótipo | alto |
| Escolher o andar | desenho do prédio e paisagem, que muda de altura | vista fiel ao endereço, com fotos ou o volume dos vizinhos | médio |
| Trocar piso, cores e sofá ao vivo | cores e peças já são ajustes da planta | piso e paredes estão no protótipo, com luz aproximada; falta o sofá | médio |
| Sol de verdade por horário e posição | `solReal` na planta: lugar, data e até quatro horas | decidir se vale o download a mais em cada imóvel; falta a sombra dos prédios vizinhos | médio |
| Academia em 3D | paredes, luz e navegação | nada; está no protótipo, com seis peças novas na biblioteca | alto |
| Visita guiada com o corretor, os dois na mesma cena | câmera controlável por fora | um servidor, que hoje não existe | baixo |
| Garagem em 3D, para testar se o carro cabe na vaga | medidas reais | nada; está no protótipo, com seis vagas e carro em três tamanhos | alto |

## Google Maps ou OpenStreetMap?

Os dois, cada um no que faz melhor.

| | No protótipo | Com a chave do Google |
| --- | --- | --- |
| Lugares, distância e rota no nosso mapa | OpenStreetMap, gravado uma vez por endereço | continua igual |
| Abrir a rota e ver a rua | link oficial do Google Maps, sem chave | continua igual |
| Nota, fotos, avaliações e horário atual | não tem; o link leva até lá | Places API, consultada ao abrir a ficha |

A chave exige uma conta de cobrança do cliente ou nossa. As [regras do Google](https://developers.google.com/maps/documentation/places/web-service/policies) restringem guardar os dados e mostrá-los em mapa que não seja dele. Por isso o mapa próprio usa o OpenStreetMap, que [permite uso comercial com crédito](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ).

Limites do que está no protótipo: o OpenStreetMap pode ter lugares faltando ou fechados, e o tempo a pé ignora ladeiras e semáforos. Antes de publicar um imóvel real, alguém confere a lista.

## Cuidados

- **Publicidade pode virar obrigação.** Por isso cada área do prédio separa "será entregue" de "ilustrativo". O jurídico do cliente aprova os textos.
- **Escola perto não é vaga garantida.** Mostrar distância, nunca prometer matrícula.
- **Dados pessoais:** nada sai do aparelho até a pessoa enviar a mensagem. Medir visitas depois pede aviso e cuidado com a LGPD.

## O que testar com clientes

1. Dê o link no celular, sem explicar. A pessoa chega ao bairro sozinha?
2. Ela marca algum lugar? Quais tipos?
3. Mostre ao corretor a mensagem gerada. Ele responderia diferente por causa dela?
4. Pergunte qual parte faria falta se sumisse. A resposta diz o que construir em seguida.

## Ordem sugerida

1. Testar este protótipo com um corretor e uma incorporadora.
2. Colocar um imóvel real: planta, endereço, número e textos aprovados.
3. Escolher **uma** entre outra área em 3D, troca de acabamentos e dados do Google, conforme o que os testes mostrarem.
