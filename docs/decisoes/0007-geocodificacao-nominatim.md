# 0007 — Nominatim (OpenStreetMap) para achar a localização do posto

Data: 18/12/2026. Situação: aceita (decisão do dono). Troca o serviço de mapa da 0006; a conta de distância continua feita aqui. Uma primeira versão desta decisão usava o Google, mas o Google exige conta de faturamento com cartão, o que choca com a regra de só plano gratuito.

## Decisão

Duas formas de dar a localização ao posto, ambas grátis e sem chave:

1. **Usar minha localização:** o gestor, estando no posto, aperta o botão e o navegador preenche latitude e longitude. A posição só sai do aparelho quando ele salva, e não é guardada em histórico.
2. **Buscar o endereço:** o servidor consulta o **Nominatim público do OpenStreetMap** com o endereço do posto e devolve as coordenadas.

Digitar as coordenadas continua possível. A distância (haversine) e o alerta são nossos.

## Condições de uso do Nominatim ([política](https://operations.osmfoundation.org/policies/nominatim/))

- No máximo 1 pedido por segundo para o app todo: o servidor espaça os pedidos.
- `User-Agent` que identifica o app (`FROTTA/1.0`), sem dado pessoal.
- Uso manual e raro (uma busca por posto cadastrado), nunca em lote nem em laço.
- Atribuição: a tela diz que o endereço é consultado no OpenStreetMap.
- Se o volume crescer, reavaliar: Nominatim próprio ou outro provedor, com nova decisão.

## Dados

Vai ao OpenStreetMap: só o endereço do posto (pessoa jurídica) e o IP do servidor. Não vai motorista, veículo, litros nem posição de ninguém. Nada em log.

## Limite conhecido

O OpenStreetMap acha menos endereços do que o Google, principalmente no interior. Quando não achar, a tela manda usar a localização do aparelho no posto ou digitar.

## Custo

Zero. Sem chave, sem conta, sem segredo para colar.
