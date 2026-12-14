# Etapa 2b: login por código de acesso e segundo fator

**Goal:** entrar com código e senha, com trava de tentativas, segundo fator, troca da senha provisória e saída por inatividade.

**Spec:** `docs/plano-de-desenvolvimento.md`, seção 5.2; quadros T01, T02 e T03. Base portada do LicCONT (`src/features/login`, `src/features/sessao`).

**Arquivos:** migration `20261214140000_login.sql`; `src/lib/acesso/` (regras puras com teste, sessão e ações de servidor); `src/lib/supabase/`; `src/proxy.ts`; telas `/entrar`, `/segundo-fator`, `/nova-senha`, `/recuperar` e `/inicio`; `tests/e2e/login.spec.ts`, que sobe o Supabase no CI.

## Diferenças dos quadros

- **Sem provedor de e-mail** (decisão de 14/12/2026): não há convite nem link de recuperação. `/recuperar` manda falar com o administrador, que gera senha provisória (tela na 2c).
- **Segundo fator por aplicativo autenticador (TOTP)**, como manda o plano 5.2, e não por SMS como no quadro T02. Sem custo por mensagem.

## Fica para depois

Criar usuário e gerar o código (2c); brasão da entidade no login e no topo (2e); escolha de secretaria; conferência de senha vazada (serviço externo, pede decisão em `docs/decisoes/`); limite de entradas do Supabase em produção (Etapa 7: o padrão por IP é baixo, porque todos chegam pelo IP do servidor).

## Variáveis

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (só no servidor) e `LOGIN_HASH_SEGREDO` (32 caracteres ou mais). Sem elas o login mostra que está indisponível.

## Pronto quando

- [ ] pgTAP: a sexta tentativa em 15 minutos é barrada, mesmo com pedidos ao mesmo tempo.
- [ ] Playwright no CI: senha provisória, segundo fator, senha errada e bloqueio.
