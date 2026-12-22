# FROTTA — Sistema de Gestão de Frota — Requisitos

Nome definido em 02/12/2026. Identidade visual, cores, fontes e logo em `marca/logo/MARCA-FROTTA.md`.

Versão editável. Base: PDF "Sistema de Gestão de Frota – Requisitos" (01/12/2026, Karoeny), mais as lacunas apontadas na análise de concorrentes (`docs/analise-concorrentes.md`, seção 6).

**Este arquivo é a referência a partir de agora.** O PDF fica como histórico.

## Mudanças em relação ao PDF

Tudo o que é novo está marcado com **[novo]**. A fase sugerida de cada item novo é uma proposta, para revisar.

- Novos módulos: RF12 Segurança e auditoria, RF13 Tanque próprio de combustível, RF14 Apoio à contratação e portabilidade, RF15 Transporte escolar, RF16 Transporte de pacientes (TFD), RF17 Portal da Transparência.
- Novos módulos da análise de concorrentes (decisão de 02/12/2026, ver `docs/escopo-frotta.md`): RF18 Outras despesas do veículo, RF19 Estoque de peças, RF20 Defesa em auditoria e pedidos da LAI, RF21 API pública, RF22 Treinamento.
- Horímetro para máquinas pesadas em RF01, RF07 e RF08.
- App do motorista funcionando sem internet (RF06). **Situação em 22/12/2026: só em parte** (ocorrências e posições ficam em fila); ainda não há foto.
- QR Code de uso único no abastecimento, com GPS e três provas (RF07).
- Reserva e agenda de veículos (RF06); score de motorista (RF11).
- Novas regras: preço acima da média da ANP, consumo por hora fora da faixa, abastecimento longe do posto ou fora do município.
- Alertas também por WhatsApp.
- **Fora do escopo (decisão de 02/12/2026):** telemetria e videotelemetria, emissões de CO2, simulador 3D. Assistente com IA fica para depois, sem fase marcada.
- **Só TCE-CE (decisão de 08/12/2026):** outros Tribunais de Contas saíram do escopo.
- Layouts campo a campo do SIM movidos para `docs/tce-ce-sim-frota.md`, para não manter duas cópias.

---

## Visão geral

O Sistema de Gestão de Frota é um produto próprio, separado do Prummo e do LicCONT. Ele registra o dia a dia da frota municipal e gera, prontos, os arquivos de veículos que o TCE-CE exige no SIM (tabelas 989 a 995). Ele vende uma obrigação legal resolvida, não só um controle interno.

- **Para quem:** prefeituras, câmaras municipais e consórcios do Ceará.
- **Posicionamento:** controle interno da frota, sem cartão e sem intermediação financeira. A prefeitura mantém seus contratos de combustível e manutenção (por autorização ou por cartão), e o sistema controla, valida e presta contas.
- **Problema que resolve:** a prefeitura precisa enviar ao TCE-CE, todo mês, cada abastecimento de cada veículo, com hodômetro real e o servidor responsável. Em papel ou planilha, isso gera erro, retrabalho e risco de responsabilização.
- **Diferencial:** aplica nos lançamentos as mesmas travas que as empresas de cartão vendem (intervalo mínimo, hodômetro crescente, litros até a capacidade do tanque), mesmo quando a prefeitura compra direto do posto.
- **Diferenciais frente aos concorrentes** **[novo]**: segregação de funções e alertas de antieconomicidade (nenhum concorrente anuncia), comparação com o preço da ANP, transporte escolar e Portal da Transparência.

## Base normativa e referências

O Manual do SIM do TCE-CE é a obrigação. As demais fontes trazem boas práticas e o fluxo do dia a dia.

| Fonte | Papel no sistema | O que aproveitamos |
|---|---|---|
| Manual do SIM 2026 – TCE-CE (Portaria 1227/2025, atualizada em mar/2026) | Obrigatório no Ceará | Layouts das tabelas 989 a 995 (arquivos .VCL), domínios e regras de validação |
| Cartilha de Gestão de Frota – TCE-PI | Boas práticas | Cadastros mínimos, controle de uso, travas de abastecimento, fluxos de manutenção, segregação de funções |
| Manual de Gestão de Frota – Prefeitura de Fortaleza (Decreto 13.382/2014 e IN 03/2014) | Fluxo do dia a dia | Mapa diário, escala, requisição de combustível, OS de manutenção, sinistros, limites de antieconomicidade |
| Código de Trânsito Brasileiro (Lei 9.503/1997) | Legal | Licenciamento anual, identificação do condutor em multas, habilitação |
| Lei 14.133/2021, art. 117 | Legal | Fiscal do contrato designado para conferir notas e comprovantes |
| Levantamento de Preços de Combustíveis – ANP **[novo]** | Referência de preço | Preço médio semanal por município, para comparar com o preço pago |
| LGPD (Lei 13.709/2018) **[novo]** | Legal | Tratamento de dados pessoais de condutores e servidores |

O sistema deve permitir atualizar os layouts do SIM a cada nova versão anual do manual, sem reprogramar o resto.

## Perfis de usuário e permissões

Cada perfil vê apenas as secretarias (unidades orçamentárias) a que está vinculado, exceto o gestor geral e o controle interno.

| Perfil | Quem é | O que faz |
|---|---|---|
| Administrador | TI ou equipe do sistema | Configura o município, órgãos, unidades, usuários e parâmetros |
| Gestor geral da frota | Responsável nomeado por portaria | Vê toda a frota, aprova destinações e baixas, gera os arquivos do SIM |
| Responsável pelo transporte da secretaria | Nomeado por portaria em cada secretaria | Autoriza uso, abastecimento e manutenção; monta a escala; confere o mapa diário |
| Fiscal do contrato | Servidor designado (Lei 14.133, art. 117) | Confere notas fiscais contra comprovantes e OS antes do pagamento |
| Solicitante | Qualquer servidor autorizado | Pede veículo, abastecimento ou manutenção |
| Motorista | Condutor cadastrado | Usa o app: registra saída, retorno, hodômetro, vistoria, ocorrências e abastecimento |
| Guarda da garagem | Responsável pelo pátio | Registra entrada e saída dos veículos e entrega as chaves |
| Controle interno | Controladoria do município | Consulta tudo, sem editar; recebe os alertas de irregularidade |
| **Prefeito** **[novo; decisão de 02/12/2026]** | Chefe do Executivo (na Câmara, o Presidente) | Só leitura. Painel próprio com custo da frota, gasto por secretaria, veículos ociosos, alertas graves e situação do envio ao SIM. Usa computador ou celular |
| Posto ou oficina (opcional) | Fornecedor contratado | Confirma o abastecimento ou o orçamento pelo portal, sem acesso ao resto |

