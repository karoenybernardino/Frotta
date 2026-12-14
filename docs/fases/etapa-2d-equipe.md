# Etapa 2d: área da equipe FROTTA e autorização de suporte

**Goal:** a equipe FROTTA cadastra clientes, liga módulos, cuida da própria equipe e vê os próprios registros; o cliente autoriza, com prazo, que a equipe veja os dados dele.

**Spec:** `docs/plano-de-desenvolvimento.md`, seções 4, 5.2 e 5.3; `docs/requisitos.md` (RF12, "Módulos que se desligam"); quadros E01, E02, E03, E08 e E09.

**Arquivos:** migration `20261215100000_equipe.sql` e `supabase/tests/equipe.test.sql`; `src/lib/equipe/` (regras com teste e ações); telas `/equipe/entrar`, `/equipe/clientes` (lista, novo, ficha), `/equipe/pessoas`, `/equipe/registros` (com CSV) e `/administracao/suporte`; `scripts/primeiro-admin-equipe.mts`; `tests/e2e/equipe.spec.ts`.

## Passos

1. Regras puras (`src/lib/equipe/regras.ts`) com teste: validação, permissões do quadro E08, filtros de Registros e CSV.
2. Migration e pgTAP.
3. Ações de servidor, telas e menu da equipe.
4. Autorização de suporte do lado do cliente.
5. e2e, tipos, lint, testes e build.

## Decisões

- Primeiro administrador da equipe: script no computador de quem publica, com a chave de serviço. Só funciona enquanto não há administrador ativo.
- Papéis seguem a tabela do quadro E08. Suspender e reativar cliente: só administrador. Ativar quem está em implantação: administrador ou implantação.
- **Quem vê dado de cliente é marcado pessoa a pessoa** em Nossa equipe (decisão de 14/12/2026); o administrador da equipe sempre vê. Sem a marca, não vê os administradores, não dá novo acesso a eles e não usa a autorização de suporte.
- **Novo acesso do administrador do cliente pede motivo por escrito** (decisão do usuário, 14/12/2026): a equipe continua gerando a senha provisória sem autorização de suporte, e o motivo (3 a 300 letras, conferido no formulário, no servidor e no banco) entra na trilha que o cliente lê.
- Sem autorização, a equipe vê o cadastro da entidade, o contrato, os módulos, a contagem de usuários e, quem for marcado, **só os administradores** (nome e código), para dar e devolver o acesso.
- Administrador de cliente só pode ser criado pela equipe quando a entidade não tem nenhum ativo.
- A equipe nunca apaga o segundo fator de um cliente, a não ser o papel administrador (celular perdido). Fica na trilha do cliente.
- Autorização de suporte: só o administrador do cliente dá (1 hora, 4 horas ou 1 dia) e encerra. Vale para quem está marcado. Libera leitura de unidades, usuários (sem CPF), perfis e trilha. Cada abertura pela equipe é registrada.
- Tabela nova para o contrato e o contato (`entidade_contratos`), sem mexer nas colunas de `entidades`.
- Só Prefeitura e Câmara (são as que o SIM aceita no banco).

## Diferenças dos quadros

- Na ficha do cliente, dados e contrato ficam numa aba só.
- Sem e-mail e sem convite: senha provisória mostrada uma vez (decisão de 14/12/2026).
- E01 usa o mesmo formulário do login; muda o título e o texto.
- Código do município no TCE-CE tem 3 números (o quadro mostra 4).
- Sem "endereço de acesso" (subdomínio): entra com o domínio, na 7.
- E02 e E03 sem veículos (3b). E03 sem Implantação, Documentos e Chamados, e sem faturas (2e e 8g). PDF do contrato entra com os anexos (2e).
- E08 sem "Chamados abertos" (8g).
- Menu do cliente ainda não esconde itens de módulo desligado: cada módulo faz isso ao nascer.

## Pronto quando

- [ ] pgTAP: papéis da equipe; a equipe só lê dado de cliente com autorização válida; vencida ou encerrada, não lê; o cliente não estica o prazo.
- [ ] Playwright: equipe cadastra cliente; o administrador entra, autoriza o suporte, a equipe vê; encerrada, deixa de ver.
- [ ] Tipos, lint, `npm test`, build e CI verdes.
