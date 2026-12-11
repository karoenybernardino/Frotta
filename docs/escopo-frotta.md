# FROTTA — O que o sistema vai ter (escopo proposto)

Data: 02/12/2026. Base: `docs/analise-concorrentes.md` (5 concorrentes), leitura completa do site do FrotaBox em 02/12/2026 (página inicial, abastecimento, Tribunal de Contas, transparência) e `docs/requisitos.md`.

Objetivo definido pelo usuário: ter **tudo o que o FrotaBox tem**, mais o melhor de cada concorrente, mais ideias que ninguém tem.

**Status: decidido em 02/12/2026** e aplicado em `docs/requisitos.md` (RF18 a RF22 e ajustes) e `docs/mapa-de-telas.md`.

Decisões do usuário:
1. Os 4 ajustes e 3 acréscimos do FrotaBox (seção 1): **aceitos**.
2. Seção 2: **entra tudo, menos** assistente com IA (fica para depois), emissões de CO2, telemetria e videotelemetria. Também ficou de fora a integração com rastreadores, por ser telemetria. O simulador 3D não entra.
3. Ideias novas: **entram N1, N2, N3, N4, N6, N7 e N8**. N5 (outros Tribunais de Contas) será planejada depois, não agora.

As seções abaixo mantêm o texto da proposta original, para registro.

## 1. O que o FrotaBox realmente tem

O site do FrotaBox anuncia **4 módulos**: abastecimento, manutenção, multas e credenciamento de fornecedores. Ele se chama "o mais completo do Brasil", mas isso é frase do próprio site. Pelo que está publicado, é o **mais enxuto dos três concorrentes públicos**: o FrotaGov anuncia 41 módulos. O FrotaBox vende bem porque é focado e fala a língua do Tribunal de Contas.

Tudo o que o site do FrotaBox mostra, e onde isso está no FROTTA:

| O que o FrotaBox anuncia | No FROTTA hoje | Ação |
|---|---|---|
| Abastecimento por QR Code gerado pelo motorista | RF07 (QR gerado pela requisição, lido pelo posto) | **Ajustar:** QR de uso único, motorista com login antes de gerar |
| Foto do hodômetro no abastecimento | RF06 e RF07 | Já está |
| **Geolocalização (GPS) no abastecimento** | Não tem | **Adicionar** |
| Consumo médio calculado automaticamente | RF11 | Já está. **Adicionar** L/100 km além de km/l |
| Controle por veículo, motorista e secretaria | RF07, perfis | Já está |
| Histórico por posto e **relatório de empenho** | RF08 vincula empenho à OS; abastecimento não | **Adicionar** empenho no abastecimento e relatório por empenho |
| Manutenção: OS com aprovação, preventiva por km ou período, corretiva, custos | RF08 | Já está |
| Multas: registro, notificação automática ao responsável, recursos, prazos, indicação de condutor | RF09 | **Ajustar:** notificação automática ao responsável |
| Credenciamento: postos, oficinas, contratos, vigência, alertas de renovação | T99, alertas de contrato | Já está |
| Gestão de motoristas: CNH, **habilitação por veículo**, histórico de viagens | RF05 | **Ajustar:** categoria da CNH exigida por tipo de veículo (já há bloqueio) |
| Multi-secretaria, multi-perfil, isolamento de dados | Perfis e secretarias | Já está |
| Relatórios em PDF, CSV e impressão | Relatórios | **Adicionar** impressão otimizada e JSON |
| Registro com data, usuário e localização (auditoria) | RF12 | Já está, ligar à geolocalização |
| TCE-SIM (Ceará) e e-Sfinge (Santa Catarina) | SIM completo (989 a 995); SC não | Já está no Ceará; SC fica para depois |
| Material e **gerador gratuito de ETP/TR** na internet | RF14 (gerador em Word) | **Ajustar:** gerador também como página pública, para trazer clientes |
| Portabilidade de dados ao fim do contrato | RF14 | **Ajustar:** incluir JSON; histórico mínimo de 5 anos |
| Portal de transparência (conteúdo orientando a prefeitura) | RF17 (portal automático) | Já está e é melhor: o FrotaBox só orienta, o FROTTA publica |
| Simulador 3D (jogo de marketing) | Não | Não copiar (é peça de marketing, não função) |

**Conclusão sobre o FrotaBox:** o que ele tem, o FROTTA já planeja, com 4 ajustes pequenos e 3 acréscimos (GPS, empenho no abastecimento, relatório por empenho). A diferença real não está nas funções dele, mas em tudo o que ele não tem.

## 2. O melhor de cada concorrente que ainda não está no FROTTA