**Segregação de funções** (regras que o sistema bloqueia):
- Quem guarda e entrega os veículos não pode ser condutor.
- Quem autoriza um abastecimento ou uma OS não pode ser o fiscal que confere a nota fiscal daquele lançamento.
- O motorista não autoriza o próprio abastecimento nem a própria saída.

**Prefeitura, Câmara e consórcio — cadastros separados** **[novo; decisão de 02/12/2026]**: os veículos do Executivo são enviados pelo Prefeito e os do Legislativo pelo Presidente da Câmara. Cada entidade (Prefeitura, Câmara, consórcio) é um cliente separado no sistema, com seus próprios usuários, frota, responsável pelo envio e `.zip` (tipo `P`, `C` ou `I` no nome do arquivo). Só o gestor geral da Prefeitura vê os dados da Prefeitura. A Câmara e o consórcio não enxergam os dados dela, nem o contrário. Consórcio usa manual do SIM próprio: o layout dele ainda precisa ser lido antes de vender para consórcio. Na primeira versão o foco é Prefeitura e Câmara.

## Requisitos funcionais

São 23 módulos (11 do PDF + 12 novos). Entre parênteses, a tabela do SIM que cada um alimenta.

### RF01 — Cadastro de veículos (SIM 989)
- Renavam, placa (padrão antigo e Mercosul), chassi, ano de fabricação e do modelo, marca, modelo/versão e cor, conforme o CRLV.
- Proprietário (CPF ou CNPJ e nome), cidade e UF de emplacamento.
- Tipo de combustível e tipo de veículo nos códigos do SIM; capacidade do tanque em litros.
- Vínculo: próprio, locado ou cedido por terceiros.
- Patrimônio (veículos próprios): número de tombo, nota fiscal, forma, data e valor de aquisição, valor atual e depreciação.
- Situação (em uso, cedido a terceiros, ocioso, sucata, alienado, devolvido ao locador ou ao cedente), atualizada automaticamente pelas destinações e baixas.
- Hodômetro no cadastro, estado de conservação, fotos e anexo do CRLV.
- Identificação visual: registro se o veículo está adesivado com brasão, nome do órgão e telefone da ouvidoria.
- Um veículo é cadastrado uma única vez por município; se voltar, ganha nova destinação.
- **[novo]** Medidor de uso: hodômetro (km), horímetro (horas) ou os dois. Máquinas como trator, retroescavadeira, patrol e pá carregadeira medem horas. O hodômetro continua obrigatório para o SIM quando o veículo tiver.

### RF02 — Veículos locados (SIM 990)
- Contrato vinculado (número, data, gestor que assinou), locador (CPF ou CNPJ e nome).
- Forma de remuneração (por km, mês, quinzena, semana, dia ou hora) e custo unitário.
- Se a locação inclui manutenção, motorista e combustível.
- Franquia de km e controle do km rodado por mês, para conferir a fatura do locador.
- Inclui veículos do transporte escolar terceirizado.

### RF03 — Veículos cedidos por terceiros (SIM 991)
- Termo de cessão (número, data, objeto), órgão ou município cedente, vigência e responsável cessionário.
- Alerta antes do fim da vigência.

### RF04 — Destinação e baixa (SIM 992 e 993)
- Lotação do veículo em órgão e unidade orçamentária, com data, hodômetro e finalidade (transporte escolar, de pacientes, de servidores, guarda municipal, trânsito, trabalho pesado, coleta de resíduos, garagem, pátio ou outras).
- Baixa com motivo (fim da locação, mudança de unidade, mudança de finalidade, fim da cessão, alienação, cessão a terceiros), data e hodômetro.
- Virada de exercício: em janeiro, o sistema gera a destinação de toda a frota com o hodômetro de 31/12.
- Transferência entre secretarias com termo de transferência.
- **Baixa do patrimônio e leilão** (decisão de 08/12/2026, fase 3): laudo de inservibilidade ou antieconomicidade, avaliação do valor, leilão (edital, data, arrematante, valor) e baixa do patrimônio, com anexos. A alienação segue para o SIM pela 993.

### RF05 — Condutores
- Matrícula, nome, CPF, RG, vínculo (efetivo, comissionado, terceirizado), secretaria.
- CNH: número, categoria, data da primeira habilitação e validade, com anexo.
- Cursos exigidos para o tipo de veículo (transporte escolar, ambulância, coletivo).
- Termo de responsabilidade assinado no app.
- Histórico de multas, sinistros e ocorrências por condutor.
- Condutor com CNH vencida, suspensa ou de categoria incompatível não pode ser escalado.

