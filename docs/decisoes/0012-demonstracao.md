# 0012 — Modo demonstração

Status: **aceita pela dona em 22/12/2026**.

## Decisão

Com `FROTTA_DEMO=1`, a tela `/demo` entra sem senha em cinco perfis de uma prefeitura fictícia (`scripts/criar-demonstracao.mts`), usando o banco de verdade e o mesmo RLS. Nos perfis que pedem segundo fator, o servidor guarda o segredo na conta fictícia e responde sozinho.

## Limites

- Só a entidade `DEMO_ENTIDADE` aceita essa entrada.
- Qualquer visitante altera os dados dela. Por isso **a chave nunca é ligada num ambiente com dado real**.
- Escolar e pacientes ficam fora.
