# 0009 — WhatsApp por link, sem API

Data: 21/12/2026. Situação: aceita.

## Decisão

O FROTTA não integra com a API do WhatsApp. O alerta ganha um link `https://wa.me/?text=...` que abre o WhatsApp de quem clicou, com o texto pronto. A pessoa escolhe o contato e envia.

## Motivo

A API oficial cobra por mensagem iniciada pela empresa e exige conta verificada; o projeto só usa plano gratuito.

## Consequência

Não há envio automático nem resumo diário por WhatsApp. Para ter, é preciso aceitar o custo e registrar nova decisão.
