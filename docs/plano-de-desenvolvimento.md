# FROTTA — Plano de desenvolvimento

Versão 3, 11/12/2026 · Karoeny. Substitui a versão 2 (02/12/2026).

**O que mudou na versão 3** (decisões tomadas durante as telas, de 08 a 11/12/2026):

| Mudança | Onde |
|---|---|
| Login por **código de acesso** (ex.: SVE-4821) e senha, não por CPF | 5.2 |
| **Área da equipe FROTTA** (E01 a E10) com papéis próprios; suporte ao vivo (T113) | 2d e 8g, 5.3 |
| Só a equipe FROTTA liga e desliga os 4 módulos opcionais | 2d |
| Portal da Transparência não é módulo: toda entidade tem, o prefeito liga ou desliga no T08 (começa desligado) | 9a e 10a |
| Documento com **papel timbrado e brasão**, anexos e histórico em todo cadastro e pedido | nova 2e, usada por todas as etapas |
| **Um só app** para motorista, guarda e posto (M01 a M14) | 8c |
| Site institucional (S01) e gerador de DFD, ETP e TR (W03), com revisão jurídica antes de ir ao ar | 7c, portão na seção 10 |
| Telas em HTML prontas em `docs/telas/`: são a referência de cada tela; a trilha de desenho acabou | 4, 4.1, 8 |
| Cores do escuro (sucesso, erro, informação) já aprovadas em `docs/telas/base.css` | Etapa 0 |

Este é o manual a seguir. O **quê** está em `docs/requisitos.md` (fonte da verdade). Aqui está o **como**, **com o quê**, **em que ordem** e **o que precisa ser provado** em cada passo. Feito com o processo do Superpowers (`brainstorming` e `writing-plans`), sobre o manual do SIM e o código real do LicCONT.

Planos executáveis já escritos: [Etapa 0](fases/etapa-0-fundacao.md) e [Etapa 1](fases/etapa-1-nucleo-sim.md).

## 1. O que mudou da versão 1

| Falha da versão 1 | Correção |
|---|---|
| O `.zip` mensal era tratado como entrega do FROTTA | O manual do SIM (4.2 e 4.3) diz que o `.zip` leva **todos** os arquivos do mês, com a contabilidade e o ofício, e o PGI confere somatórios de receita e despesa. O FROTTA entrega os `.VCL` da frota **para quem monta a remessa** (seção 6) |
| O PGI só era testado na Etapa 5 | O núcleo do SIM vem na Etapa 1. Os arquivos vão ao PGI assim que um município ceder o teste, sem esperar telas |
| "Corrigir dado enviado" parecia um reenvio | O manual (4.6.2) exige **requerimento protocolado no TCE**. O sistema trava o mês entregue e gera o pacote do requerimento |
| Login com CPF sem dizer como | O Supabase Auth entra por e-mail ou telefone. Seção 5.2 define a solução |
| Isolamento só por entidade | O 989 exige veículo único **por município**: Prefeitura e Câmara dividem o município. Seção 5.4 |
| Abastecimento ligado à secretaria | Os campos 3 a 7 do 994 e do 995 são os da **destinação** (992). O lançamento aponta para a destinação |
| "Dezenas de milhares de abastecimentos por mês" | Errado. Em outubro de 2025, nos 184 municípios baixados: mediana 684 por mês, maior 5.822. Sem fila de tarefas na v1 |
| Começar do zero | O LicCONT já tem CI, RLS, login, segundo fator, auditoria e CSP funcionando. O FROTTA **porta** isso |
| Início, alertas e relatório mínimo só depois do piloto | Entram na v1, junto do fechamento |
| Piloto com dado real antes do advogado | Contrato e anexo de LGPD são exigidos **antes do piloto**, não só antes da venda |
| Fase 1 do produto e Fase 1 do plano com o mesmo nome | "Fase de produto 1 a 4" é a de `requisitos.md` e do mapa de telas. Aqui são **Etapas 0 a 11** (seção 4) |
| Sem plano de implantação do município | Etapa 3 traz importação da frota por planilha e ponto de partida dos hodômetros |
| Máquinas sem RENAVAM misturadas ao SIM | O manual só aceita veículo com RENAVAM no 989, 990 e 992. Máquina sem RENAVAM é controle interno e não é exportada |

## 2. Princípios

1. **Risco primeiro.** A ordem das etapas é a ordem do que pode matar o produto: arquivo errado, vazamento entre entidades, piloto que não fecha o mês.
2. **Cada etapa funciona sozinha** e termina com prova, não com opinião.
3. **Portar antes de escrever.** Se o LicCONT resolveu, copiar e adaptar.
4. **O banco garante.** Isolamento, unicidade e auditoria vivem no Postgres. A tela só ajuda.
5. **Tela só depois do quadro aprovado** por você, no claro e no escuro.
6. **Nada pago sem seu sim.**

