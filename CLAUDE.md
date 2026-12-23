@AGENTS.md

## Etapa atual

Etapa 8 (operação) está completa no `main`, partes 8a a 8g. A 8h somou treinamento em perguntas, menu por papel, QR, presença no posto pelo GPS e a Frota ao vivo (decisões 0006 a 0008). O que ficou de fora está em `docs/fases/etapa-8*.md` (foto, fundo de ruas no mapa, app nativo, vídeo do treinamento, saída do tanque no 994). Ao mexer em `alter policy auditoria_frota` ou na lista de `acesso_isolamento.test.sql`, mantenha a união das tabelas de todas as partes.

## Regras fixas (plano de desenvolvimento, seção 9)

1. Nenhuma tabela sem RLS, GRANT explícito e teste de isolamento.
2. Nenhuma chave privilegiada no navegador; nenhum segredo no chat, só a lista do que falta e onde colar.
3. Nenhum dado pessoal em log, erro ou teste. Dado de teste é fictício.
4. Nenhum serviço novo sem decisão em `docs/decisoes/` e registro em `docs/lgpd/`.
5. A regra do SIM vive só em `src/lib/sim`.
6. Permissão conferida no servidor em toda ação.
7. Migration compatível com a versão anterior do app (adicionar antes, remover depois). Falhou no meio: parar, não repetir às cegas.
8. Só plano gratuito. Teste nunca é enfraquecido para ficar verde.
9. Nada direto no `main`.

`C:\Users\karoe_j3g79yv\Documents\LicCont` é só leitura. `docs/telas/` é a referência visual de cada tela.
