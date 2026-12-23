# FROTTA — Mapa de telas

Data: 02/12/2026. Base: `docs/requisitos.md` (RF01 a RF23, perfis e fases). Este mapa lista as telas, quem usa cada uma e em qual fase entra. Não define o visual: isso vem depois, tela por tela. As fases daqui são as **fases de produto** de `requisitos.md`; a correspondência com as etapas de construção está em `plano-de-desenvolvimento.md`, seção 4.

Itens marcados **[proposta]** são decisão minha, para você revisar.

## 1. Quatro superfícies

| Superfície | Quem usa | Aparelho | Observação |
|---|---|---|---|
| **Sistema web** | Administrador, gestor geral, responsável do transporte, fiscal, solicitante, controle interno | Computador (celular só para consulta) | Onde está quase tudo. Menu lateral petróleo, conforme a marca. |
| **App do motorista** | Motorista e guarda da garagem | Celular, nativo (Android e iPhone), funciona sem internet | Telas curtas, botões grandes, uso em pé e ao sol. Etapa própria de plataforma antes de desenhar. |
| **Portal do fornecedor** | Posto e oficina | Computador ou celular, pelo navegador | Acesso só ao que é dele: sem ver o resto do sistema. |
| **Portal da Transparência** | Qualquer cidadão | Navegador, sem login | Sem dados pessoais. Fase 3. |

Guarda da garagem (decisão de 02/12/2026): usa **os dois**, uma tela web leve (T35) e a tela no app (M10), conforme o aparelho que a portaria tiver.

## 2. Navegação do sistema web

Menu lateral, nesta ordem (cada perfil só vê o que pode usar). Decisão de 08/12/2026:

1. **Início** (tela de abertura: painel, pendências, alertas, caixa de entrada e o que há para assinar)
2. **Frota**, com três seções: Veículos (com as despesas de pedágio, estacionamento e lavagem) · Motoristas · Viagens
3. **Combustível** (abastecimento e tanque próprio)
4. **Manutenção** (ordens de serviço, cotação, preventiva, pneus, peças)
5. **Multas e sinistros**
6. **Escolar e pacientes**
7. **Prestação de contas e relatórios** (SIM, relatórios, auditoria, LAI, transparência)
8. **Fornecedores e contratos**
9. **Administração** (só administrador e controle interno, parte dela)

Combustível, Manutenção, Multas e sinistros e Escolar e pacientes podem ser desligados por entidade (o Portal da Transparência vai para todas; o prefeito liga ou desliga no T08); os outros cinco itens formam a Base, sempre ligada; as telas se adaptam ao que está ligado (ver `docs/requisitos.md`).

Não há menu de documentos: cada arquivo fica no seu cadastro (CRLV no veículo, CNH no motorista, contrato no fornecedor, nota no abastecimento ou na OS, portaria no usuário) e o que foi enviado fica na caixa de entrada.

Fixo no topo: busca global (placa, nome, número de OS), escolha da entidade e da secretaria, sino de alertas, "Ajuda e treinamento", perfil.

As tabelas da seção 3 continuam separadas por assunto; os IDs das telas não mudam.

## 3. Telas por área

Legenda de fase: **1** = MVP, **2** = operação, **3** = gestão. "Web" = sistema web.

### 3.1 Entrada e comum

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T01 | Login (código de acesso e senha) | Todos | 1 | Marca grande, sem distração |
| T02 | Segundo fator (código no celular) | Gestor geral, administrador, controle interno | 1 | RF12 |
| T03 | Recuperar senha | Todos | 1 | |
| T04 | Início: painel do perfil | Todos | 1 versão simples, 3 completa | Gestor: pendências e atalho do SIM. Fiscal: notas a conferir. Controle interno: alertas novos |
| T05 | Central de alertas | Gestor, responsável, controle interno | 1 (bloqueios e alertas básicos), 3 (completa) | Lista com filtro por tipo, gravidade, secretaria; marcar como tratado com justificativa |
| T06 | Meu perfil e segurança | Todos | 1 | Senha, segundo fator, notificações (sistema, e-mail, WhatsApp) |
| T07 | Treinamento: perguntas por perfil (certificado ainda não existe) | Todos | 2 | RF22 |
| T08 | **Painel do prefeito** | Prefeito (Presidente, na Câmara) | 3 | Só leitura. Custo da frota e por secretaria, ociosos, alertas graves, situação do envio ao SIM. Pensada para celular e computador |

