# 0006 — Localização do posto sem serviço de mapa

Data: 18/12/2026. Situação: aceita; o serviço de mapa foi trocado pela decisão 0007 (Nominatim).

## Decisão

O FROTTA **não usa serviço de mapa nem de endereço** (Google, Mapbox, Nominatim). Para saber se o abastecimento aconteceu perto do posto, o gestor grava a latitude e a longitude do posto no cadastro do fornecedor (digitando, ou usando "Usar minha localização" estando no posto). A distância sai de uma conta no servidor (fórmula de haversine). Nenhuma coordenada vai para fora do sistema.

## Por quê

- Regra 4: serviço novo pede decisão e registro de LGPD. Sem serviço, não há operador novo.
- Regra 8: só plano gratuito. O Nominatim público limita a 1 pedido por segundo para a aplicação toda e desencoraja uso em lote ([política](https://operations.osmfoundation.org/policies/nominatim/)). Google e Mapbox são pagos acima de uma cota.
- Posto não muda de lugar: cadastrar uma vez basta.

## Dados

O posto é pessoa jurídica: a coordenada dele não é dado pessoal. A coordenada **do motorista** no abastecimento é dado pessoal e está no `docs/lgpd/ripd-gps.md`.

## Se um dia precisar de endereço→coordenada

Reavaliar com nova decisão: Nominatim próprio, ou provedor pago aprovado pelo dono.
