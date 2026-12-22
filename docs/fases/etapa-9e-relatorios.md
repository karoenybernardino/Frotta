# Etapa 9e: relatórios que faltavam

Critério da Etapa 9: cada relatório de `docs/requisitos.md` em PDF, Excel, CSV e impressão.

## Entra

Relação da frota, conferência de nota fiscal, uso dos veículos (mapa diário), manutenções, condutores, fornecedores e contratos, estoque de tanque, trilha de auditoria, gasto por empenho e posto; filtros por condutor e fornecedor; pacote de defesa também em Excel e CSV; todo download de relatório fica na trilha.

## Limites

- Nota fiscal: só a do posto. O sistema não guarda nota de oficina.
- Manutenções: a ordem de serviço não diz se é preventiva ou corretiva. Sai a lista de ordens e a situação dos planos preventivos.
- Uso: passageiros só em número (nomes ficam fora de PDF).
- Fiscal de contrato com unidade vê só os veículos dela. Decisão de 22/12/2026: cadastrado sem unidade, lê os lançamentos da entidade toda (`20270109000000_fiscal_sem_unidade.sql`). Anexos e planos preventivos continuam por unidade.
- Cada relatório traz até 1.000 linhas e avisa quando corta.