### 3.2 Frota (RF01 a RF04)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T10 | Lista de veículos | Gestor, responsável, controle interno | 1 | Filtros: secretaria, situação, vínculo, combustível. Colunas ajustáveis |
| T11 | **Ficha do veículo** | Gestor, responsável, fiscal, controle interno | 1 | Abas: Dados (CRLV) · Patrimônio · Destinação · Abastecimentos · Manutenções · Documentos e fotos · Histórico e auditoria |
| T12 | Novo veículo / editar (assistente em passos) | Gestor | 1 | Passos: CRLV → proprietário → vínculo → patrimônio → medidor (km/horas) → fotos. Avisa campos que só mudam por requerimento ao TCE |
| T13 | Locados: contratos e franquia | Gestor | 1 | RF02. Km rodado do mês × franquia |
| T14 | Cedidos por terceiros: termos | Gestor | 1 | RF03. Alerta de vigência |
| T15 | Destinação de veículo | Gestor | 1 | RF04. Órgão, unidade, finalidade, hodômetro |
| T16 | Baixa de veículo | Gestor geral | 1 | Motivo, data, hodômetro. Motivos 2 e 3 exigem nova destinação na mesma tela |
| T17 | Virada de exercício (janeiro) | Gestor geral | 1 | Prévia da destinação de toda a frota com hodômetro de 31/12, conferência e confirmação |
| T18 | Transferência entre secretarias | Gestor | 2 | Gera termo de transferência |
| T19 | Veículos ociosos e antieconômicos | Gestor, prefeito | 3 | Candidatos a remanejar, devolver ou leiloar |
| T120 | Baixa do patrimônio e leilão | Gestor geral | 3 | Laudo, avaliação, leilão e anexos |

### 3.3 Condutores (RF05)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T20 | Lista de condutores | Gestor, responsável | 2 | Filtro por CNH vencendo |
| T21 | Ficha do condutor | Gestor, responsável | 2 | CNH, cursos, termo de responsabilidade, multas, sinistros. CPF e CNH mascarados para quem não precisa ver |
| T22 | Cadastro e edição do condutor | Gestor | 2 | |
| T23 | Score de motoristas | Gestor, responsável | 3 | RF11. Critérios visíveis, também ao motorista |

**[proposta]** No MVP o motorista pode ser só um nome e um CPF dentro do lançamento do abastecimento (o SIM pede o servidor responsável). O cadastro completo vem na fase 2.

### 3.4 Uso dos veículos (RF06)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T30 | Solicitar veículo | Solicitante | 2 | Finalidade, passageiros, percurso, data e hora |
| T31 | Fila de solicitações | Responsável do transporte | 2 | Aprovar escolhendo veículo e motorista |
| T32 | Autorização especial | Responsável, gestor | 2 | Fora do município, fora do expediente, fim de semana |
| T33 | Escala diária | Responsável | 2 | Quadro por dia: veículo × motorista. Bloqueia CNH vencida |
| T34 | Mapa diário do veículo | Responsável, gestor | 2 | Gerado das saídas e retornos, com visto do usuário |
| T35 | Garagem: entrada e saída | Guarda | 2 | Chaves e pernoite. Tela grande, poucos toques |
| T36 | Reserva e agenda de veículos | Solicitante, responsável | 2 | Calendário por veículo, evita choque de horário |

### 3.5 Abastecimento (RF07) — o centro do sistema

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T40 | Lista de abastecimentos | Gestor, responsável, fiscal, controle interno | 1 | Selo "conferido" ou aviso de trava por linha |
| T41 | **Lançar abastecimento** | Gestor, responsável | 1 | Veículo → data → hodômetro (ou horímetro) → combustível, litros, preço → servidor. As travas aparecem na hora, em linguagem simples |
| T42 | Importar relatório do cartão | Gestor | 1 | Assistente: enviar arquivo → mapear colunas → conferir erros → confirmar. Mostra o que foi aceito e o que travou |
| T43 | Nova requisição de abastecimento | Responsável | 2 | Gera o QR Code. Modo por autorização |
| T44 | Requisições (lista e status) | Responsável, fiscal | 2 | Emitida, confirmada pelo posto, cancelada |
| T45 | Conferência de nota fiscal | Fiscal do contrato | 2 | Comprovantes do período × nota do posto; divergências em destaque |
| T46 | Cotas de consumo | Gestor, responsável | 2 | Por veículo ou secretaria |
| T47 | Preço pago × ANP | Gestor, fiscal, controle interno | 3 | Preço por posto e semana ao lado da referência |
| T48 | Detalhe do abastecimento e provas | Gestor, fiscal, controle interno | 2 | Selo de evidência, foto do hodômetro, foto da bomba, mapa do GPS ao lado do posto, QR, nota fiscal |