### RF06 — Uso de veículos
- Solicitação: solicitante, setor, finalidade, passageiros, percurso, data e hora, com antecedência mínima configurável.
- Autorização pelo responsável do transporte, com escolha do veículo e do motorista.
- Autorização especial para viagens fora do município, fora do expediente ou em fim de semana.
- Escala de serviço diária.
- Saída e retorno pelo app do motorista: hodômetro (com foto do painel), horário, vistoria com checklist e fotos, ocorrências.
- Mapa diário do veículo gerado automaticamente, com o visto do usuário na última viagem.
- Guarda: registro de entrada e saída no pátio; pernoite fora da garagem só com autorização.
- **[novo]** O app do motorista funciona sem internet: guarda os registros e as fotos no celular e envia quando o sinal voltar, mantendo a data e a hora reais do registro.
- **Um app só para motorista, guarda e posto (11/12/2026):** o código de acesso decide o que aparece. Gestores e demais perfis usam o sistema web. No posto, o frentista lê o QR, confere o limite, informa litros e hodômetro e fotografa a bomba; o preço vem do contrato. O gerente envia a nota fiscal, vê preços e saldo e cadastra ou bloqueia frentistas. Sem internet o posto não confirma (o QR vale uma vez só); o motorista registra pelo app e o abastecimento fica sem a confirmação do posto.
- **[novo]** Máquinas registram horímetro na saída e no retorno.
- **[novo]** Reserva e agenda de veículos: calendário por veículo, para reservar com antecedência e evitar dois pedidos para o mesmo veículo no mesmo horário (fase 2).

### RF07 — Abastecimento (SIM 994)
- Dois modos, que podem coexistir no mesmo município:
  - **Por autorização:** o responsável emite a requisição (veículo, combustível, quantidade autorizada, posto); o posto ou o motorista registra o comprovante (data, hodômetro, litros, preço, valor, frentista).
  - **Por cartão:** importação do relatório da empresa gerenciadora (CSV ou planilha) para conferir e gerar o SIM.
- Cada abastecimento é um registro: veículo, data, hodômetro real, combustível, unidade (litro, m³ ou kWh), quantidade, preço unitário, valor total, forma de pagamento, fornecedor e servidor responsável.
- Foto da bomba e do painel no app como evidência.
- Cotas de consumo por veículo ou por secretaria.
- Conferência da nota fiscal do posto contra os comprovantes do período pelo fiscal, antes da liquidação.
- **[novo]** A requisição por autorização gera um QR Code. O posto lê o QR pelo portal e confirma o abastecimento, sem cartão e sem papel. O QR vale para uma única operação e não pode ser reutilizado. O motorista só gera o QR depois de entrar com seu login.
- **[novo]** Três provas por abastecimento no app: foto do hodômetro, foto da bomba e localização (GPS). No posto, o GPS é lido uma vez; durante a viagem, a posição é gravada a cada 20 segundos, no máximo, e apagada em 90 dias (decisão 0008). As fotos ainda não existem. O sistema compara a localização com o endereço do posto cadastrado e alerta se estiver longe.
- **[novo]** Selo de evidência em cada abastecimento: mostra quais provas ele tem (QR, GPS, foto do hodômetro, foto da bomba, nota fiscal). Combina com o selo "conferido" da marca.
- **[novo]** Empenho vinculado ao abastecimento (opcional), para o relatório de gasto por empenho e por posto.
- **[novo]** Máquinas registram o horímetro no abastecimento; o consumo é calculado em litros por hora. Consumo mostrado em km/l e em L/100 km.
- **[novo]** Comparação do preço pago com um preço de referência, nesta ordem: (1) média da ANP no município, quando a ANP pesquisa aquele município na semana; (2) média da ANP no estado; (3) média dos preços pagos por outros municípios no sistema (quando houver base). A ANP pesquisa poucos municípios do Ceará por semana (11 na semana de 22 a 28/11/2026), então a opção (1) só serve para as cidades maiores. A opção (3) usa os preços que os outros municípios do Ceará já informaram ao TCE (dados públicos do SIM).

### RF08 — Manutenção (SIM 995)
- Plano preventivo por km ou tempo, conforme o manual do fabricante, com alertas de revisão.
- **[novo]** Plano preventivo também por horas de uso, para máquinas.
- Controle de pneus: posição, data de instalação, km e rodízio.
- Corretiva: solicitação → envio à oficina contratada → orçamento → autorização → execução → nota fiscal → conferência → pagamento.
- Ordem de serviço com número, data, hodômetro, oficina, serviços e peças com valores, empenho vinculado e servidor responsável.
- Cotação de serviços (decisão de 08/12/2026): o pedido vai a uma ou mais oficinas credenciadas, cada uma envia o orçamento pelo portal, o sistema compara lado a lado e registra a escolhida, quem escolheu e o motivo quando não for a mais barata.
- Termo de vistoria na entrada e na saída da oficina.
- Veículo substituto durante a manutenção, com registro formal.

### RF09 — Multas e licenciamento
- Registro da notificação de autuação; o sistema aponta o condutor pelo registro de uso daquele dia e hora.
- Indicação do condutor, recurso e pagamento, com prazos.
- **[novo]** Notificação automática ao condutor e ao responsável quando uma multa é registrada, com o prazo de indicação e de recurso.
- Licenciamento anual (CRLV) e seguro, com alertas de vencimento.

### RF10 — Sinistros
- Registro de acidente, furto ou roubo: data, local, condutor, testemunhas, boletim de ocorrência, croqui e fotos.
- Três orçamentos de reparo e acionamento do seguro.

### RF11 — Painel de gestão
- Custo total e por km de cada veículo, secretaria e finalidade (combustível + manutenção + locação).
- Consumo médio (km/l) por veículo, comparado ao valor de referência do modelo.
- **[novo]** Custo e consumo por hora para máquinas (L/h).
- **[novo]** Score de motorista (fase 3): pontuação por critérios claros (multas, ocorrências, consumo em relação ao esperado, checklist feito, lançamentos corrigidos). Os critérios ficam visíveis ao motorista. Serve para orientar e treinar, não para punir automaticamente.
- Veículos ociosos, antieconômicos e próximos de revisão.
- Pendências: CNHs, licenciamentos, contratos e termos vencendo.
- **[novo]** Painel do prefeito (perfil só de leitura, fase 3): custo total e por secretaria, evolução mensal, veículos ociosos e antieconômicos, alertas graves em aberto, situação do envio ao SIM do mês (enviado, em atraso, com erros) e prazo. Poucos números, legíveis no celular, sem tabelas longas.

