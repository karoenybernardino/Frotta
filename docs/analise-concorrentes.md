# Análise de concorrentes — Sistema de Gestão de Frota

Data: 01/12/2026. Fonte: sites públicos de cada concorrente (lidos nesta data). Nada aqui foi testado dentro dos sistemas; é o que cada um anuncia.

## 1. Quem é quem

| Concorrente | Público | Foco / pitch | Preço anunciado |
|---|---|---|---|
| **FrotaBox** (frotabox.com.br) | Prefeituras e órgãos públicos | Evidência para TCE e licitação. Abastecimento por QR Code no celular, sem cartão. | Não informado |
| **SimFrota** (simfrota.com.br) | Prefeituras e Câmaras (foco Ceará) | Relatórios no layout do TCE-CE (SIM) em 1 clique. Gerador de TR/ETP. | Não informado |
| **FrotaGov** (frotagov.com) | Prefeituras, Secretarias de Saúde | O mais completo do lado público (diz ter 41 módulos). Transporte de pacientes (TFD), IA, offline, API. | A partir de R$ 6/veículo/mês |
| **Evum Frotas** (evumfrotas.com.br) | Transportadoras, indústrias, algumas prefeituras | Muitos relatórios (50+), implantação em 48h. | R$ 19,90/veículo/mês, mínimo R$ 649 |
| **Fleet Management** (fleetmanagement.com.br) | Empresas privadas: transporte, logística, construção, agro | 35 módulos. Telemetria, videotelemetria, roteirização, acerto de motoristas. | Não informado |

**Leitura rápida:** 3 dos 5 são só para setor público (FrotaBox, SimFrota, FrotaGov). O discurso que vende para prefeitura é **Tribunal de Contas + Lei 14.133 + antifraude**. Os privados vendem **custo por veículo e telemetria**.

## 2. Comparativo de funcionalidades

Legenda: ✅ anuncia · ➖ não aparece no site