### 3.6 Manutenção (RF08)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T50 | Lista de ordens de serviço | Gestor, responsável, fiscal | 1 | |
| T51 | **Ordem de serviço** (detalhe e lançamento) | Gestor, responsável, fiscal | 1 | No MVP: dados do SIM (número, data, hodômetro, oficina, empenho, valores). Na fase 2: fluxo completo com etapas na lateral |
| T52 | Solicitação de manutenção | Responsável, motorista | 2 | |
| T53 | Cotação de serviços (pedido e comparativo) | Responsável | 2 | Envia a várias oficinas, compara lado a lado, registra a escolha e o motivo |
| T54 | Planos preventivos | Gestor | 2 | Por km, tempo ou horas |
| T57 | Estoque de peças | Gestor | 3 | RF19. Entrada por nota, saída na OS, saldo mínimo |
| T55 | Pneus | Gestor | 2 | Posição, rodízio, km |
| T56 | Veículo substituto | Responsável | 2 | Registro formal |

### 3.7 Multas, licenças e sinistros (RF09, RF10)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T60 | Multas | Gestor | 3 | Condutor apontado pelo registro de uso, prazos de indicação e recurso |
| T61 | Licenciamento e seguro | Gestor | 3 | Vencimentos |
| T62 | Sinistros: lista e ficha | Gestor | 3 | BO, croqui, fotos, três orçamentos, seguro |
| T63 | Outras despesas do veículo | Gestor | 3 | RF18. Pedágio, estacionamento, lavagem. No menu Frota, aba "Despesas" da ficha do veículo |

### 3.8 Combustível próprio (RF13)

| ID | Tela | Quem | Fase |
|---|---|---|---|
| T65 | Tanques e saldo | Gestor, fiscal | 2 |
| T66 | Entrada por compra | Gestor | 2 |
| T67 | Saída e transferência | Gestor | 2 |
| T68 | Ajuste de estoque (com justificativa) | Gestor geral | 2 |

### 3.9 Transporte escolar e TFD (RF15, RF16)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T70 | Rotas escolares | Secretaria de Educação, gestor | 3 | Paradas, turno, escola, km |
| T71 | Alunos por rota | Secretaria de Educação | 3 | Só o dado necessário (LGPD) |
| T72 | Custo por rota e por aluno | Secretaria de Educação, gestor | 3 | Por fonte: próprio, FUNDEB, PNATE |
| T73 | Agenda de viagens TFD | Secretaria de Saúde | 3 | Paciente, acompanhante, destino, passageiros |

### 3.10 Prestação de contas (SIM) — a tela que justifica a venda

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T80 | **Fechamento do mês** | Gestor geral | 1 | Uma linha por tabela (989 a 995) com contagem de registros, erros e situação. Botão destacado em âmbar: "Gerar arquivos do SIM". Prazo dia 30 sempre visível |
| T81 | Erros de validação | Gestor geral | 1 | Lista legível: o que está errado, em qual veículo, como corrigir; clicar abre o registro |
| T82 | Arquivos gerados e histórico | Gestor geral, controle interno | 1 | Baixar o `.zip`, conferir o relatório, ver envios anteriores (quem, quando) |
| T83 | Correção de dado já enviado | Gestor geral | 1 | Novo registro ligado ao original; original nunca é apagado (RF12) |
| T84 | Layout e atualização anual do SIM | Administrador | 1 | Versão do manual em uso |

### 3.11 Relatórios

| ID | Tela | Quem | Fase |
|---|---|---|---|
| T90 | Central de relatórios (índice com filtros comuns: período, secretaria, veículo, condutor, fornecedor) | Todos conforme perfil | 3 |
| T92 | Pacote de defesa de auditoria | Gestor, controle interno | 3 | RF20. Escolher veículo ou período e gerar o PDF |
| T93 | Pedido de acesso à informação (LAI) | Gestor, controle interno | 3 | RF20. Filtros, prazo de 20 dias visível, exportação sem dados pessoais |
| T91 | Cada relatório (ver `docs/requisitos.md`), com PDF, Excel, CSV e impressão | Conforme a tabela de relatórios | 1 para "Arquivos SIM do mês" e "Relatório de abastecimento"; 3 para os demais |