| Vem de | Função | Proposta |
|---|---|---|
| FrotaGov | Reserva e agenda de veículos (calendário) | **Incluir** na fase 2, junto com solicitação (RF06) |
| FrotaGov | Score e ranking de motoristas | **Incluir** na fase 3, com cuidado: critérios claros e visíveis ao motorista |
| FrotaGov | Pedágios e outras despesas de viagem | **Incluir** na fase 3 como "outras despesas do veículo" (pedágio, estacionamento, lavagem) |
| FrotaGov | Alertas por WhatsApp | Já está (RF11 e regras) |
| FrotaGov | Assistente com IA | **Incluir** na fase 4: perguntas em português ("quanto a Saúde gastou de diesel em outubro?") |
| FrotaGov | API pública e integrações | **Incluir** na fase 3 |
| FrotaGov | Emissões de CO2 | **Incluir** na fase 3 como indicador simples (litros × fator por combustível) |
| FrotaGov | Treinamento com certificado | **Incluir** na fase 2: trilha curta para operador, fiscal e motorista |
| SimFrota | Rastreamento OBD-II e travas de consumo | Fase 4: **integração com rastreadores de terceiros** (já prevista) |
| SimFrota | Estoque de peças e pneus | **Incluir** pneus na fase 2 (já há); estoque de peças na fase 3 |
| Fleet | Roteirização | **Incluir** na fase 4, primeiro no transporte escolar (rotas de ônibus) |
| Fleet | Videotelemetria e telemetria completa | **Não incluir**: serve a transportadora privada, não a prefeitura. Integrar com terceiros basta |
| Fleet | Requisição de compra, entrada de nota fiscal | **Incluir** na fase 4: leitura da NF-e pelo QR Code do cupom |
| Evum | Preço simples e implantação rápida | Não é função: é política comercial. Decidir preço depois |
| Evum | 50+ relatórios | Já planejamos 14. Aumentar sob demanda do piloto |
| Todos | App do motorista offline | Já está (RF06) |

## 3. Ideias que nenhum concorrente tem (já nos requisitos ou no mapa)

1. Comparação com o preço da ANP (município, estado, média do sistema).
2. Segregação de funções bloqueada pelo sistema.
3. Alertas de antieconomicidade e inservibilidade (30%, 40%).
4. Transporte escolar com custo por aluno e por fonte (FUNDEB, PNATE).
5. Portal da Transparência automático.
6. Importação direta de órgãos, unidades e dados reais do TCE-CE pela API pública.
7. Validador próprio do arquivo do SIM antes do envio.
8. Fechamento do mês com erros em linguagem simples e prazo visível.
9. Perfil de leitura para controle interno e Câmara.
10. Trilha de auditoria imutável com correção ligada ao original.

## 4. Ideias novas desta análise (a decidir)

| # | Ideia | Por quê | Fase proposta |
|---|---|---|---|
| N1 | **Abastecimento com 3 provas**: foto do hodômetro, foto da bomba e GPS conferido contra o endereço do posto cadastrado | Alerta se o GPS está longe do posto. É a prova que o auditor pede | 2 |
| N2 | **Selo de evidência por lançamento**: cada abastecimento mostra quais provas tem (QR, GPS, foto, nota) | Torna visível o que o TCE valoriza; combina com o selo "conferido" da marca | 2 |
| N3 | **Pacote de defesa para auditoria**: um clique gera um PDF com tudo de um veículo ou período (lançamentos, provas, trilha) | Resposta rápida a apontamento do TCE e a pedido da LAI (prazo de 20 dias) | 3 |
| N4 | **Responder pedido da LAI**: filtro e exportação prontos para o e-SIC | Prazo legal de 20 dias | 3 |
| N5 | **Outros Tribunais de Contas**: SC (e-Sfinge), PR, PI, etc. | Crescer estado a estado. O FrotaBox já cita SC | Depois do piloto |
| N6 | **Gerador de ETP/TR público e gratuito no site** | O FrotaBox usa como isca de clientes | Antes da 1ª venda |
| N7 | **Modo de uso sem cartão para toda a frota**, com QR e comprovante digital | Fraude no abastecimento é a dor número 1 | 2 |
| N8 | **Alerta de abastecimento fora de rota ou horário**, com GPS | Denúncia comum contra prefeitura | 3 |

## 5. Resumo do escopo proposto

- **Fase 1 (MVP):** o que já está, com empenho no abastecimento e L/100 km.
- **Fase 2 (operação):** app do motorista com GPS e 3 provas, QR de uso único, reserva e agenda, treinamento, tanque próprio, pneus.
- **Fase 3 (gestão):** painel, relatórios, score de motorista, pedágios e outras despesas, estoque de peças, CO2, API pública, pacote de defesa, pedidos da LAI, transporte escolar e TFD, transparência.
- **Fase 4 (inteligência):** assistente com IA, roteirização, leitura da NF-e, integração com rastreadores.

## 6. O que precisa da sua decisão

1. Aceitar os **4 ajustes e 3 acréscimos** da tabela do FrotaBox (seção 1).
2. Marcar quais das funções da seção 2 entram, e em qual fase.
3. Marcar quais das ideias N1 a N8 entram.
4. Confirmar que **não** vamos copiar videotelemetria e o simulador 3D.

Depois da sua marcação, atualizo `docs/requisitos.md` e `docs/mapa-de-telas.md` de uma vez.
