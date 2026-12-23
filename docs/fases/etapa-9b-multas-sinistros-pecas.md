# Etapa 9b — Multas, licenciamento, sinistros, despesas, peças e leilão

Telas: T57, T60, T61, T62, T63, T120. Requisitos: RF04 (leilão), RF09, RF10, RF18, RF19.

## O que entra

| Tela | Rota | O que faz |
|---|---|---|
| T60 | `/multas` | Registro da notificação; o condutor sai do registro de uso do dia e da hora; indicar, recorrer, pagar |
| T61 | `/licenciamento` | Licenciamento e seguro por veículo, com vencimento e renovação |
| T62 | `/sinistros` | BO, orçamentos (até três), seguro, anexos (BO, croqui, fotos, orçamentos) |
| T63 | `/despesas` | Pedágio, estacionamento, lavagem e outras; entram no custo por veículo |
| T57 | `/pecas` | Cadastro, entrada por nota, saída em ordem de serviço, saldo e mínimo |
| T120 | `/leilao` | Laudo, avaliação e leilão, cada etapa só com o anexo da anterior |

Relatórios novos (PDF, Excel, CSV e impressão): multas, vencimentos, sinistros, despesas, estoque de peças.
Alertas novos: prazo de multa, licenciamento ou seguro vencendo, reparo sem seguro acima de 40% do valor de mercado, peça abaixo do mínimo.

## Decisões

- Só o gestor geral escreve; o banco confere. Sem `insert`/`update` direto: tudo por função.
- Multas, vencimentos e sinistros dependem do módulo `multas_sinistros`; peças, do módulo `manutencao`.
- Pontos saem da gravidade (CTB: 3, 4, 5, 7). Código, descrição e valor são digitados da notificação.
- O leilão não faz a baixa do SIM sozinho: no fim, a tela leva para Destinação e baixa (993, motivo alienação).
- A baixa da peça é a saída ligada à ordem de serviço.

## Fora desta parte

- Importar notificações por planilha (T60).
- Aviso automático ao condutor e ao responsável: o prazo aparece nos Alertas; o envio vem com o WhatsApp (9c).
- Histórico de multas e sinistros na ficha do condutor.