### RF12 — Segurança e auditoria **[novo]**
- Registro de auditoria que não pode ser apagado nem alterado: quem fez, o quê, quando, de onde (IP), valor antes e depois. Vale para todo lançamento, aprovação, exportação e mudança de cadastro.
- Correção de lançamento já enviado ao SIM gera um novo registro ligado ao original; o original nunca é sobrescrito.
- Login com código de acesso (ex.: SVE-4821) e senha, sem usar CPF nem e-mail; o e-mail serve para o convite e para recuperar a senha ou o código esquecido. Segundo fator (código no celular) obrigatório para gestor geral, administrador e controle interno.
- LGPD: acesso por perfil, CPF e CNH mascarados para quem não precisa ver, registro de quem consultou dados pessoais, política de privacidade e atendimento a pedido do titular.
- Cópia de segurança diária, com teste de restauração.
- **Por quê:** os campos 19 e 20 da tabela 994 tornam o servidor responsável pela informação. A prefeitura precisa provar quem lançou cada dado. SimFrota, FrotaGov e FrotaBox já anunciam isso.

### RF13 — Tanque próprio de combustível **[novo]**
- Cadastro de tanques da prefeitura (local, combustível, capacidade).
- Entrada por compra (nota fiscal, litros, preço), saída por abastecimento de veículo ou máquina, transferência entre tanques.
- Saldo em tempo real, ajuste de estoque só com justificativa, alerta de estoque baixo.
- Abastecimento a partir de tanque próprio: exportação na 994 só depois da resposta do TCE-CE.
- **A confirmar:** como o SIM trata o fornecedor (campos 16 a 18) e o preço quando o combustível sai do tanque próprio.

### RF14 — Apoio à contratação e portabilidade **[novo]**
- Gerador de Documento de Formalização de Demanda (DFD), Estudo Técnico Preliminar (ETP) e Termo de Referência (TR) em Word para a prefeitura contratar o sistema pela Lei 14.133. SimFrota e FrotaBox, os concorrentes do Ceará, já oferecem.
- **[novo]** O gerador de DFD, ETP e TR também existe como página pública e gratuita no site do FROTTA, para a prefeitura montar o documento sem ser cliente ainda. Deve existir antes da primeira venda.
- **Gerador (11/12/2026):** serve para contratar um sistema de gestão de frota. Sai DFD, ETP (13 itens do art. 18, § 1º) e TR (art. 6º, XXIII, e art. 40, § 1º), em Word, com os trechos que faltam marcados. O texto não cita o FROTTA nem exige marca, para não direcionar a contratação (art. 9º). Os modelos precisam de revisão jurídica antes de ir ao ar.
- Ao fim do contrato, entrega de todo o histórico (veículos, condutores, destinações, abastecimentos, manutenções, anexos e registro de auditoria) em formato aberto (CSV, JSON e PDF), com termo de entrega.
- **[novo]** Os dados ficam guardados por no mínimo 5 anos, para atender auditorias e fiscalizações.

### RF15 — Transporte escolar **[novo]**
- Rotas com pontos de parada, turno, escola e quilometragem.
- Alunos por rota (sem dados além do necessário, por LGPD).
- Veículo e condutor por rota; condutor exige curso de transporte escolar (RF05).
- Custo por rota e por aluno, separado por fonte (próprio, FUNDEB, PNATE).
- Usa a finalidade 1 da tabela 992 e, para terceirizados, a tabela 990.

### RF16 — Transporte de pacientes (TFD) **[novo]**
- Agendamento de viagem: paciente, acompanhante, destino, unidade de saúde, data e hora.
- Ocupação do veículo e lista de passageiros por viagem.
- Usa a finalidade 2 da tabela 992.

### RF17 — Portal da Transparência **[novo]**
- Página pública, sem login, com a relação da frota, situação e secretaria de cada veículo, gasto mensal com combustível, manutenção e locação por veículo e por secretaria.
- Quilometragem rodada e consumo médio por veículo no período.
- Relação de fornecedores credenciados (postos e oficinas) com CNPJ e endereço. Fornecedor pessoa física não tem CPF nem endereço publicados.
- Sem dados pessoais de condutores.
- Atende à Lei de Acesso à Informação (Lei 12.527/2011).
- Conteúdo mostrado nas telas (11/12/2026): abastecimentos, manutenções e locações um a um; série por ano; contratos com valor empenhado e pago; ficha pública do veículo; pedido de acesso à informação com protocolo; perguntas frequentes e glossário.
- Requisitos do art. 8º, § 3º da LAI: busca, download em formatos abertos (CSV, ODS, JSON) e PDF, acesso automatizado, data de atualização, contato e acessibilidade.
- A LAI não exige um portal separado só para a frota: o Portal da Transparência do município pode apontar para esta página. A cartilha do PNTP 2026 (Atricon, versão de 27/03/2026, cópia do TCE-SP, conferida em 11/12/2026) não tem critério sobre frota; "veículos" só aparece em publicidade, em locações como categoria de contrato e em exemplo de serviço ao cidadão. Os critérios gerais de contratos (inteiro teor, aditivos, fiscais, ordem cronológica de pagamentos) são do portal do município.

### RF18 — Outras despesas do veículo **[novo]** (fase 3)
- Pedágio, estacionamento, lavagem e outras despesas ligadas ao veículo, com data, valor, fornecedor e comprovante.
- Entram no custo total por veículo (RF11). Não alimentam tabelas do SIM.
- No menu, ficam em Frota, na aba "Despesas" da ficha do veículo (decisão de 08/12/2026).

### RF19 — Estoque de peças **[novo]** (fase 3)
- Cadastro de peças e materiais, entrada por nota fiscal, saída vinculada à ordem de serviço, saldo e estoque mínimo.
- Baixa automática ao concluir a OS (RF08).

### RF20 — Defesa em auditoria e pedidos da LAI **[novo]** (fase 3)
- **Pacote de defesa:** com um clique, gera um PDF por veículo ou período com os lançamentos, as provas (fotos, GPS, QR, nota fiscal) e a trilha de auditoria.
- **Pedido de acesso à informação:** filtros e exportação prontos para responder um pedido do e-SIC dentro do prazo legal de 20 dias, sem dados pessoais.

