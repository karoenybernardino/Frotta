# Etapa 8e: treinamento por perfil e certificado

Tela: T07 (referência `docs/telas/t07-treinamento.html`). Requisito: RF22. Branch `etapa-8e`, base `main`.

## O que muda

- `/treinamento`: trilhas do perfil da pessoa, com o número de lições feitas e o selo do certificado. Gestor, controle interno e administrador veem também **quem concluiu**.
- `/treinamento/[trilha]`: lições em passos curtos, botão "Concluir lição", e, com todas feitas, "Emitir certificado". O certificado mostra entidade, nome, perfil, código e data; imprime pela própria página.
- Menu da conta: "Treinamento" deixa de ser "em breve".
- Banco: `licoes_concluidas` e `certificados_treinamento` (imutáveis), funções `concluir_licao` e `emitir_certificado`. O código do certificado é `TRE-AAAA-NNNN`, por entidade e por ano.

## Decisões

| Assunto | Decisão |
|---|---|
| Onde mora o conteúdo | No código (`src/lib/treinamento/trilhas.ts`), não no banco: mudar o texto é mudar o código, com revisão. O banco guarda só o código da lição |
| Quem confere a trilha completa | A ação do servidor manda ao banco a lista de lições da trilha; o banco confere que a pessoa concluiu todas. O banco não conhece o conteúdo |
| Trilhas | gestor (gestor geral, administrador), operador (responsável pelo transporte, solicitante, guarda), fiscal, motorista, controle interno. Quem acumula papéis recebe todas |
| Vídeo | Fora. Só texto nesta parte: não há vídeo produzido, e hospedar vídeo seria serviço novo (regra 4). O formato aceita lição com vídeo depois |
| Certificado | Código sequencial por entidade e ano, imutável; pedir de novo devolve o mesmo. Vale como comprovação ao controle interno, que vê a lista |
| Dado pessoal | Nome da pessoa e o que ela concluiu. Linha nova no mapa de dados da LGPD não é necessária: é dado do próprio usuário, já tratado em `usuarios`; o acesso do gestor e do controle interno está no texto da tela |
| Conteúdo das lições | Primeira versão escrita a partir das telas que já existem; precisa de revisão de quem opera o sistema antes do piloto |

## Pronto quando

- [x] pgTAP `treinamento.test.sql`: anon sem acesso; lição repetida não duplica; certificado só com todas as lições; mesmo código ao pedir de novo; numeração por entidade; cada um vê o seu, gestor e controle veem a entidade, outra entidade nada.
- [x] Vitest das trilhas (códigos únicos e válidos, todo papel tem trilha). Playwright `treinamento.spec.ts` (só no CI).
- [x] `npm run tipos`, `lint`, `vitest`.
