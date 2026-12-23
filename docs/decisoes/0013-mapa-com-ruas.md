# 0013 — Fundo de ruas na Frota ao vivo com MapLibre e OpenFreeMap

Data: 23/12/2026. Situação: aceita (a dona pediu o mapa com ruas). Substitui o "mapa sem fundo" da decisão 0008.

- **O que:** biblioteca MapLibre GL JS (BSD-3) e blocos de mapa do [OpenFreeMap](https://openfreemap.org), gratuito, sem chave, com uso comercial permitido ([termos](https://openfreemap.org/tos/)). Dados do OpenStreetMap, com o crédito exibido no mapa.
- **O que sai do aparelho:** o pedido dos blocos da área na tela leva o IP do gestor e revela a região vista (no "Seguir o selecionado", uns poucos quarteirões em volta do veículo). Nome, placa, motorista e coordenada exata não são enviados. Só a tela `/frota-ao-vivo` usa.
- **Sem garantia:** o serviço é oferecido "como está" e pode mudar ou parar. Se parar, a lista de veículos continua funcionando.
- **Segurança:** a CSP libera só `https://tiles.openfreemap.org`. O worker do mapa é servido pelo próprio site.
- **Não verificado:** onde o OpenFreeMap guarda registros de acesso e por quanto tempo. Conferir antes de usar com dado real.
- **Site público (23/12/2026, pedido da dona):** a página inicial tem uma demonstração com veículos fictícios. O mapa só é pedido quando o visitante chega perto dele, e o pedido leva o IP do visitante ao OpenFreeMap. Aviso em Preferências de cookies.