### RF21 — API pública **[novo]** (fase 3)
- Acesso por chave, só leitura no início, para o município integrar com outros sistemas (portal da transparência, contabilidade, BI).
- Mesmas regras de perfil e de LGPD do sistema.

### RF22 — Treinamento **[novo]** (fase 2)
- Trilha curta em vídeo e texto por perfil (operador, fiscal, motorista, controle interno), dentro do sistema.
- Certificado de conclusão para o servidor, útil como comprovação ao Controle Interno.

### RF23 — Caixa de entrada, documentos e assinatura **[novo; decisão de 08/12/2026]** (fase 2)
Funciona como no Prummo Gestão (processo eletrônico), só para o que é da frota.
- **Caixa de entrada** (fica no Início): enviar um pedido ou documento a uma pessoa ou secretaria dentro do sistema; quem recebe despacha, devolve ou conclui. Contador e histórico de quem enviou, recebeu e quando.
- **Documentos:** não há menu próprio. Cada arquivo fica no seu cadastro (CRLV no veículo, CNH no motorista, contrato no fornecedor, nota no abastecimento ou na OS, portaria no usuário); o que foi enviado fica na caixa de entrada. Os avisos de vencimento aparecem no Início.
- **Assinatura com a senha do FROTTA:** assinar, recusar com motivo, pedir assinatura de uma ou mais pessoas e assinar em lote. Fica registrado nome, cargo, data, hora, IP e código do documento; o PDF ganha página de assinaturas com QR para conferência pública. Documento assinado não muda: correção vira versão nova.
- Assinatura gov.br e certificado ICP-Brasil ficam para depois.
- **Tudo é documentado (decisão de 10/12/2026):** toda solicitação, pedido, requisição, cotação e resposta de fornecedor gera um documento em PDF com protocolo, quem pediu (matrícula, cargo, setor), os dados completos, anexos, histórico, assinaturas e código de conferência. Depois de enviado não é apagado, só cancelado com motivo. Na cotação, cada empresa envia o orçamento em PDF pelo portal, e o processo guarda o pedido, os PDFs recebidos e o mapa comparativo.
- **Papel timbrado da entidade (decisão de 11/12/2026):** todo documento, PDF e impressão sai no timbrado da Prefeitura ou Câmara, com brasão, no estilo que ela já usa. Cada entidade configura brasão, cabeçalho e rodapé, ou envia as imagens do timbrado pronto. O brasão também aparece nas telas. O orçamento enviado pela empresa continua sendo documento da empresa.
- Não substitui as regras de segregação de funções: quem não pode autorizar ou conferir continua sem poder, mesmo pela caixa.

## Módulos que se desligam **[novo; decisão de 08/12/2026]**

- **Base, um módulo só, sempre ligado:** Início, Frota, Prestação de contas e relatórios, Fornecedores e contratos, Administração.
- **Acesso por entidade (11/12/2026):** é a equipe FROTTA que cadastra a entidade, define o endereço de acesso e convida o primeiro administrador. Cada código de acesso (e cada e-mail) pertence a uma única entidade e só vê os dados dela; a separação é garantida no banco (RLS), não pela tela. A equipe não vê dados da frota sem autorização temporária do cliente, dada no suporte ao vivo e registrada.
- **Podem ser desligados por entidade (4):** Combustível, Manutenção, Multas e sinistros, Escolar e pacientes.
- Quem liga e desliga os módulos é só a equipe FROTTA (o que a entidade contratou).
- **Portal da Transparência não é módulo (11/12/2026):** vai para toda entidade, e o prefeito (na Câmara, o presidente) liga ou desliga no painel dele, com motivo, histórico e documento. Começa desligado. Desligado, a página pública sai do ar e a conferência de assinatura continua.
- **O sistema se adapta ao que está ligado:** menu, Início, alertas, relatórios, buscas, custos, fechamento do SIM, app, portais e permissões mostram e calculam só o que está ligado. Não sobra botão, cartão, coluna ou aviso de módulo desligado.
- Custos e totais dizem o que incluem (por exemplo, "sem manutenção"). O fechamento avisa quais arquivos do SIM não saem pelo FROTTA (994 sem Combustível, 995 sem Manutenção).
- Desligar esconde e bloqueia novos lançamentos, no servidor também. Nada é apagado; ao religar, tudo volta.

## Requisitos transversais **[novo; decisão de 02/12/2026]**

Valem para todas as telas. Detalhe visual em `DESIGN_SYSTEM.md`.

- **Modo claro e escuro** em todo o sistema, com troca manual e opção de seguir o aparelho.
- **Envio de arquivos com feedback honesto** (CRLV, anexos, relatório do cartão, fotos, fila do app): feedback ao arrastar, porcentagem e tempo restante em vez de spinner, falha que pausa e retoma sem recomeçar, prévia com miniatura, tipo e tamanho, e fila em que uma falha não trava os outros.
- **Visual:** fundo em degradê e cartões de vidro no sistema web; sem vidro no app do motorista e do guarda.
- **Desempenho:** listas sem consulta dentro de laço (problema N+1), com teste que conta as consultas.

## Regras de validação e alertas

Bloqueios impedem o lançamento; alertas deixam lançar, mas avisam o responsável e o controle interno. Os limites marcados como configuráveis têm um valor padrão que cada município pode ajustar.

