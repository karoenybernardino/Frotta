# 0005 — API de dados abertos do TCE-CE

Data: 14/12/2026. Situação: aceita.

## Decisão

O FROTTA lê órgãos e unidades orçamentárias de `https://api-dados-abertos.tce.ce.gov.br/sim/` (pública, sem login, sem custo), só pelo servidor e só quando o administrador pede.

## Dados

Vai: código do município e exercício. Volta: estrutura orçamentária pública. Contato e endereço vêm mascarados e são descartados. Nenhum dado pessoal.

## Se falhar

A tela avisa e o cadastro à mão continua valendo. Há relato não confirmado de que a API recusa IP de fora do Brasil (funções da Vercel em `gru1`).
