# Etapa 3e: importação da frota por planilha

**Objetivo:** o município entra com a frota que já tem, com prévia e erros por linha.

**Base:** plano de desenvolvimento, seção 1 (item 38) e riscos; botão "Importar planilha" do T10.

## Decisões

| Assunto | Decisão |
|---|---|
| Formato | CSV (o Excel salva como "CSV"). Aceita `;` ou `,`, UTF-8 ou Windows-1252. Ler `.xlsx` pediria a biblioteca `read-excel-file`: fica para quando você autorizar |
| Uma planilha | Veículo, destinação atual e, se locado ou cedido, contrato ou termo, na mesma linha |
| Já no TCE | Coluna `ja_no_sim` (S ou N): o que já foi enviado não sai de novo |
| Regras | As mesmas do formulário (mesmo esquema Zod) |
| Gravação | Tudo ou nada, por uma função do banco (`importar_frota`), uma chamada só |
| Limites | 1.000 linhas, 900 KB (cabe no corpo de uma ação de servidor) |

## Tarefas

1. `src/lib/frota/planilha.ts` (ler CSV, validar) com Vitest; `src/lib/frota/__fixtures__/frota-ficticia.csv` gera 989 a 992 sem erro, e com uma baixa, a 993.
2. Migration `20261216500000_importacao.sql` e `supabase/tests/importacao.test.sql`.
3. Tela `/veiculos/importar`, com modelo para baixar.

## Pronto quando

- [ ] Vitest: a frota fictícia importada gera 989 a 993 sem erro.
- [ ] pgTAP: uma linha ruim desfaz tudo.
- [ ] Playwright no CI: importa, dá uma baixa e baixa o `.zip` sem erro.