| Regra | Tipo | Origem |
|---|---|---|
| Hodômetro menor que o último registrado | Bloqueio | Cartilha TCE-PI |
| Dois abastecimentos do mesmo veículo no mesmo dia com o mesmo hodômetro | Bloqueio | SIM 994 |
| Litros acima da capacidade do tanque | Bloqueio | Cartilha TCE-PI |
| Combustível diferente do cadastrado para o veículo | Bloqueio | Boa prática |
| Abastecimento sem autorização prévia (modo por autorização) | Bloqueio | Cartilha TCE-PI |
| Veículo sem destinação ativa (SIM 992) recebendo abastecimento ou OS | Bloqueio | SIM 994 e 995 |
| OS de manutenção com data anterior ao empenho | Bloqueio | SIM 995 |
| Abastecimento com OS de manutenção em aberto no sistema | Bloqueio | Manual Fortaleza |
| Condutor com CNH vencida, suspensa ou de categoria incompatível | Bloqueio | Cartilha TCE-PI e CTB |
| Guarda de veículos escalado como condutor | Bloqueio | Cartilha TCE-PI |
| Horímetro menor que o último registrado **[novo]** | Bloqueio | Mesma lógica do hodômetro |
| Saída de tanque próprio maior que o saldo **[novo]** | Bloqueio | Boa prática |
| Intervalo menor que o mínimo entre abastecimentos (configurável) | Alerta | Cartilha TCE-PI |
| Abastecimento fora dos dias e horários permitidos (configurável) | Alerta | Cartilha TCE-PI |
| Cota do período ultrapassada | Alerta | Manual Fortaleza |
| Consumo (km/l) fora da faixa de referência do modelo | Alerta | Manual Fortaleza |
| Consumo (L/h) de máquina fora da faixa de referência **[novo]** | Alerta | Boa prática |
| Hodômetro repetido por muitos dias seguidos (possível hodômetro quebrado) | Alerta | SIM 994 |
| Localização do abastecimento longe do posto cadastrado **[novo]** | Alerta | GPS (RF07) |
| Abastecimento fora do município, à noite, em fim de semana ou feriado, sem autorização especial **[novo]** | Alerta | Denúncia comum contra prefeitura |
| Preço por litro acima do contratado | Alerta | Contrato com o posto |
| Preço por litro acima do preço de referência (ANP município, ANP estado ou média do sistema; margem configurável) **[novo]** | Alerta | ANP |
| Manutenção acumulada no ano ≥ 30% do valor de mercado | Alerta de antieconomicidade | Manual Fortaleza |
| Reparo de sinistro sem seguro > 40% do valor de mercado | Alerta de inservibilidade | Manual Fortaleza |
| Veículo parado há mais de 2 meses | Alerta de remanejamento | Manual Fortaleza |
| Locado usando menos de 50% da franquia de km por 3 meses seguidos | Alerta de devolução | Manual Fortaleza |
| CNH vencendo em até 3 meses | Alerta | Cartilha TCE-PI |
| Licenciamento, seguro, contrato ou termo de cessão vencendo | Alerta | CTB e contratos |
| Revisão preventiva próxima (km, horas ou data) | Alerta | Cartilha TCE-PI |
| Ajuste de estoque de tanque próprio **[novo]** | Alerta | Boa prática |

**[novo]** Os alertas chegam no sistema, por e-mail e, se o município quiser, por WhatsApp. Também há um resumo diário para o gestor geral.

### Valores padrão dos alertas configuráveis **[novo]**

Cada município pode mudar todos. "Fonte" diz de onde veio o número; **proposta** = sem fonte, é palpite que deve ser ajustado com os dados do piloto.

| Alerta | Valor padrão | Fonte |
|---|---|---|
| Abastecimento duplicado | mesmo veículo, hodômetro igual ou até 1 km de diferença **e** litros iguais ou até 1 L de diferença | Cartilha GFI do Governo de Minas (abr/2026) |
| Intervalo mínimo entre abastecimentos do mesmo veículo | 12 horas | **proposta** (o SIM só guarda a data; o sistema guarda a hora) |
| Horário permitido (posto próprio, dias úteis) | 07h às 16h; sábado 08h às 12h; fora disso, alerta | Manual de Fortaleza (posto da prefeitura). Posto contratado segue o contrato |
| Consumo (km/l) improvável | abaixo de 50% ou acima de 250% da referência do modelo | Cartilha GFI de Minas |
| Consumo (km/l) em atenção | abaixo de 70% da referência | **proposta** |
| Preço acima do **contratado** | qualquer valor acima do contrato (tolerância R$ 0,01) | dados reais do SIM: preço quase não varia dentro do município (95% até +2,5%) |
| Preço acima da **referência** (ANP município) | +10% | **proposta**, ajustada aos dados do SIM |
| Preço acima da referência (ANP estado ou média do sistema) | +15% | **proposta**: as medianas dos municípios variam ±19% |
| Preço "impossível" (provável erro de digitação) | menor ou igual a R$ 1,00, ou maior ou igual a 150% do preço máximo da ANP | Cartilha GFI de Minas |
| Hodômetro repetido (possível hodômetro quebrado) | 3 abastecimentos seguidos com a mesma leitura, em dias diferentes | **proposta** (o SIM proíbe repetir no mesmo dia) |
| Localização longe do posto cadastrado | mais de 500 metros do endereço do posto | **proposta** (o GPS do celular erra algumas dezenas de metros) |
| Abastecimento fora do horário | fora do horário de expediente do município, em fim de semana ou feriado, sem autorização especial | **proposta** (cada município define o expediente) |
| Manutenção acumulada no ano | 30% do valor de mercado | Manual de Fortaleza |
| Reparo de sinistro sem seguro | 40% do valor de mercado | Manual de Fortaleza |
| Veículo parado (alerta de remanejamento) | mais de 2 meses sem uso | Manual de Fortaleza |
| Veículo parado (indicador do painel) | 30 dias e 12 meses | Cartilha GFI de Minas |
| Locado abaixo da franquia | menos de 50% da franquia de km por 3 meses seguidos | Manual de Fortaleza |
| CNH vencendo | 3 meses antes | Requisitos originais |
| Revisão preventiva próxima | 10% do intervalo do plano (por exemplo, 1.000 km num plano de 10.000 km) | **proposta** |

**Não vale no Ceará:** a "partida a frio" do Governo de Minas (até 2 L de gasolina, mesma data e mesmo hodômetro) não é aceita aqui, porque o SIM proíbe dois abastecimentos no mesmo dia com a mesma leitura.

> Os tipos e origens desta tabela foram reconstruídos do PDF, que saiu com as colunas desalinhadas na extração. Conferir com o original.

