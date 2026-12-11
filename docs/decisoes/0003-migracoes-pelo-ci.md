# 0003 — Migrations aplicadas pelo CI

Status: **aceita, ativa a partir da Etapa 2**. Data: 2026-12-11. Base: decisão 0005 do LicCONT.

## Decisão

Quando existir o banco de produção (Etapa 2), um job `migracoes` no `.github/workflows/ci.yml` aplica as migrations:

- Só em `push` no `main` (depois do merge), nunca em PR, e só depois dos 7 jobs verdes.
- Um de cada vez, sem cancelar no meio.
- `supabase db push --remote=<string de conexão>`, sem `--include-all`: migration com data anterior à última aplicada faz o job falhar, de propósito.
- Segredo `SUPABASE_DB_URL` (Session pooler do projeto do FROTTA) em GitHub → Settings → Secrets and variables → Actions. Nunca no chat nem no código. A string de conexão abre só o banco do FROTTA; o token da conta abriria também LicCONT e Prummo.

## Regras para toda migration

1. **Compatível com a versão anterior do app:** adicionar antes, remover depois (dois PRs).
2. **Backup à mão antes de apagar ou alterar dado** enquanto o plano for gratuito.
3. **Falhou no meio:** não rodar de novo às cegas; abrir PR de correção.

## Riscos aceitos

PR de branch deste repositório recebe os segredos. Aceito porque só a responsável e os agentes dela criam branches. Todo PR que mexe em `.github/` é conferido linha a linha e destacado na descrição.
