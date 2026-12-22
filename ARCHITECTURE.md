# Arquitetura

Como o FROTTA é organizado. Stack definida em `PRODUCT.md`. Este arquivo é o ponto de partida; mudanças grandes devem ser registradas aqui.

## 01 Visão geral

```
Navegador (sistema web)  ──►  Next.js (telas + ações de servidor)  ──►  Supabase (Postgres, Auth, Storage)
Portal do posto e da oficina ─┘                                          ▲
App do motorista e do posto (offline) ───── API ────────────────────────────┘
Portal da Transparência (público, só leitura)
```

Quatro superfícies (ver `docs/mapa-de-telas.md`): sistema web, app do motorista, portal do fornecedor e portais públicos.

## 02 Stack

| Camada | Escolha |
|---|---|
| Web | Next.js 16.4, React 19.3, TypeScript, Tailwind CSS 4 |
| Banco, login, arquivos | Supabase (Postgres, Auth, Storage) com migrations, seed e testes em `supabase/` |
| Validação | Zod |
| PDF e Word | pdf-lib, pdf.js, docx |
| Testes | Vitest, Playwright, axe, tudo no CI do GitHub Actions |
| App do motorista, guarda e posto | **Recomendado, aguardando confirmação:** Expo (React Native) com TypeScript, SQLite local (`expo-sqlite`) para a fila offline. Ver seção 09 |

## 03 Estrutura de pastas (proposta)

```
src/
  app/                  rotas do Next.js (web, portal, público)
  features/             um diretório por módulo: veiculos, abastecimento, manutencao,
                        fechamento, auditoria, ...  (telas, ações, consultas do módulo)
  components/           componentes de interface compartilhados (design system)
  lib/
    sim/                regras e geradores dos arquivos do SIM (código puro, sem banco)
    validation/         esquemas Zod compartilhados entre formulário e servidor
    supabase/           clientes do Supabase (navegador e servidor)
supabase/
  migrations/           mudanças do banco, em ordem
  seed/                 dados de teste
  tests/                testes do banco (RLS, auditoria, funções)
e2e/                    testes do Playwright
docs/                   requisitos, mapa de telas, manual do SIM
marca/                  logo e manual da marca
```

## 04 Fluxo de dados

1. O usuário preenche um formulário. O esquema Zod valida no navegador.
2. A ação de servidor valida de novo com o mesmo esquema e aplica as **travas de negócio** (hodômetro, litros, intervalo).
3. O Supabase grava. Um gatilho escreve a **trilha de auditoria** na mesma transação (o IP vem do servidor, ver `docs/plano-de-desenvolvimento.md`, 5.4).
4. As telas leem por consultas com JOIN. O RLS filtra por entidade e secretaria.
5. No fechamento do mês, `src/lib/sim` lê os registros, gera os `.VCL` e um conferidor independente os lê antes de oferecer o pacote. O FROTTA entrega a quem monta a remessa; não envia ao TCE.

## 05 Regras de estrutura

- **Multi-entidade:** toda tabela de negócio tem `entidade_id` (Prefeitura, Câmara ou consórcio). O RLS garante que uma entidade nunca vê os dados de outra. Tabelas com secretaria também filtram por `unidade_id` conforme o perfil.
- **SIM isolado:** `src/lib/sim` não importa nada de interface nem de banco. Recebe dados, devolve texto de arquivo e lista de erros. Isso permite testar com arquivos reais e trocar o layout a cada novo manual anual.
- **Auditoria que não se apaga:** tabela só de inserção; ninguém tem permissão de `UPDATE` ou `DELETE` nela. Correção de dado enviado ao SIM cria registro novo ligado ao original.
- **Importações e anexos:** passam pelo mesmo fluxo de envio com progresso (ver `DESIGN_SYSTEM.md`, seção "Envio de arquivos") e são verificados no servidor.
- **Offline (app do motorista):** os registros ficam numa fila local com data e hora reais e sobem quando houver sinal. O servidor aceita o horário do aparelho só dentro de uma tolerância e guarda também o horário em que recebeu.

## 06 Desempenho: o problema N+1

Uma tela que busca 100 abastecimentos e depois busca o veículo de cada um faz 101 consultas. No teste com poucos dados ninguém percebe. Em produção, toda lista fica lenta.

