# Etapa 2c: usuários e unidades

**Goal:** o administrador cadastra quem entra, o que cada um pode fazer e as unidades da entidade.

**Spec:** `docs/plano-de-desenvolvimento.md`, seções 5.2 e 5.3; quadros T94 e T97. Sai da branch `etapa-2b`.

**Arquivos:** migration `20261214160000_cadastro.sql` e `supabase/tests/cadastro.test.sql`; `src/lib/cadastro/` (regras com teste e ações); telas `/administracao`, `/administracao/usuarios` (lista, novo, um usuário) e `/administracao/unidades`.

## Decisões

- O banco sorteia o código de acesso; o que vier da tela é ignorado.
- Senha provisória gerada no servidor, mostrada uma vez, nunca gravada nem registrada.
- "Novo acesso" gera outra senha provisória, encerra as sessões e, se pedido, apaga o segundo fator (celular perdido). Fica na auditoria.
- Ver o CPF é um clique à parte e fica na auditoria.
- Toda ação confere no servidor se quem pede é administrador; o RLS confere de novo.
- Um perfil e uma unidade por pessoa, como no quadro T97.

## Diferenças dos quadros

- Sem e-mail e sem convite (decisão de 14/12/2026).
- Perfis Solicitante, Guarda e Prefeito entram quando as telas deles existirem (8 e 9a), junto com "é condutor".
- Unidades simples, só com nome. Órgãos e códigos do TCE-CE são da 3a (T96).

## Fica para depois

Trilha de auditoria (T100) e Meu perfil (T06): sessões próprias, em paralelo. Autorização de suporte: depois desta. Dados da entidade (T95): 2e, com o timbrado.

## Pronto quando

- [ ] pgTAP: só o administrador da própria entidade cria, redefine e vê CPF.
- [ ] Playwright no CI: administrador cria um usuário e ele entra com a senha provisória.