### 3.12 Administração e segurança

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T95 | Dados da entidade e responsável pelo envio | Administrador | 1 | Prefeitura, Câmara ou consórcio |
| T96 | Órgãos e unidades orçamentárias | Administrador | 1 | Importa da API pública do TCE-CE |
| T97 | Usuários e perfis | Administrador | 1 | Vínculo a secretarias, segundo fator |
| T98 | Regras e alertas configuráveis | Administrador, gestor geral | 1 | Valores padrão de `docs/requisitos.md`, ajustáveis |
| T99 | Fornecedores e contratos | Gestor | 1 | Postos, oficinas, locadores, preços contratados |
| T100 | Trilha de auditoria | Controle interno, administrador | 1 | Quem, o quê, quando, IP, antes e depois. Só leitura |
| T101 | LGPD: consultas a dados pessoais e pedidos do titular | Administrador, controle interno | 2 | |
| T102 | Exportar tudo (portabilidade) | Administrador | 3 | CSV, JSON e PDF com termo de entrega |
| T103 | Chaves de API | Administrador | 3 | RF21. Só leitura no início |

### 3.13 Caixa de entrada, documentos e assinatura (RF23)

| ID | Tela | Quem | Fase | Notas |
|---|---|---|---|---|
| T110 | Caixa de entrada (dentro do Início) | Usuários do sistema web | 2 | Recebidos e enviados, com contador |
| T111 | Enviar pedido ou documento | Usuários do sistema web | 2 | Para pessoa ou secretaria; despachar, devolver, concluir |
| T112 | Assinaturas | Usuários do sistema web | 2 | Para assinar, pedidas por mim; assinar com senha, recusar, em lote |
## 4. App do motorista

| ID | Tela | Fase | Notas |
|---|---|---|---|
| M01 | Entrar (código de acesso e senha) | 2 | |
| M02 | Hoje: minha escala e viagens | 2 | |
| M03 | Iniciar saída: hodômetro com foto do painel, vistoria com checklist e fotos | 2 | Hodômetro e foto com um toque |
| M04 | Em viagem | 2 | Registrar ocorrência, abastecimento |
| M05 | Retornar: hodômetro, observações, ocorrências | 2 | |
| M06 | Abastecer: gerar o QR de uso único, foto da bomba e do painel, litros, valor, posto. GPS lido só nesse momento | 2 | A tela mais importante do app. Mostra as três provas já feitas |
| M07 | Registrar ocorrência (com foto) | 2 | |
| M08 | Envios pendentes (fila sem internet) | 2 | Mostra o que ainda não foi enviado, com data e hora reais |
| M09 | Meu cadastro: CNH, cursos, termo de responsabilidade | 2 | Assinatura do termo na tela |
| M10 | Garagem (perfil guarda): entrada e saída, chaves, pernoite | 2 | Mesma função da T35, no celular |

| M11 | Posto: ler QR, conferir limite e confirmar, com foto da bomba | 2 | Precisa de internet |
| M12 | Posto: abastecidos do dia e do mês, com comprovante | 2 | |
| M13 | Posto (gerente): enviar nota fiscal e ver a conferência | 2 | |
| M14 | Posto: contrato e preços, frentistas, minha conta | 2 | |

O mesmo app serve motorista, guarda e posto (decisão de 11/12/2026): o código de acesso decide o que aparece.

## 5. Portal do posto e da oficina

| ID | Tela | Quem | Fase |
|---|---|---|---|
| P01 | Entrar | Posto, oficina | 2 |
| P02 | Ler QR (uso único) e confirmar abastecimento | Posto | 2 |
| P03 | Histórico de abastecimentos do posto | Posto | 2 |
| P04 | Solicitações recebidas e envio de orçamento | Oficina | 2 |
| P05 | Ordens autorizadas e conclusão | Oficina | 2 |

## 6. Portais públicos (sem login)

| ID | Tela | Fase |
|---|---|---|
| W01 | Relação da frota (situação e secretaria de cada veículo) e fornecedores credenciados | 3 |
| W02 | Gastos por mês, por veículo e por secretaria, com km rodado e consumo médio | 3 |
| W03 | Gerador gratuito de DFD, ETP e TR (no site do FROTTA, fora do sistema) | 1, antes da primeira venda |
| W04 | Conferir assinatura pelo código ou QR do documento (RF23) | 2 |

