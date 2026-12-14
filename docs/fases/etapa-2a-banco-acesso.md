# Etapa 2a: esquema, RLS e auditoria

**Goal:** banco de acesso da Etapa 2, sem tela e sem login: uma entidade não lê a outra, a auditoria recusa alterar e módulo desligado recusa lançamento.

**Spec:** `docs/plano-de-desenvolvimento.md`, seções 5.2 a 5.4 e 7; `SECURITY.md`; `docs/requisitos.md` (RF12). Base portada do LicCONT (`20261108140000_acesso.sql`).

**Arquivos:** `supabase/migrations/20261214120000_acesso.sql` e `supabase/tests/acesso_isolamento.test.sql`. Os testes rodam só no CI (sem Docker).

## Decisões

- Tabelas: `municipios`, `entidades`, `unidades`, `usuarios`, `vinculos`, `equipe`, `entidade_modulos`, `auditoria`.
- Um usuário pertence a **uma** entidade (5.2: cada código é de uma só entidade). A mesma pessoa na Prefeitura e na Câmara tem dois cadastros.
- Administrador é papel de vínculo. Administrador, gestor geral e controle interno só enxergam a entidade com segundo fator (`aal2`).
- Nada é apagado: usuário, unidade, vínculo e módulo são desativados.
- Ninguém altera o próprio acesso.
- Entidade e módulos: só a equipe FROTTA, papéis administrador e implantação (suposição; conferir na 2d).
- CPF não é lido direto pela API; a leitura com registro de quem viu vem na 2c.
- Auditoria por gatilho, sem nome e sem CPF. O IP entra na 2b, pela função chamada pelo servidor.
- Sem provedor de e-mail no início (decisão de 14/12/2026): acesso por senha provisória.

## Fica para depois

`tentativas_login` e registro de sessão (2b); autorização de suporte, encerrar sessões e ver CPF (2c); primeiro administrador, equipe e registros da equipe (2d); timbrado, anexos e documentos (2e); órgãos por exercício (3a); papéis de prefeito, motorista, posto e oficina (8 e 9a).

## Pronto quando

- [ ] `supabase test db` verde no CI: isolamento, segundo fator, módulo desligado, auditoria imutável.
- [ ] Toda tabela de `public` está na lista do teste de isolamento.
