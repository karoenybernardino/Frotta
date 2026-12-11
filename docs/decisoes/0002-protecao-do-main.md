# 0002 — Proteção do branch main

Status: **aceita, sem trava técnica até o plano pago**. Data: 2026-12-11. Base: decisão 0002 do LicCONT.

## Contexto

Repositório privado em conta GitHub gratuita: o GitHub não aplica regras de proteção de branch nem rulesets.

## Regra (vale desde já, por disciplina)

- Nada entra no `main` sem PR.
- PR só entra com CI verde e aprovação da responsável (o merge feito por ela).
- Proibido push direto e force-push no `main`.

## Como ligar (com GitHub Pro, organização paga ou repositório público)

Settings → Rules → Rulesets → New branch ruleset, alvo `main`, Active:
- Restrict deletions; Block force pushes.
- Require a pull request before merging, com 0 aprovações obrigatórias (o GitHub não deixa o autor aprovar o próprio PR).
- Require status checks to pass: `lint`, `tipos`, `vitest`, `playwright`, `pgtap`, `semgrep`, `gitleaks`. Require branches to be up to date.

Ativar antes do piloto. Custo: GitHub Pro (pago), não contratar sem aviso.