## 3. Abordagens consideradas

| Abordagem | Vantagem | Problema |
|---|---|---|
| A. Telas e módulos na ordem dos requisitos (versão 1) | Você vê tela cedo | Descobre no fim que o arquivo não passa |
| **B. Núcleo do SIM primeiro, base portada do LicCONT, depois fatias por tabela (escolhida)** | Maior risco cai na Etapa 1; a base fica pronta em menos tempo | As primeiras etapas mostram pouca tela. Compensa com o desenho correndo em paralelo |
| C. Copiar o LicCONT inteiro e trocar o domínio | Início mais rápido | Traz 3D, etiquetas, OCR e telas que não servem; limpeza custa mais que portar só a base |

## 4. Etapas

**Situação em 20/12/2026:** Etapas 0 a 6 no `main` (PRs até a #30). Do núcleo do SIM faltam a conferência do layout contra o PDF e o teste da amostra no PGI, que não trava etapa (decisão de 14/12/2026). Etapa 8 em andamento, uma branch por parte: 8a condutores e uso (T18, T20 a T22, T30 a T36), 8f caixa e assinatura (T110 a T112, W04), 8g área da equipe FROTTA (E04 a E07, E10, T113). Partes 8a a 8g prontas: 8b requisição, posto e oficina, 8c app do motorista (PWA, sem foto, GPS nem QR), 8d, 8e. Falta decidir o que fica pendente em cada uma (ver `docs/fases/etapa-8*.md`).

Cada etapa é um ou mais planos próprios, escritos quando a anterior fecha (escrever todos agora produz plano velho). Tamanho: P, M ou G, relativo entre elas; sem prazo em dias porque não medi ritmo.

| Etapa | Entrega | Pronta quando | Depende de | Tam. |
|---|---|---|---|---|
| **0 Fundação** | Repositório, CI portado, tema claro e escuro, CSP, convenção de RLS | CI barra de propósito: tabela sem RLS, segredo, contraste ruim e zero testes | — | P |
| **1 Núcleo do SIM** | `src/lib/sim`: layout, gerador, validador e conferidor das 7 tabelas, sem banco e sem tela | Arquivos de referência das 7 tabelas conferem byte a byte; amostra fictícia pronta para o PGI | 0 | M |
| **2 Acesso e auditoria** | Entidades, unidades, usuários, papéis, login por código de acesso, segundo fator, auditoria, área da equipe FROTTA, módulos por entidade, documentos com timbrado, anexos e histórico | pgTAP prova que A não lê B, que a auditoria recusa alterar e que módulo desligado recusa lançamento no banco | 0 | G |
| **3 Frota (989 a 993)** | Órgãos pela API do TCE, fornecedores, veículos, locados, cedidos, destinação, baixa, virada de exercício, importação por planilha | Frota fictícia importada gera 989 a 993 sem erro | 1, 2 | G |
| **4 Abastecimento (994)** | Lançamento com travas, selo de evidência, importação do cartão | Cada bloqueio testado no limite exato; dois lançamentos simultâneos não furam a trava | 3 | G |
| **5 Manutenção (995)** | Ordem de serviço, empenho prévio, OS com vários veículos | 995 confere | 4 | M |
| **6 Fechamento** | Fechamento do mês, erros, pacote, histórico, requerimento, Início, alertas básicos, dois relatórios mínimos | Uma pessoa que nunca viu o sistema fecha um mês fictício só com a tela | 4, 5 | M |
| **7 Prontidão e piloto** | LGPD, backup restaurado, revisão de segurança, carga, site (S01), gerador de DFD, ETP e TR (W03), piloto real | Arquivo do município **aceito no PGI** e mês entregue | 6, 8, 9, 10 e os portões da seção 10 | G |
| **8 Operação** | 8a condutores e uso · 8b QR, posto, oficina e nota · 8c app único (motorista, guarda e posto) · 8d tanque e pneus · 8e treinamento · 8f caixa e assinatura (portar do Prummo) · 8g equipe FROTTA: suporte ao vivo, envios, painel, faturamento e comunicados | Abastecimento por QR sem sinal, sem duplicar | 6 | G |
| **9 Gestão** | 9a painéis e prefeito · 9b multas, sinistros, despesas, peças e leilão · 9c preço × ANP, score e WhatsApp · 9d defesa, LAI e API | Cada relatório de `requisitos.md` sai em PDF, Excel, CSV e impressão | 6 (9a usa 8a) | G |
| **10 Educação, saúde e transparência** | 10a Portal da Transparência (W01, W02, W05, W06; liga e desliga pelo prefeito) · 10b transporte escolar · 10c TFD | Revisão jurídica feita antes de 10b e 10c. 10a não depende dela | 9a | M |
| **11 Inteligência (opcional)** | Leitura de fotos, previsão, roteirização | Decidir depois do piloto | 9 | — |

**Decisão de 08/12/2026: o piloto só começa com tudo pronto.** A **v1 são as Etapas 0 a 10**, na ordem 0 a 6, depois 8, 9 e 10, e por último a 7 (os números não mudaram). As etapas 1 e 2 podem andar juntas (arquivos diferentes). A 5 vem depois da 4a, porque muda uma trava dela.

**Correspondência com `requisitos.md`:** fase de produto 1 = etapas 2 a 7; fase 2 = etapa 8; fase 3 = etapas 9 e 10; fase 4 = etapa 11. As fases do mapa de telas são as fases de produto.

**Telas:** todas já têm quadro aprovado em `docs/telas/` (índice em `index.html`). Cada tela programada segue o quadro: medidas, textos, estados e dados de exemplo. Diferença entre quadro e código é defeito, salvo decisão escrita.

### 4.1 Planos de cada etapa

| Etapa | Planos (um arquivo em `docs/fases/` cada) | Telas |
|---|---|---|
| 0 | `etapa-0-fundacao.md` | `/design` (apoio) |
| 1 | `etapa-1-nucleo-sim.md` | nenhuma |
| 2 | 2a esquema, RLS e auditoria · 2b login por código de acesso, segundo fator e recuperação · 2c usuários, unidades e autorização de suporte · 2d área da equipe: clientes, módulos, equipe e registros · 2e documentos: timbrado e brasão, PDF, anexos e histórico | T01 T02 T03 T06 T94 T95 T97 T100 · E01 E02 E03 E08 E09 |
| 3 | 3a órgãos e fornecedores · 3b veículos · 3c locados e cedidos · 3d destinação, baixa e virada · 3e importação | T10 a T17, T96, T98, T99 |
| 4 | 4a lançamento e travas · 4b anexos · 4c importação do cartão | T40 T41 T42 |
| 5 | 5 ordem de serviço | T50 T51 |
| 6 | 6a fechamento e pacote · 6b requerimento · 6c Início, alertas e relatórios | T04 T05 T80 a T84 T91 |
| 7 | 7a LGPD e segurança · 7b backup e carga · 7c site e gerador de DFD, ETP e TR · 7d roteiro do piloto | S01 W03 |
| 8 | 8a T07 T18 T20 a T22 T30 a T36 · 8b T43 a T46 T48 T52 T53 P01 a P05 · 8c M01 a M14 · 8d T54 a T56 T65 a T68 · 8e T07 · 8f T110 a T112 W04 · 8g E04 a E07 E10 T113 | conforme a coluna |
| 9 | 9a T04 completo, T05 completo, T08, T19 · 9b T57 T60 a T63 T120 · 9c T23 T47 · 9d T90 T92 T93 T101 a T103 | conforme a coluna |
| 10 | 10a W01 W02 W05 W06 · 10b T70 a T72 · 10c T73 | conforme a coluna |
| 11 | escrita depois do piloto | — |

Os planos das etapas 2 a 10 são escritos quando a anterior fecha.

### 4.2 Onde cada requisito nasce

| Requisito | Etapa | Requisito | Etapa |
|---|---|---|---|
| RF01 a RF04 | 3 | RF13, RF22 | 8d, 8e |
| RF05, RF06 | 8a, 8c | RF14 | 7c (DFD, ETP e TR); portabilidade em 9d |
| RF07 web e cartão | 4 | RF15, RF16, RF17 | 10b, 10c, 10a |
| RF07 app, QR, GPS | 8b, 8c | RF18, RF19 | 9b |
| RF08 web | 5 (fluxo completo em 8b) | RF20, RF21 | 9d |
| RF09, RF10 | 9b | Exportação SIM | 1 e 6 |
| RF11 | 9a e 9c | Transversais (tema, envio, N+1) | 0, 4b e toda lista |
| RF12 | 2 | Empenho no abastecimento | 4a |
| RF23 caixa e assinatura | 8f | Desligar módulos | 2d (só a equipe FROTTA liga e desliga); cada módulo respeita ao nascer |
| RF23 timbrado, anexos, histórico | 2e (base); cada tela usa ao nascer | Portal da Transparência ligado pelo prefeito | chave e histórico na 9a (T08); páginas na 10a |

Itens menores e onde caem:

| Item | Etapa |
|---|---|
| Horímetro e sua trava | 3b, 4a, 5 |
| Bloqueio "abastecimento com OS em aberto" | 5 (a OS nasce com situação aberta ou concluída); por isso a 5 acrescenta a trava na 4a |
| Bloqueio "sem autorização prévia" | **8b**, porque depende da requisição. Antes da 8b o lançamento registra quem autorizou, sem bloquear |
| Franquia do locado (T13) | 3c por leitura de hodômetro; uso detalhado em 8a |
| Termo de transferência (T18) | 8a (a mudança de unidade em si já está na 3d) |
| Cotas (T46), preventiva (km, tempo, horas), pneus, vistoria, veículo substituto | 8b e 8d |
| E-mail e resumo diário | 6c, com a primeira rotina agendada |
| Licenciamento e seguro | 9b |
| Relatórios mínimos da v1 | Arquivos SIM do mês e Relatório de abastecimento |

Alertas de `requisitos.md` que dependem de dado da v1 entram na 4 e na 6; os que dependem de condutor, GPS, multa ou tanque entram com o módulo.

## 5. Decisões técnicas

### 5.1 Pilha

| Camada | Escolha |
|---|---|
| Web | Next.js 16.4, React 19.3, TypeScript estrito, Tailwind 4, produção com versões exatas no `package.json` |
| Dados | Supabase (Postgres 17, Auth, Storage) com `@supabase/ssr`; toda leitura e escrita com a sessão do usuário, para o RLS valer. `service_role` só em login, rotina e painel da equipe |
| Validação | Zod, o mesmo esquema no formulário e no servidor |
| Arquivos | `fflate` (zip), `read-excel-file` (planilha), `pdf-lib`, `pdf.js`, `docx` |
| App | Expo e `expo-sqlite` (**falta confirmar**), só na 8c |
| Testes | Vitest, Playwright com axe, pgTAP |
| Rotinas | Vercel Cron a partir da 6c (resumo diário). Gerar o mês é chamada comum, medida na 7b |

**Idioma do código: português, como no LicCONT.** A versão 1 propunha inglês. Portar o LicCONT e usar os termos do manual do SIM (`odometro`, `destinacao`, `baixa`) sem tradução evita erro. Regras em `CODE_STYLE.md`.

### 5.2 Login com código de acesso (decisão de 11/12/2026)

1. O código tem 3 letras da entidade e 4 números sorteados (`SVE-4821`; a equipe usa `FRT-`). O sistema gera, é único, não muda e não é reaproveitado. Fica em `usuarios.codigo_acesso`. O Auth guarda um e-mail interno aleatório (`<uuid>@login.frotta.invalid`), nunca o CPF nem o e-mail real.
2. A pessoa digita código e senha. O servidor, com chave de serviço, acha o usuário e chama o Auth. Falha demora o mesmo tempo e mostra a mesma mensagem, exista ou não o código. O código não é segredo; quem protege é a senha, o bloqueio e o segundo fator.
3. Cinco tentativas erradas travam por 15 minutos (texto das telas T01, M01, E01). Contagem por código (HMAC com segredo do servidor) e por IP, num passo atômico no banco. Falha de consulta nega o acesso.
4. Convite por e-mail, válido 48 horas: a pessoa cria a própria senha. Recuperação de senha ou do código esquecido por link de uso único para o e-mail cadastrado. Sem e-mail (motorista), o administrador gera senha provisória que precisa ser trocada, e isso vai para a auditoria.
5. Cada código pertence a uma única entidade. A mesma pessoa na Prefeitura e na Câmara tem dois códigos.
6. Segundo fator (TOTP) obrigatório para administrador, gestor geral, controle interno e equipe FROTTA. O banco exige `aal2` nesses papéis, não só a tela. **Não portar** a migration `segundo_fator_opcional` do LicCONT, que desliga essa exigência.
7. Quem desliga um usuário corta o acesso na hora: o RLS confere sessão e vínculo nas tabelas, não no token.
8. Sai sozinho após 30 minutos parado.

### 5.3 Papéis e segregação

Vínculo = usuário × entidade × unidade × papel. `unidade_id` vazio significa "todas", permitido só a administrador, gestor geral, controle interno e prefeito. Cada usuário pertence a uma entidade: a mesma pessoa na Prefeitura e na Câmara tem dois códigos (5.2).

| Papel | Lê | Escreve | Desde |
|---|---|---|---|
| Equipe FROTTA (papéis: administrador, implantação, suporte, financeiro, conforme E08) | Cadastro de entidades. Dado de cliente só com **autorização de suporte** com prazo, dada pelo cliente no suporte ao vivo e registrada | Entidade, primeiro administrador, **módulos contratados** (só ela liga e desliga) | 2 |
| Administrador | Configuração e usuários | Configuração e usuários | 2 |
| Gestor geral | Tudo da entidade | Frota, lançamentos, fechamento | 2 |
| Responsável do transporte | Suas unidades | Lançamentos das suas unidades | 2 |
| Fiscal do contrato | Suas unidades | Conferência de nota (8b) | 2 |
| Controle interno | Tudo, sem editar | nada | 2 |
| Prefeito ou Presidente | Painel | Só liga e desliga o Portal da Transparência, com motivo | 9a |
| Solicitante, motorista, guarda, posto, oficina | O próprio | O próprio | 8 |

A segregação é regra no banco, por lançamento: `autorizado_por <> conferido_por`; motorista não autoriza o próprio; guarda não é condutor.

### 5.4 Modelo de dados

| Tabela | Pontos que a versão 1 não tinha |
|---|---|
| `municipios` | Código do TCE. Base de Prefeitura e Câmara |
| `entidades` | `municipio_id`, tipo (P, C), situação, **modo de entrega** (seção 6), sigla do código de acesso, timbrado (modelo, brasão, cabeçalho, rodapé) |
| `entidade_modulos` | Os 4 opcionais (combustível, manutenção, multas e sinistros, escolar e pacientes), com motivo e histórico; escreve só a equipe FROTTA. Portal da Transparência em campo próprio, escreve só o prefeito |
| `equipe`, `chamados` | Pessoas e papéis da equipe FROTTA; chamados de suporte |
| `orgaos`, `unidades` | Por exercício; mudam a cada ano |
| `veiculos` | `medidor`: hodômetro, horímetro ou os dois. `renavam` opcional (máquina sem RENAVAM não vai ao SIM). Índice único de `renavam` **por município**: função do banco responde só "já cadastrado", sem revelar de quem |
| `destinacoes` | Linha do tempo por exercício: órgão, unidade, data de inclusão, finalidade, hodômetro. Pode haver mais de uma ativa |
| `baixas` | Uma por destinação; motivo 2 ou 3 exige nova destinação na mesma transação |
| `locacoes`, `cessoes` | 990 e 991 |
| `fornecedores`, `contratos`, `precos_contratados` | Vigência; administradora de cartão é fornecedor |
| `abastecimentos` | `destinacao_id` obrigatório quando o veículo tem RENAVAM; único por (veículo, data, hodômetro), **só entre os não cancelados**; `horimetro` para máquina |
| `ordens_servico`, `os_veiculos` | Um registro 995 por veículo; único por (OS, veículo) entre os não cancelados; situação aberta, concluída ou cancelada |
| `competencias` | Mês por entidade: aberta, em conferência, entregue, reaberta. Entregue bloqueia escrita |
| `sim_pacotes` | Arquivo gerado, resumo SHA-256, versão do layout, quem e quando |
| `requerimentos` | Correção pós-entrega ligada ao registro original |
| `anexos` | Um lugar para arquivos, com dono, ligado a qualquer cadastro ou pedido |
| `documentos` | PDF gerado no timbrado da entidade, com protocolo, código de conferência e versão; assinado não muda |
| `auditoria`, `autorizacoes_suporte`, `tentativas_login`, `aceites` | Só inclusão em `auditoria` |
| `configuracoes` | Limites dos alertas |

Regras que valem para todas:

- `entidade_id` em tudo que é do cliente, `unidade_id` onde a secretaria importa; chave estrangeira composta com `entidade_id`, para um registro nunca apontar para outra entidade.
- **Nada é apagado.** Cancelar exige motivo; o registro fica.
- Dinheiro e litros em `numeric`; em TypeScript, texto decimal ou inteiro escalado, nunca `number` com fração. Preço guarda 3 casas (o posto cobra 6,589) e sai com 2 no SIM; a soma é conferida com a tolerância do arredondamento.
- Datas do SIM são `date`, no fuso `America/Fortaleza`. Abastecimento das 23h30 cai no dia certo.
- Trava de hodômetro roda com bloqueio da linha do veículo: dois lançamentos simultâneos não passam.
- Lançamento retroativo compara com o vizinho **anterior e o posterior** por data, não só com o último digitado.
- **Horímetro** segue as mesmas travas do hodômetro (etapas 3b, 4a e 5) e não sai no SIM.
- Troca de painel (hodômetro volta a zero) é evento próprio, com justificativa e anexo; sem ele o veículo ficaria travado para sempre.
- Auditoria por gatilho na mesma transação. O IP chega por função `registrar` chamada pelo servidor, porque o gatilho sozinho só enxerga o IP do próprio servidor. Nome, CPF e senha não vão para `antes` e `depois`.
- Leitura de dado pessoal completo (CPF, CNH) passa por função que registra quem viu.

### 5.5 Desempenho

Lista paginada no servidor, sem consulta em laço, índice em toda chave estrangeira, teste que conta consultas com 10 e com 100 linhas. Carga na 7b com 6.000 abastecimentos por mês e 24 meses (o maior município real mais folga).

### 5.6 Envio de arquivos

TUS (retomável) direto ao Storage privado, progresso real e fila independente (`DESIGN_SYSTEM.md`, 10). O servidor confere tipo pelo conteúdo, tamanho e dono. Começa em 10 MB por arquivo.

## 6. Como o arquivo chega ao TCE

O FROTTA **não envia**. Quem monta a remessa do mês, quase sempre a contabilidade, junta os arquivos da frota aos outros.

| Modo da entidade | O que sai |
|---|---|
| **A. Entregar à contabilidade (padrão)** | `.zip` com os `.VCL` e o relatório de conferência, nome próprio do FROTTA |
| B. Remessa própria | `.zip` com o nome oficial do SIM. Só libera depois de confirmado que o TCE aceita remessa só da frota (**não confirmado**) |

Fluxo: aberta → conferir (erros por registro, com botão para corrigir) → fechar (gestor geral) → gerar → **registrar a entrega** (quem recebeu, quando) → recibo do SIM anexado. Depois de entregue, correção só por requerimento assinado pelo gestor. O manual (4.6.2) tem três vias, e o sistema diz qual cabe: **acréscimo** (registro que faltou), **atualização** (só campo com asterisco no layout) e **exclusão** (só erro em campo de identificação, sem vínculo com outra tabela). Monta o texto, a quantidade de registros e o arquivo só com eles. Litros, preço e total da 994 não têm asterisco e não são identificação: **o manual não mostra via para corrigir** (pergunta 12). Por isso a conferência antes do fechamento é a tela mais importante.

Regra de ouro: **o gerador e o conferidor são códigos separados**. O conferidor lê o arquivo pronto como o PGI leria; se os dois compartilhassem a lógica, errariam juntos.

### 6.1 Perguntas ao TCE-CE e ao piloto

São 15. Enviar já: a resposta demora e muda o produto. O sistema nasce com a suposição da direita, isolada em um ponto do código.

| # | Pergunta | Suposição até lá |
|---|---|---|
| 1 | Dá para enviar remessa só com `.VCL`, separada da contabilidade? | Não. Modo A |
| 2 | Hodômetro com menos de 6 dígitos leva zeros à esquerda? O manual diz "numérico com 6 posições", sem "até" | Sem zeros |
| 3 | Como termina a linha (CRLF ou LF)? | CRLF, por ser "ASCII MS-DOS" |
| 4 | Aspas dentro do texto | Removidas na exportação |
| 5 | Prazo "dia 30" em fevereiro | Último dia do mês |
| 6 | Abastecimento com combustível de tanque próprio | Fica fora até a resposta |
| 7 | Veículo que muda da Prefeitura para a Câmara: novo 989 ou só 992? | Só 992 (manual e.6); fica de fora da v1 como mudança automática |
| 8 | Dois abastecimentos no mesmo dia sem rodar (gasolina e GNV) | Bloqueado, como diz o manual |
| 9 | O `PAAAAA` do exemplo da Prefeitura é literal? | Literal |
| 10 | 995 no mês da OS ou do empenho (o manual se contradiz) | Mês da OS (614 de 614 em Sobral) |
| 11 | Hodômetro maior que 999.999 | Bloqueia e avisa |
| 12 | Como corrigir litros, preço ou total da 994 já entregue? O grupo `.VCL` não está nas listas de acréscimo e atualização até 31/01 | Sem via automática; o sistema registra e orienta o requerimento |
| 13 | Em janeiro, a 992 repete a data de inclusão original? | Repete (manual d.1: "como no exercício anterior") |
| 14 | Tombo com menos de 20 posições leva zeros à esquerda? | Leva (exemplo do manual), e precisa bater com a 980 |
| 15 | Dá para testar no PGI um pacote só de frota, sem enviar? | Não sabemos; o plano B é juntar os `.VCL` à remessa de teste da contabilidade |

## 7. Segurança e LGPD

Controles em `SECURITY.md`; dados, bases legais e suboperadores em `docs/lgpd/pacote-lgpd.md`. A prefeitura é a controladora; o FROTTA, o operador.

| Ameaça | Defesa | Prova |
|---|---|---|
| Entidade lê outra | RLS, chave composta, sessão conferida na tabela | pgTAP que percorre **todas** as tabelas do catálogo e falha se uma nova não tiver RLS, GRANT e teste |
| Escalar o próprio papel | Gatilho; usuário não altera o próprio acesso | pgTAP |
| Descobrir CPF pelo login | Tempo e mensagem iguais, limite por CPF e IP | Vitest e Playwright |
| Auditoria adulterada | Gatilhos contra UPDATE, DELETE e TRUNCATE | pgTAP |
| Texto malicioso em planilha ou anexo | Tipo conferido pelo conteúdo, limite de linhas e tamanho, célula que começa com `=`, `+`, `-`, `@` neutralizada no CSV | Vitest |
| Script injetado | CSP com nonce por requisição | Playwright |
| Chave vazada | Só no servidor; Gitleaks em todo PR | CI |
| Equipe FROTTA olhando dado | Autorização de suporte com prazo | pgTAP |
| Perda de dados | Backup do plano pago e restauração ensaiada | 7b |

Crianças (10b) e saúde (10c) não começam sem revisão jurídica. GPS e fotos só na etapa 8, com relatório de impacto antes.

## 8. Design

Os quadros de `docs/telas/` estão prontos (servidor `telas` do `.claude/launch.json`). Fluxo de cada tela: abrir o quadro → código com medidas, textos e estados do quadro → `/impeccable critique` e `audit` → comparação lado a lado com o quadro no PR. Elemento que não está no quadro não é inventado; estado que falta é perguntado. As telas são compactas e pensadas primeiro para computador, depois celular.

Direção em `DESIGN_SYSTEM.md`: degradê, vidro só no web, âmbar como único destaque. Cartão com tabela ou formulário longo é sólido. Se o contraste sobre o degradê falhar no axe, o token muda, não o teste.

## 9. Como o trabalho acontece

| Passo | Ferramenta | O que sai |
|---|---|---|
| 1 Entender | Graphify e leitura do código afetado | O que muda |
| 2 Desenhar (só se houver decisão nova) | Superpowers `brainstorming` | Desenho aprovado |
| 3 Planejar | Superpowers `writing-plans` | Plano em `docs/fases/` |
| 4 Executar | `subagent-driven-development` ou `executing-plans`, com `test-driven-development`; Ponytail no código | Branch com commits pequenos |
| 5 Provar | `verification-before-completion` e agente `testador-qa` | Saída real dos testes |
| 6 Revisar | `requesting-code-review`; agentes `auditor-seguranca`, `banco-de-dados`, `conformidade-lgpd`, `revisor-design` conforme o que a mudança toca | Achados resolvidos |
| 7 Entregar | PR com modelo; **você aprova** | `main` |
| 8 Publicar | Vercel publica; CI aplica migrations | Produção |

Regras fixas do `CLAUDE.md`:

1. Nenhuma tabela sem RLS, GRANT explícito e teste de isolamento.
2. Nenhuma chave privilegiada no navegador; nenhum segredo no chat, só a lista do que falta e onde colar.
3. Nenhum dado pessoal em log, erro ou teste. Dado de teste é fictício.
4. Nenhum serviço novo sem decisão em `docs/decisoes/` e registro em `docs/lgpd/`.
5. A regra do SIM vive só em `src/lib/sim`.
6. Permissão conferida no servidor em toda ação.
7. Migration compatível com a versão anterior do app (adicionar antes, remover depois). Falhou no meio: parar, não repetir às cegas.
8. Só plano gratuito. Teste nunca é enfraquecido para ficar verde.
9. Nada direto no `main`. Repositório privado em conta gratuita não aplica essa trava (decisão 0002 do LicCONT): vale por disciplina até o plano pago.

## 10. Portões

Sem isto, a etapa seguinte não começa. São seus, não meus.

| Antes de | Precisa |
|---|---|
| Etapa 0 | Confirmar nome do repositório; saber se a conta Supabase tem vaga |
| Etapa 2 | Escolher provedor de e-mail (ou aceitar só senha provisória no início) |
| Site e gerador no ar (7c) | Revisão jurídica dos textos de DFD, ETP e TR; e-mail e WhatsApp de contato do site |
| Piloto (7d) | Amostra aprovada no PGI antes do primeiro envio real; advogado e anexo de LGPD assinado; DPO; DPA do Supabase e da Vercel; planos pagos; domínio; backup restaurado |
| 8c | Confirmar Expo; contas Google e Apple; RIPD do GPS |
| 10b, 10c | Revisão jurídica de crianças e de saúde |

**Vaga no Supabase:** o plano gratuito permite 2 projetos ativos por conta (decisão 0001 do LicCONT). Se o Prummo e o LicCONT já ocupam as duas, o FROTTA precisa de outra conta ou de plano pago. Até a Etapa 2 isso não trava: o banco local do CI basta.

**Sem Docker nesta máquina:** testes de banco rodam só no CI, o que atrasa cada tentativa nas etapas 2 e 3. Recomendo instalar o Docker Desktop antes da Etapa 2 (conferir a licença).

## 11. Sistemas e custos

Preços não pesquisados. "Grátis" é o plano usado até o seu aviso.

| Sistema | Para quê | Etapa | Dado pessoal | Pago quando |
|---|---|---|---|---|
| GitHub e Actions | Código e CI | 0 | não | repositório privado com branch protegida |
| Vercel (`gru1`) | Publicar | 0 | passa | piloto (Hobby é não comercial) |
| Supabase (`sa-east-1`) | Banco, login, arquivos | 2 | **sim** | piloto (backup, sem pausa) |
| E-mail transacional | Recuperação e avisos | 2 | **sim** | a escolher |
| Monitoramento de erros | Falhas | 7 | configurar sem | a escolher |
| Domínio | Endereço | 7 | não | sempre |
| Expo, Google Play, Apple | App | 8c | **sim** | 8c |
| Mapa e endereço | GPS × posto | 8c | **sim** | a escolher |
| WhatsApp | Alertas | 9c | **sim** | a escolher |
| API do TCE-CE e ANP | Órgãos e preços | 3 e 9c | não | nunca |

A chave anônima do Supabase e as variáveis entram na Vercel por você. O navegador da prefeitura não fala com o TCE: só o servidor, com resposta guardada, porque a API pode recusar IP de fora do Brasil (relato não confirmado; as funções ficam em `gru1`).

## 12. Qualidade

| Tipo | Cobre | Meta |
|---|---|---|
| Vitest | SIM, travas, cálculos | Toda regra no limite exato |
| pgTAP | RLS, gatilhos, unicidade, corrida | 100% das tabelas |
| Playwright e axe | Os cinco caminhos do mapa de telas, nos dois modos | Zero violação |
| Contagem de consultas | Listas | Não cresce com as linhas |
| Semgrep, Gitleaks, `npm audit` | Código, segredos, dependências | Zero alto |

Feito significa: critério da etapa provado com saída real, revisões resolvidas, plano atualizado, o que não foi verificado dito no PR.

## 13. Riscos

| Risco | Chance | Resposta |
|---|---|---|
| PGI recusa o formato | média | Etapa 1 e amostra ao município cedo |
| Ninguém junta o arquivo à remessa | **alta** | Modo A e perguntar ao piloto quem monta a remessa hoje |
| Vazamento entre entidades | baixa, impacto máximo | Seção 7 |
| Layout 2027 | certa | Layout por exercício; o anterior continua testado |
| Escopo cresce | alta | Ideia nova vai para o fim da lista; v1 só muda com decisão escrita |
| Piloto só no fim: erro de uso aparece tarde e já repetido | **alta** | Testar o arquivo no PGI cedo (etapa 1) e mostrar cada etapa pronta a um município parceiro |
| Dado inicial ruim (hodômetro errado na importação) | alta | Prévia, erros por linha, hodômetro inicial com justificativa |
| Sem município parceiro | média | Etapas 0 a 6 e 8 a 10 andam com dado fictício; a 7 não |
| Sozinha para aprovar tudo | alta | PRs pequenos, uma aprovação por tarefa |

## 14. O que falta você decidir

1. Aprovar este plano e a forma de executar.
2. Município parceiro para o PGI e quem, lá, monta a remessa.
3. Nome do repositório (proposta: `frotta`) e domínio.
4. Expo para o app (proposta: sim, na 8c).
5. O prefeito precisa aprovar o fechamento? (proposta: não na v1; só registra quem fechou.)
6. ~~Escuro como padrão no web~~ **Decidido:** sim, aprovado com as telas.
7. DPO, advogado e pentest.
8. ~~Docker nesta máquina~~ **Decidido (11/12/2026):** sem Docker. A responsável vê o sistema só no fim, funcionando. Até lá, banco e telas com dados são testados no CI (Supabase local do GitHub). Supabase e Vercel de verdade só na Etapa 7.
9. Manter ou tirar o portal do posto no computador (P01 a P03), agora que o posto usa o app (decidir antes da 8b).
10. Modelo de ofício da entidade, para ajustar o papel timbrado (antes da 2e).
11. E-mail e WhatsApp de contato do site (antes da 7c).

## 15. Fora

Telemetria, videotelemetria, rastreador, CO2, simulador 3D, outros Tribunais de Contas (só TCE-CE). Sem etapa: assistente com IA, consórcio (falta ler o manual próprio).
