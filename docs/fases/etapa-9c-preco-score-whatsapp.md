# Etapa 9c: preço pago × ANP, score de motoristas e WhatsApp

Telas T23 e T47. Requisitos: RF07 (preço de referência), RF11 (score) e alertas por WhatsApp.

## Entra
- `/abastecimentos/preco-anp` (T47): preço médio pago por posto, combustível e semana, ao lado da ANP do município (margem de 10%) ou, sem ela, do estado (15%). Gestor, fiscal e controle interno. Acima da margem vira alerta.
- `/equipe/anp`: a equipe FROTTA carrega o levantamento semanal da ANP (CSV no formato de `docs/dados/`). Vale para todos os clientes. A semana de 22 a 28/11/2026 já vem carregada.
- `/condutores/score` (T23): nota de 0 a 100 nos últimos meses, com os critérios na tela. O motorista vê a própria nota em `/m`.
- WhatsApp: botão no alerta abre o WhatsApp de quem clicou com o texto pronto (decisão 0009).
- Relatórios "Preço pago × ANP" e "Score de motoristas" em PDF, Excel, CSV e impressão.

## Critérios do score
| Critério | Por ocorrência | Teto |
|---|---|---|
| Multa como condutor (fora as em recurso) | 10 | 25 |
| Ocorrência registrada (fora as de multa) | 4 | 20 |
| Devolução 30 min ou mais depois da reserva | 3 | 15 |
| Consumo 20% abaixo da média do veículo, com um só condutor no intervalo | 3 | 20 |

O checklist do quadro fica fora: o sistema ainda não tem checklist.

## Fora desta parte
Envio automático por WhatsApp e resumo diário; aviso da multa ao condutor (o cadastro não tem telefone); baixar a ANP sozinho; referência pela média dos outros municípios (opção 3 do RF07); margem configurável por município; alerta de preço acima de 150% do máximo da ANP.