**S01, site do FROTTA (11/12/2026):** apresentação, travas, SIM, app, módulos, perguntas e pedido de demonstração. Público, sem login, leva ao gerador (W03) e ao login.

## 6.1 Área da equipe FROTTA (decisão de 11/12/2026)

| ID | Tela | Fase |
|---|---|---|
| E01 | Entrar (com segundo fator) | 1 |
| E02 | Clientes: lista e cadastro, com convite ao primeiro administrador | 1 |
| E03 | Ficha do cliente: módulos, contrato, implantação e histórico | 1 |
| E04 | Suporte: chamados e pedido de acesso autorizado pelo cliente | 2 |
| E05 | Situação dos envios ao SIM por cliente | 2 |
| E06 | Painel da equipe: pendências, receita, chamados | 2 |
| E07 | Faturamento: notas e recebimentos | 2 |
| E08 | Nossa equipe: pessoas, papéis e permissões | 1 |
| E09 | Registros de tudo o que a equipe fez | 1 |
| E10 | Comunicados aos clientes | 2 |
| T113 | Suporte ao vivo, no sistema do cliente (par da E04) | 2 |

## 6.2 Portal da Transparência, páginas acrescentadas (11/12/2026)

| ID | Tela | Fase |
|---|---|---|
| W05 | Contratos de combustível, manutenção e locação, com empenhado e pago | 3 |
| W06 | Pedido de acesso à informação, atendimento, perguntas frequentes, glossário e dados abertos | 3 |

## 7. Os cinco caminhos que o sistema precisa fazer bem

1. **Fechar o mês e enviar ao TCE:** Início → Fechamento do mês (T80) → Erros (T81) → corrigir no registro → Gerar arquivos → Histórico (T82). Um clique do painel até o fechamento.
2. **Lançar um abastecimento com trava:** Lançar (T41) → trava aparece na hora → corrigir ou justificar → conferido.
3. **Abastecimento por autorização (fase 2):** Requisição com QR (T43) → posto lê (P02) → motorista confirma no app (M06) → fiscal confere a nota (T45).
4. **Manutenção corretiva (fase 2):** Solicitação (T52) → oficina envia orçamento (P04) → três orçamentos (T53) → autorização → OS (T51) → nota e conferência.
5. **Cadastrar o primeiro veículo:** Novo veículo (T12) → destinação (T15) → pronto para abastecer.

## 8. Contagem

| Superfície | Telas | Fase 1 | Fase 2 | Fase 3 |
|---|---|---|---|---|
| Sistema web | 80 | 31 | 30 | 19 |
| App (motorista e guarda) | 10 | 0 | 10 | 0 |
| Portal do posto e da oficina | 5 | 0 | 5 | 0 |
| Portais públicos | 4 | 1 | 1 | 2 |

Contagem aproximada: relatórios são muitos, mas cada um segue um único modelo de tela.

## 9. Por onde começar o desenho

Ordem sugerida, das que mais definem o sistema para as que derivam delas:

1. **T41 Lançar abastecimento** e **T48 Detalhe e provas** (definem formulário, travas, selo de evidência, mensagens de erro).
2. **T11 Ficha do veículo** (define abas, cabeçalho de registro, histórico).
3. **T80 Fechamento do mês** (define painel de situação, ação principal em âmbar).
4. **T10 Lista de veículos** (define tabela, filtros, colunas).
5. **T04 Início** (define painel e cartões); o painel do prefeito (T08) deriva dele.
6. **M06 Abastecer no app**, quando chegar a etapa do app nativo.

As outras telas herdam o padrão dessas.

## 10. Decididos em 02/12/2026

- **Prefeito:** ganha perfil próprio, só de leitura, com painel (T08). Aprovado pelo usuário. Em aberto: o prefeito precisa aprovar ou assinar o envio do mês ao SIM? Os requisitos dizem que os veículos do Executivo são "enviados pelo Prefeito". Perguntar ao primeiro município.
- **Guarda da garagem:** web (T35) e app (M10).
- **Câmara e consórcio:** mesmas telas, cadastro separado por entidade. Consórcio ainda depende de ler o manual do SIM para consórcios.