## Exportação para o SIM (tabelas 989 a 995)

O sistema gera os arquivos .VCL do grupo de veículos, valida os campos antes de exportar e mostra os erros em linguagem simples. Layouts do Manual do SIM 2026; datas em AAAAMMDD e referência em AAAAMM. Campos com (*) só mudam por requerimento ao TCE: o sistema avisa antes de exportar uma mudança neles.

| Tabela | Arquivo | Quando enviar |
|---|---|---|
| 989 – Veículos Municipais | `VMaaaamm.VCL` | Na aquisição, locação ou cessão, com a documentação do mês |
| 990 – Veículos Locados | `VLaaaamm.VCL` | Na assinatura do contrato de locação |
| 991 – Veículos Cedidos por Terceiros | `VCaaaamm.VCL` | Na assinatura do termo de cessão |
| 992 – Destinação de Veículos | `DVaaaamm.VCL` | Todo janeiro (frota inteira) e a cada nova destinação |
| 993 – Baixa na Destinação | `BVaaaamm.VCL` | No mês da baixa |
| 994 – Controle de Abastecimento | `CVaaaamm.VCL` | Todo mês |
| 995 – Controle de Manutenção | `CMaaaamm.VCL` | No mês da OS (ver pontos em aberto) |

**Campos, formatos, domínios e regras de cada tabela:** ver `docs/tce-ce-sim-frota.md`.

**Formato do arquivo [novo, do manual do SIM]:** texto ASCII sem acentuação, campos separados por vírgula, texto entre aspas, decimal com ponto, uma linha por registro. Os arquivos do mês vão num `.zip` com nome fixo e são enviados pelo SIMWEB até o dia 30 do mês seguinte. **[corrigido em 02/12/2026]** Esse `.zip` leva todos os arquivos do mês, com a contabilidade: o sistema gera os `.VCL` da frota e os entrega a quem monta a remessa (ver `plano-de-desenvolvimento.md`, seção 6). Veículo sem RENAVAM não é exportado. Todo arquivo gerado deve passar no PGI do TCE.

Resumo das regras de ligação entre tabelas:
- Cessão entre órgãos do mesmo município entra como "P" (próprio), com registro na 992.
- Situações 1, 3 e 4 exigem registro na 992.
- Em uso aceita finalidades 0 a 7; ocioso exige 8; sucata exige 9. Veículo em manutenção continua "em uso" com a mesma finalidade.
- Motivos de baixa 2 e 3 exigem nova destinação na 992 no mesmo envio.
- Na 994, órgão e unidade iguais aos da 992. Um registro por abastecimento e por veículo. No cartão, o fornecedor é a empresa administradora.
- Na 995, uma OS com vários veículos vira um registro por veículo.

## Relatórios e indicadores

Todos os relatórios filtram por período, secretaria, veículo, condutor e fornecedor, exportam em PDF, Excel e CSV e têm versão para impressão.

| Relatório | Para quem | Conteúdo |
|---|---|---|
| Arquivos SIM do mês | Gestor geral | Arquivos .VCL validados + relatório de conferência legível |
| Relatório de abastecimento | Gestor, fiscal, controle interno | Por veículo: abastecimentos, combustível, litros, valor, km inicial e final do mês, km/l |
| Conferência de nota fiscal | Fiscal do contrato | Comprovantes do período × nota do posto ou da oficina, com divergências destacadas |
| Relação da frota | Gestor, controle interno | Veículos próprios, cedidos e locados, com situação, secretaria e finalidade |
| Custo por veículo | Gestor, prefeito | Combustível + manutenção + locação, total e por km |
| Mapa diário e histórico de uso | Responsável do transporte | Viagens, percursos, km, condutor e passageiros |
| Manutenções | Gestor, fiscal | Preventivas feitas e atrasadas, corretivas, OS por oficina |
| Condutores | Gestor | CNHs, cursos, multas e ocorrências |
| Multas | Gestor, controle interno | Por veículo, condutor e período, com prazos, recursos e pagamento |
| Fornecedores e contratos | Gestor, fiscal | Postos, oficinas e locadores, vigência dos contratos e gasto por fornecedor |
| Alertas e irregularidades | Controle interno | Tudo o que caiu nas regras de alerta, com o responsável |
| Ociosos e antieconômicos | Gestor, prefeito | Candidatos a remanejamento, devolução ou leilão |
| Preço pago × ANP **[novo]** | Gestor, fiscal, controle interno | Preço por litro pago por posto e semana, ao lado da média da ANP no município |
| Estoque de tanque próprio **[novo]** | Gestor, fiscal | Entradas, saídas, ajustes e saldo por tanque |
| Trilha de auditoria **[novo]** | Controle interno | Quem lançou, alterou, aprovou ou exportou cada dado |
| Gasto por empenho e por posto **[novo]** | Gestor, fiscal | Abastecimentos e OS agrupados por empenho e fornecedor |
| Pacote de defesa de auditoria **[novo]** | Gestor, controle interno | PDF por veículo ou período com lançamentos, provas e trilha (RF20) |
| Resposta a pedido da LAI **[novo]** | Gestor, controle interno | Dados filtrados e exportados em CSV, sem dados pessoais (RF20) |
| Outras despesas do veículo **[novo]** | Gestor | Pedágio, estacionamento e lavagem por veículo (RF18) |
| Score de motoristas **[novo]** | Gestor, responsável do transporte | Pontuação e critérios por motorista (RF11) |
| Transporte escolar **[novo]** | Secretaria de Educação, gestor | Rotas, alunos, km e custo por aluno |

**Indicadores do painel:** custo por km, consumo médio (km/l, L/100 km e L/h), gasto mensal por secretaria, percentual da frota em uso, ociosa e em manutenção, preventivas em dia, e pendências de documentação.

## Fases de entrega

**O piloto só começa com as fases 1 a 3 prontas (decisão de 08/12/2026).** O MVP entrega o que a prefeitura é obrigada a mandar ao TCE-CE. As fases seguintes trazem o controle do dia a dia e a inteligência.

