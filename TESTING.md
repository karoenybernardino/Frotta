# Testes

O sistema entrega dado ao Tribunal de Contas. Um erro de regra ou de formato vira apontamento. A estratégia é testar mais onde o erro custa mais.

## 01 Ferramentas

| Tipo | Ferramenta | Onde |
|---|---|---|
| Unidade | Vitest | ao lado do código (`*.test.ts`) |
| Ponta a ponta | Playwright | `e2e/` |
| Acessibilidade | axe (dentro do Playwright) | `e2e/` |
| Banco | testes do Supabase (pgTAP) | `supabase/tests/` |
| CI | GitHub Actions | roda tudo a cada mudança |

## 02 O que testar primeiro (ordem de risco)

1. **Gerador e validador do SIM** (`src/lib/sim`). É o produto.
   - Um teste por tabela (989 a 995) com registros válidos e inválidos.
   - **Arquivos de referência (golden files):** a saída esperada fica salva; se mudar, o teste mostra a diferença.
   - Formato físico: ASCII sem acento, vírgula, texto entre aspas, ponto decimal, vazio numérico `0`, vazio de texto `""`, uma linha por registro, nome do `.zip`.
   - Dados reais públicos da API do SIM servem de base para casos de teste (ver `docs/tce-ce-sim-frota.md`).
2. **Travas e alertas** (`src/features/*/regras`). Um teste por regra, cobrindo o limite exato (hodômetro igual, litros iguais à capacidade, intervalo de 12 h menos um minuto).
3. **RLS e auditoria** (`supabase/tests`).
   - Entidade A não lê, não escreve e não apaga nada da entidade B.
   - Cada perfil acessa só o que deve.
   - A tabela de auditoria recusa `UPDATE` e `DELETE`.
   - Lançamento sem auditoria não existe.
4. **Segregação de funções:** o servidor recusa guarda como condutor, o mesmo usuário autorizando e conferindo, motorista autorizando o próprio abastecimento.
5. **Fluxos de ponta a ponta:** os cinco caminhos de `docs/mapa-de-telas.md` (fechar o mês, lançar com trava, abastecimento por autorização, manutenção corretiva, cadastrar o primeiro veículo).
6. **Envio de arquivos:** progresso honesto, falha com retomada sem recomeçar, falha de um arquivo sem travar os outros (`DESIGN_SYSTEM.md`, seção 10).
7. **Acessibilidade:** axe em cada tela, nos modos claro e escuro.

## 03 Desempenho de consulta (N+1)

Para cada tela de lista, um teste cria muitos registros (por exemplo 100) e **conta as consultas**. Se o número cresce junto com a lista, o teste falha. Veja `ARCHITECTURE.md`, seção 06.

## 04 Regras para escrever testes

- Teste o comportamento, não a implementação.
- Nome do teste diz o que acontece: `bloqueia abastecimento com hodômetro menor que o último`.
- Um motivo de falha por teste.
- Dados de teste ficam em `supabase/seed`, sem dados pessoais reais.
- Nunca enfraquecer um teste (apagar, pular, afrouxar a verificação) só para ficar verde. Se a regra mudou, mude o teste de propósito e diga por quê.

## 05 Antes de entregar

```bash
npm run tipos
npm run lint
npm test
npm run test:e2e
npx supabase test db
```

Se algo não pôde ser rodado, diga o que ficou sem verificar.