| Funcionalidade | FrotaBox | SimFrota | FrotaGov | Evum | Fleet |
|---|---|---|---|---|---|
| Cadastro de veículos e motoristas | ✅ | ✅ | ✅ | ✅ | ✅ |
| Alerta de CNH / documentos vencendo | ✅ | ✅ | ✅ | ✅ | ✅ |
| Abastecimento com validação (tanque, odômetro) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Abastecimento por QR Code no posto | ✅ (motorista gera) | ✅ (etiqueta no veículo) | ➖ | ➖ | ➖ |
| Foto do hodômetro + GPS no abastecimento | ✅ | ➖ | ➖ | ➖ | ➖ |
| Detecção automática de fraude no combustível | ➖ | parcial (travas) | ✅ | ➖ | ➖ |
| Cotas de combustível por veículo/secretaria | ➖ | ✅ | ✅ | ➖ | ➖ |
| Tanque próprio / estoque de combustível | ➖ | ➖ | ✅ | ✅ | ➖ |
| Cartão combustível / rede externa | ➖ | ➖ | ✅ | ➖ | ✅ |
| Manutenção preventiva (km/tempo) | ✅ | ✅ | ✅ | ✅ | ✅ (também horímetro) |
| Ordem de serviço com aprovação por valor | ✅ | ✅ | ✅ | ✅ | ✅ |
| Portal da oficina credenciada (cotação online) | ➖ | ➖ | ✅ | ➖ | ➖ |
| Estoque de peças / almoxarifado | ➖ | ✅ | ✅ | ✅ | ✅ |
| Pneus | ➖ | ✅ | ➖ | ✅ | ✅ |
| Máquinas pesadas / horímetro | ➖ | ✅ | ➖ | ➖ | ✅ |
| Multas (indicação de condutor, prazos) | ✅ | ➖ | ✅ | ✅ | ✅ |
| Pedágios | ➖ | ➖ | ✅ | ➖ | ➖ |
| Checklist / vistoria com foto | ➖ | ➖ | ✅ | ✅ | ✅ |
| Reserva / agenda de veículos | ➖ | ➖ | ✅ | ➖ | ➖ |
| Seguro e sinistros | ➖ | ➖ | ✅ | ➖ | ➖ |
| Veículos locados / termos de cessão | ➖ | ✅ | ✅ (contratos) | ➖ | ✅ (contratos) |
| Credenciamento de fornecedores | ✅ | ✅ | ✅ | ➖ | ✅ |
| Empenho / dotação vinculados à OS | parcial | ✅ | ✅ | ➖ | ➖ |
| Multi-secretaria / fundos (FMS, FUNDEB) | ✅ | ✅ (com fundos) | ✅ | ➖ | ➖ |
| Relatórios no layout do TCE | ✅ (CE, SC) | ✅ (CE, 1 clique) | parcial (diagnóstico) | ➖ | ➖ |
| Gerador de TR / ETP (Lei 14.133) | ✅ | ✅ (Word) | ➖ | ➖ | ➖ |
| Portabilidade de dados no fim do contrato | ✅ | ➖ | ➖ | ➖ | ➖ |
| Logs de auditoria imutáveis / LGPD | ✅ | ✅ (com 2FA) | ✅ | ➖ | ✅ (menciona) |
| Transporte de pacientes (TFD) | ➖ | ➖ | ✅ | ➖ | ➖ |
| Rastreamento GPS / telemetria | ➖ | ✅ (OBD-II) | parcial (só posição) | ➖ | ✅ (+ vídeo) |
| Roteirização | ➖ | ➖ | ➖ | ➖ | ✅ |
| Score / ranking de motorista | ➖ | ➖ | ✅ | ✅ | ➖ |
| Custo total por veículo (TCO) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Dashboard + exportação PDF/Excel | ✅ | ✅ | ✅ | ✅ | ✅ |
| Alertas por WhatsApp | ➖ | ➖ | ✅ | ➖ | ➖ |
| App do motorista / funciona offline | ✅ (app) | ➖ | ✅ (offline) | parcial (checklist) | ✅ (PWA) |
| Assistente com IA | ➖ | ➖ | ✅ | ➖ | ➖ |
| API pública / integrações | ➖ | ➖ | ✅ | ➖ | ✅ |
| Treinamento / curso com certificado | ➖ | ➖ | ✅ (Academy) | ➖ | ➖ |
| Emissões de CO2 | ➖ | ➖ | ✅ | ➖ | ➖ |

## 3. O que todo mundo tem (obrigatório, sem isso não vende)

Cadastro de veículos e motoristas, alerta de CNH e documentos, abastecimento com validação de odômetro e tanque, manutenção preventiva e corretiva com OS, custo por veículo, dashboard e exportação em PDF/Excel.

## 4. O melhor de cada um (para copiar e melhorar)

- **FrotaBox:** abastecimento por QR Code gerado no celular do motorista, com foto do hodômetro e GPS. Portabilidade dos dados no fim do contrato.
- **SimFrota:** relatórios prontos no layout oficial do TCE em 1 clique. Trava que impede km menor que o anterior. Segregação por fundo (FMS, FUNDEB). Gerador de TR/ETP em Word. Máquinas pesadas por horímetro.
- **FrotaGov:** detecção de fraude no combustível, cotas, portal da oficina com cotação online, transporte de pacientes (TFD), offline, alertas por WhatsApp, IA, API.
- **Evum:** preço simples e transparente com simulador no site, implantação rápida, 50+ relatórios prontos.
- **Fleet:** telemetria e videotelemetria, roteirização, entrada de nota fiscal, requisição de compra, análise preditiva.

## 5. Ideias que NENHUM dos cinco anuncia

Estas são as chances reais de ser "o mais completo":

