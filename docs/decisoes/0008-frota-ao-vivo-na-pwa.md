# 0008 — Frota ao vivo no celular da prefeitura, pelo app web (PWA), com mapa sem fundo

Data: 18/12/2026. Situação: aceita (decisão do dono). Realiza a Frota ao vivo (tela T37) no que a Etapa 8c entrega: o app do motorista é o PWA em `/m`, não um app de loja.

## Decisões do dono

- O celular do motorista **é da prefeitura**. Isso fecha a pergunta 12 do plano de desenvolvimento: a base legal é a mesma do resto (política pública e controle do gasto), e o aviso fixo na tela continua obrigatório.
- A posição só é enviada **durante a viagem**: da saída (registrada na garagem) ao retorno.

## Como funciona

1. Com viagem em curso, a tela `/m` liga o envio e mostra o aviso fixo: "Viagem em andamento: sua localização está sendo enviada à prefeitura". Sem viagem, a tela não lê a posição.
2. A cada 20 segundos, no máximo, o aparelho envia latitude, longitude, precisão, velocidade e direção. Sem internet, guarda até 100 posições e envia depois.
3. O servidor (`enviar_posicao`) só aceita de motorista com viagem aberta. Depois do retorno, recusa: a coleta acaba sozinha.
4. A tela `/frota-ao-vivo` (gestor, controle interno e responsável do transporte da unidade) busca a última posição a cada 15 segundos e mostra os veículos se movendo, a situação (andando, parado, sem sinal há mais de 5 minutos), o rastro do dia do veículo escolhido e o consumo do mês.
5. Consumo: km pelo GPS (ou pelo hodômetro das viagens, se não houver GPS no mês) divididos pelos litros lançados. Alerta quando está mais de 20% abaixo da média do próprio veículo nos últimos 6 meses.
6. Posição bruta: **90 dias**. A função `descartar_posicoes_antigas` apaga o que passou disso (agendamento em `docs/fases/etapa-8h-ajustes.md`).

## Mapa sem fundo de ruas

> Substituído em 23/12/2026 pela [decisão 0013](0013-mapa-com-ruas.md).

O desenho dos veículos, dos postos e do rastro é nosso (SVG), sem serviço de mapa e sem biblioteca nova. O servidor de blocos do OpenStreetMap não é para uso comercial, e um fundo de ruas precisa de um provedor com plano gratuito para isso (regra 8, e decisão nova pela regra 4). Fica para depois: trocar o desenho por Leaflet ou MapLibre com um provedor aprovado. Nenhuma coordenada vai a terceiro.

## Limites do PWA (honestos)

- O navegador só lê a posição **com a tela do FROTTA aberta e ligada**. Para isso o app pede ao aparelho que não apague a tela (Wake Lock). Se o motorista trocar de app ou bloquear o celular, o envio para e o veículo vira "sem sinal".
- Rastrear com o app em segundo plano exige o aplicativo nativo (Expo, `expo-location` e `expo-task-manager`), com a justificativa nas lojas. Fica como evolução se a prefeitura quiser.
- Em Android e iOS a precisão e a frequência dependem do aparelho.

## Volume e plano gratuito

Cerca de 100 veículos, 8 h por dia, uma posição a cada 20 s, 22 dias: uns 3,2 milhões de linhas por mês. Com 90 dias de retenção o banco pode passar do limite do plano gratuito. Conferir no piloto; se não couber, aumentar o intervalo ou reduzir a retenção.

## LGPD

RIPD em `docs/lgpd/ripd-gps.md` (seção da posição durante a viagem), para o encarregado de cada entidade assinar antes do piloto. Nenhum serviço novo.
