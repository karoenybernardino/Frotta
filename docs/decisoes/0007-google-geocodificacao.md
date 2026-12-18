# 0007 — Google Geocoding para achar a localização do posto

Data: 18/12/2026. Situação: aceita (decisão do dono). Substitui a 0006 no que diz respeito ao serviço de mapa; a conta de distância continua feita aqui, sem serviço.

## Decisão

O FROTTA usa a **API Geocoding do Google Maps Platform**, só no servidor, só para transformar o **endereço do posto** em latitude e longitude, quando o gestor geral pede em "Buscar no Google" no cadastro do posto. A conta de distância (haversine) e o alerta continuam no sistema. Digitar a latitude e a longitude à mão continua possível e é o plano B se a chave faltar ou o Google falhar.

## Por quê

O dono escolheu o Google. Endereço escrito costuma achar o posto melhor do que o Nominatim público, que ainda limita a 1 pedido por segundo e desencoraja uso em lote.

## Dados

Vai ao Google: o endereço do posto (pessoa jurídica) e a chave. **Não vai:** motorista, veículo, litros, posição de ninguém. Volta: coordenadas. Nenhum dado pessoal. Nada é guardado em log.

## Custo e regra 8 (só plano gratuito)

A API tem uso gratuito mensal por tipo de chamada, mas **o Google exige uma conta de faturamento (com cartão) ligada ao projeto** para emitir a chave. O dono decidiu usar. O uso esperado é de poucas chamadas por posto, uma vez só, muito abaixo da cota gratuita. Medidas:

- Definir **limite diário de cota** e **alerta de orçamento** no console do Google (cota baixa, por exemplo 50 chamadas por dia).
- Restringir a chave à API Geocoding.
- Chave só no servidor (`GOOGLE_MAPS_API_KEY`), nunca com prefixo `NEXT_PUBLIC_`, nunca no chat.

## Onde colar a chave (só o dono)

Vercel → projeto → Settings → Environment Variables → `GOOGLE_MAPS_API_KEY`; e no `.env.local` para rodar em casa. Sem a chave, a tela avisa e aceita coordenadas digitadas.

## LGPD

Linha no mapa de dados do `docs/lgpd/pacote-lgpd.md` (operador Google, dado: endereço de pessoa jurídica). Os termos do Google valem; o contrato de tratamento fica na pendência de DPA do pacote.