1. **Comparação com o preço da ANP.** A ANP publica toda semana o preço médio do combustível por município. O sistema compara com o preço pago no posto e alerta sobrepreço. É exatamente o que o Tribunal de Contas olha.
2. **Transporte escolar.** Prefeitura gasta muito com isso e presta contas do PNATE/FUNDEB. Rotas, alunos por rota, km rodado, custo por aluno. Nenhum concorrente cobre.
3. **Portal da Transparência automático.** Página pública com frota, gastos por veículo e abastecimentos, atendendo a Lei de Acesso à Informação. Hoje é feito à mão.
4. **Uso fora do horário e fora da cidade.** Alerta quando veículo público abastece ou roda em fim de semana, à noite ou fora do município. É a denúncia mais comum contra prefeitura.
5. **Leitura automática da foto do hodômetro.** O motorista tira a foto e o sistema lê o km sozinho. Elimina digitação errada e fraude.
6. **Leitura de nota fiscal pela chave ou QR Code do cupom.** Importa litros, valor e posto da NF-e/NFC-e, sem digitar.
7. **Consulta automática de multas e licenciamento.** Busca débitos e infrações do veículo em vez de lançar à mão. Precisa confirmar qual fornecedor de API oferece isso e o custo.
8. **Relatórios do TCE de todos os estados.** Os concorrentes cobrem só CE e SC. Começar pelo estado onde vamos vender e crescer estado a estado.
9. **Acesso de leitura para Controle Interno e Câmara.** Perfil só de consulta para auditor e vereador, com trilha de auditoria.
10. **Baixa e leilão de veículos.** Controle do veículo até sair do patrimônio: laudo, avaliação, leilão.
11. **Assinatura eletrônica gov.br** em OS, termos de cessão e entrega de veículo.
12. **Integração com o sistema contábil da prefeitura** (empenho e liquidação), para não lançar duas vezes. Precisa ver quais sistemas são mais usados na região-alvo.

## 6. O que falta no documento de requisitos (versão de 01/12/2026)

O documento "Sistema de Gestão de Frota – Requisitos" já cobre todo o SIM (989–995), segregação de funções, os dois modos de abastecimento e as regras de antieconomicidade. Nenhum concorrente anuncia segregação de funções nem alerta de antieconomicidade: isso já é diferencial.

Comparado com os concorrentes e as ideias da seção 5, faltam:

**Importante (concorrente do Ceará já tem, ou é risco):**
1. **Trilha de auditoria e segurança:** log imutável de quem fez o quê, 2FA, LGPD. SimFrota, FrotaGov e FrotaBox anunciam. Sem isso, o "dado falso" do campo 19–20 da 994 não tem prova de quem lançou.
2. **Máquinas pesadas por horímetro:** trator (tipo G) e retroescavadeira medem horas, não km. O SIM só tem odômetro, mas consumo em L/h e preventiva por hora são necessários. SimFrota e Fleet têm.
3. **App do motorista funcionando sem internet:** no interior do Ceará o sinal falha. FrotaGov tem.
4. **Gerador de TR e ETP (Lei 14.133):** SimFrota e FrotaBox, os dois concorrentes do Ceará, usam isso para vender. Facilita a prefeitura contratar.
5. **Portabilidade dos dados no fim do contrato:** FrotaBox promete; é recomendação de Tribunal de Contas.
6. **Tanque próprio de combustível:** muitas prefeituras têm tanque de diesel para máquinas. Entrada, saída e saldo. FrotaGov tem.

**Diferenciais novos (ninguém tem):**
7. **Comparação com o preço da ANP** por município (hoje o documento só compara com o preço contratado).
8. **Módulo de transporte escolar** (rotas, alunos, custo por aluno). O TCE já tem a finalidade 1.
9. **Módulo de transporte de pacientes (TFD).** O TCE já tem a finalidade 2. FrotaGov tem.
10. **Portal da Transparência automático.**
11. **Alertas por WhatsApp.**
12. **QR Code no abastecimento por autorização** (a requisição vira um QR que o posto lê).

**Menor:** estoque de peças/almoxarifado, pedágios, leitura automática de NF-e e da foto do hodômetro (cabe na fase 4).

## 7. Decisões

- **01/12/2026 — Público-alvo: Prefeituras e Câmaras Municipais.** Concorrentes diretos: FrotaGov, FrotaBox e SimFrota. Evum e Fleet servem só de referência de funcionalidade. Todas as ideias da seção 5 valem.
- **01/12/2026 — Estado inicial: Ceará.** Prestação de contas no SIM do TCE-CE. Concorrente mais direto passa a ser o SimFrota, que é do Ceará e já gera os layouts do SIM.