Regras:
1. Listas usam JOIN ou o select aninhado do Supabase, nunca consulta dentro de laço.
2. Toda chave estrangeira usada em filtro ou junção tem índice (veículo, secretaria, entidade, data).
3. Listas grandes são paginadas no servidor.
4. Há um teste que conta as consultas de cada tela de lista (ver `TESTING.md`).

## 07 Escalabilidade

- Muitas prefeituras no mesmo banco, isoladas por `entidade_id` e RLS. Mover uma entidade grande para banco próprio fica possível porque nada depende de dados entre entidades.
- Tarefas longas (gerar `.zip` do mês, importar relatório de cartão, baixar a tabela semanal da ANP) rodam em segundo plano só quando a medição pedir (na v1, gerar o mês é chamada comum).
- Monitoramento de erros e métricas: a definir.
- Hospedagem: ver seção 10. Antes de pagar plano maior, ligue o log de consultas, abra a tela e confira se o número de consultas cresce junto com a lista.

## 08 Dados externos

| Fonte | Uso | Observação |
|---|---|---|
| API de dados abertos do SIM (`api-dados-abertos.tce.ce.gov.br/sim/`) | Órgãos, unidades, dados de referência | Sem login. Ver `docs/tce-ce-sim-frota.md` |
| ANP, levantamento semanal de preços | Referência de preço do combustível | Download semanal a automatizar |
| PGI / SimWeb | Validação oficial do arquivo | Exige login de prefeitura. Até o piloto, usamos o validador próprio |

## 09 App do motorista: tecnologia (verificado em 02/12/2026)

**Situação em 22/12/2026:** o app do motorista é a própria aplicação web instalável (PWA, decisão 0008), não Expo. Há posição gravada durante a viagem. O que segue é o estudo para um eventual aplicativo nativo.

**Recomendação: Expo (React Native) com TypeScript.** Motivos: mesma linguagem do sistema web, então os esquemas Zod e as regras de validação são reaproveitados; as fontes consultadas tratam o Expo como o caminho padrão do React Native em 2026; a documentação oficial confirma o que o app precisa.

| Necessidade | Situação na documentação do Expo |
|---|---|
| GPS pontual (só no abastecimento) | `getCurrentPositionAsync` entrega uma leitura única. Combina com a regra de não rastrear continuamente |
| Banco local para a fila offline | `expo-sqlite`: banco persistente entre reinícios do app |
| Envio de arquivos em segundo plano | `expo-file-system` tem tarefas de envio e download. **No iOS** a sessão pode continuar em segundo plano. **No Android** a opção é aceita mas ignorada |
| Câmera | Não conferi nesta rodada; o app é padrão, mas vale testar no protótipo |

Cuidados:
- **No Android o envio em segundo plano não está garantido.** A fila deve sincronizar sempre que o app abrir ou voltar ao primeiro plano, e ter uma tarefa periódica. Testar em aparelho real.
- **O offline do Supabase é básico.** Quem faz a fila é o app: cada registro nasce com um **identificador gerado no celular (UUID)**, para que reenviar nunca duplique um abastecimento. O servidor recusa o mesmo UUID duas vezes e guarda o horário de recebimento além do horário do aparelho.
- Alternativas: Flutter (ecossistema sólido, mas outra linguagem e nada reaproveitado do web) e Capacitor (roda o site dentro de um WebView, mais frágil para câmera, GPS e fila em segundo plano).
- Plano de teste: um protótipo só com a tela M06 (abastecer), offline, em um Android de entrada.

## 10 Hospedagem (verificado em 02/12/2026)

- **Banco, login e arquivos:** Supabase na região **São Paulo (`sa-east-1`)**. A região define onde ficam o Postgres, o Auth e o Storage do projeto.
- **Servidor das telas:** a Vercel tem a região **São Paulo (`gru1`)** para as funções.
- **Atenção LGPD:** dados em São Paulo não eliminam duas questões. Primeiro, os fornecedores são empresas estrangeiras, então pode haver **transferência internacional** de dados (suporte, logs, backups), que exige contrato e cláusulas-padrão da ANPD. Segundo, uma prefeitura pode exigir contratualmente hospedagem em empresa brasileira. **Não verifiquei** se o contrato (DPA) do Supabase e o da Vercel atendem à LGPD, nem onde a Vercel guarda logs. Fazer essa revisão antes do piloto.
- **Custo:** não pesquisado.
- Se um município exigir hospedagem nacional, o Supabase pode ser rodado por conta própria (self-hosting), com mais trabalho de operação.