| Fase | Entrega | Módulos |
|---|---|---|
| 1 – MVP (obrigação legal) | Cadastro completo da frota, destinações, abastecimentos e manutenções lançados pelo gestor, validações de bloqueio e geração dos arquivos 989 a 995 | RF01 a RF04, RF07 e RF08 (versão web), exportação SIM. **[novo]** RF12 (segurança e auditoria) e horímetro |
| 2 – Operação | App do motorista (com uso sem internet, GPS e três provas no abastecimento), solicitação, reserva e autorização de uso, mapa diário, escala, condutores, conferência de notas pelo fiscal, QR Code de uso único no posto, treinamento, pneus | RF05, RF06, portal do posto e da oficina. **[novo]** RF13 (tanque próprio), RF22 (treinamento), RF23 (caixa de entrada, documentos e assinatura) |
| 3 – Gestão | Painel, relatórios, alertas de antieconomicidade e ociosidade, multas, licenciamento e sinistros, comparação com ANP, alertas por WhatsApp, score de motorista, outras despesas, estoque de peças, pacote de defesa, pedidos da LAI, API pública | RF09 a RF11 (inclui o painel do prefeito). **[novo]** RF15 a RF21 |
| 4 – Inteligência (opcional) | Detecção de padrões suspeitos de consumo, previsão de manutenção, leitura automática da foto do hodômetro e da nota fiscal (QR do cupom), requisição de compra, roteirização do transporte escolar | Integrações |
| Depois (sem fase marcada) | Assistente com IA em português; assinatura gov.br e ICP-Brasil; consulta automática de multas e licenciamento (depende de serviço externo) | |

**[novo]** RF14 (DFD, ETP, TR e portabilidade) não é módulo do sistema em uso: é material de venda e cláusula de contrato. O gerador desses documentos deve existir antes da primeira venda.

**Por que RF12 entra no MVP:** sem trilha de auditoria, a prefeitura não consegue provar quem lançou um dado enviado ao TCE. Construir isso depois exige refazer todas as telas de lançamento.

## Pontos em aberto

- ~~Nome definitivo~~ **Resolvido (02/12/2026):** FROTTA. Marca em `marca/logo/`.
- **Município-piloto:** não é preciso para começar a construir (há dados reais públicos do SIM para testar). É preciso **antes de vender**, por dois motivos: passar um arquivo gerado por nós no PGI (que exige o login de uma prefeitura) e ver o sistema com o uso real. Perfil ideal: município pequeno ou médio do Ceará, com uma pessoa só cuidando da frota e disposta a usar de graça ou com desconto por alguns meses. **Falta escolher.**
- ~~Mês da 995~~ **Resolvido:** mês da OS (614 de 614 registros reais). Detalhes em `docs/tce-ce-sim-frota.md`.
- ~~Campo 20 da 995~~ **Resolvido:** o "21" do manual é erro de numeração; a tabela tem 20 campos.
- ~~Sistema de contabilidade envia 989 a 995?~~ **Decidido (02/12/2026):** provavelmente não. O FROTTA **gera os arquivos** (não integra com a contabilidade). A integração por empenho fica para depois.
- ~~Códigos de órgão e unidade orçamentária~~ **Resolvido:** a API pública do TCE-CE traz `orgaos` e `unidades_orcamentarias` de cada município e exercício, sem login. O FROTTA importa direto. Detalhes em `docs/tce-ce-sim-frota.md`.
- ~~Valores padrão dos alertas~~ **Feito:** tabela na seção "Valores padrão dos alertas". As linhas marcadas **proposta** ainda precisam de ajuste com dados do piloto.
- ~~Câmara e consórcios no mesmo layout?~~ **Decidido (02/12/2026):** cadastros **separados** (ver "Perfis de usuário"). Falta ler o manual de consórcios antes de atender consórcio.
- ~~Formato físico do arquivo .VCL~~ **Resolvido:** texto ASCII sem acento, campos separados por vírgula, texto entre aspas, ponto decimal, um `.zip` por mês, envio pelo SIMWEB até o dia 30 do mês seguinte. Detalhes em `docs/tce-ce-sim-frota.md`.
- ~~Baixar o PGI~~ **Corrigido:** o PGI não é um programa para baixar; fica dentro do SimWeb e exige login de prefeitura. Até o piloto, o FROTTA usa um validador próprio (ver `docs/tce-ce-sim-frota.md`).
- **[novo]** Como o SIM trata o abastecimento vindo de tanque próprio (fornecedor e preço na tabela 994): o manual não trata disso e não achei a resposta em dados públicos. **Falta perguntar ao TCE-CE.** Enquanto isso, o RF13 fica na fase 2 e o abastecimento de tanque próprio **não é exportado** (corrigido em 02/12/2026).
- ~~ANP: formato e municípios~~ **Feito:** baixei a semana de 22 a 28/11/2026 (arquivo oficial da ANP). O Ceará tem 11 municípios pesquisados (Canindé, Caucaia, Crateús, Fortaleza, Icó, Iguatu, Itapipoca, Juazeiro do Norte, Limoeiro do Norte, Quixadá, Sobral) e o estado inteiro. Extrato em `docs/dados/anp-ceara-semana-2026-11-22.csv`. A referência de preço segue a ordem município, estado, média do sistema (RF07). **Falta** automatizar o download semanal.
- **[novo]** Ler o manual do SIM para consórcios antes de atender consórcio.
- **Decidido (02/12/2026), análise de concorrentes:** escopo ampliado conforme `docs/escopo-frotta.md`. Fora: telemetria, videotelemetria, CO2, simulador 3D. Para depois: assistente com IA. Em 08/12/2026: o FROTTA atende só o TCE-CE.
- **[novo]** GPS no abastecimento: precisa constar na política de privacidade do app (coleta pontual, só no momento do abastecimento) e passar pela revisão de LGPD antes do piloto.
- **[novo]** Transporte escolar: quais dados de alunos a Secretaria de Educação já tem e onde estão.
