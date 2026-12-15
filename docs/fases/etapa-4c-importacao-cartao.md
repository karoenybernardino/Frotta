# Etapa 4c, importação do cartão combustível

Parte da Etapa 4 (`docs/plano-de-desenvolvimento.md`, seção 4). Tela de referência: T42 em `docs/telas/`.
Esta parte empilha sobre 4a (lançamento e travas) e 4b (anexos e selo).

## O que entra

- Tela `/abastecimentos/importar`: administradora, arquivo (.xlsx ou CSV), escolha das colunas, conferência que não grava, importação.
- Cada linha passa pelas mesmas travas do lançamento manual, porque o banco usa a mesma função (`app.gravar_abastecimento`). Linha que trava fica de fora com o motivo; as outras entram.
- Importar o mesmo arquivo de novo não duplica: a trava de duplicado recusa as linhas repetidas.
- O mapa de colunas fica guardado por administradora (`mapeamentos_cartao`) e volta na próxima importação.
- Lista "Baixar as travadas" para corrigir e importar de novo só essas linhas.

## Decisões

| Ponto | Decisão |
|---|---|
| Quem importa | Só o gestor geral, com o módulo `combustivel` ativo. Conferido no banco (42501). |
| Fornecedor | Precisa ser do tipo `administradora`. Pagamento fixo: cartão combustível (2). Origem `cartao`. |
| Simulação | `importar_abastecimentos(..., p_gravar := false)` roda tudo, desfaz e devolve o resultado. Garante que a conferência e a importação deem o mesmo resultado. |
| Ordem | O banco processa por data, hora, hodômetro e linha. Arquivo fora de ordem não causa trava falsa. |
| Tamanho | Até 6.000 linhas e 900 KB por arquivo (limite da ação de servidor). Acima, dividir. |
| Linha ruim | Texto da linha no arquivo (placa, data, número, CPF, combustível, total) é conferido em `src/lib/abastecimento/cartao.ts` antes do banco. Total vem do arquivo ou de litros × preço; passa por `totalConfere` (regra do SIM). |
| Nome do condutor | Se o arquivo não trouxer, grava "Não informado pela administradora". CPF é obrigatório (campo do SIM 994). |
| Alertas | Calculados no servidor com o que já está gravado mais as linhas anteriores do arquivo. Avisam, não travam. |
| Dado pessoal | CPF e nome só no banco (auditoria já os omite). Nada em log; o erro mostra linha e placa, nunca CPF. |

## Banco

`supabase/migrations/20261217300000_importacao_cartao.sql`: tabela `mapeamentos_cartao` (RLS, GRANT explícito, auditoria) e a função `importar_abastecimentos`. Migration só adiciona.
Teste: `supabase/tests/importacao_cartao.test.sql` (isolamento, simulação, repetição, limite de 6.000 linhas).

## Pronto quando

- Teste de unidade do leitor de linhas (`cartao.test.ts`) e pgTAP passando.
- E2E: conferir sem gravar, importar, linha travada fora.

## Fora desta parte

Autorização prévia, ordem de serviço e mês fechado entram quando essas etapas existirem. Arquivo com mais de 6.000 linhas.
