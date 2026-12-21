# Etapa 9d: defesa em auditoria, LAI, LGPD, exportação e API

Telas T90, T92, T93, T101, T102 e T103. Requisitos RF20, RF21 e portabilidade do RF14.

## Entra
- T90: a tela de relatórios vira a central (menu).
- `/relatorios/defesa` (T92): PDF por veículo ou período, com abastecimentos, ordens, multas, viagens, despesas, anexos (nome e código SHA-256) e a trilha. A geração fica na trilha.
- `/relatorios/lai` (T93): registrar, prorrogar (10 dias, uma vez) e responder pedido, com o prazo de 20 dias à vista. Os dados sem informação pessoal saem dos relatórios de custo e ociosos.
- `/administracao/lgpd` (T101): consultas a CPF e pedidos dos titulares (prazo de 15 dias).
- `/administracao/exportar` (T102): ZIP com CSV, JSON e termo de entrega em PDF.
- `/administracao/api` (T103) e `GET /api/v1/{veiculos|abastecimentos|manutencoes|despesas}`: só leitura, por chave (decisão 0010).

## Fora desta parte
Fotos embutidas no pacote e arquivos anexos dentro do ZIP (vão nome e SHA-256); filtro por condutor e fornecedor na central; limite de chamadas por chave; e-mail ao cidadão e ao titular.
