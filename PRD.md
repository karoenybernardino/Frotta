# PRD — Documento de Requisitos do Produto

Resumo do que o FROTTA é e por quê. O detalhe completo (RF01 a RF23, regras, relatórios, fases) está em `docs/requisitos.md`, que é a fonte da verdade. Telas em `docs/mapa-de-telas.md`. Escopo decidido em `docs/escopo-frotta.md`.

## 01 Visão geral

| | |
|---|---|
| Nome | FROTTA |
| Resumo | Sistema de gestão de frota para Prefeituras e Câmaras do Ceará |
| Slogan | A definir |
| Descrição | Registra o dia a dia da frota municipal e gera, prontos e validados, os arquivos de veículos que o TCE-CE exige no SIM (tabelas 989 a 995). Vende uma obrigação legal resolvida, não só um controle interno |

## 02 Problema

A prefeitura precisa enviar ao TCE-CE, todo mês, cada abastecimento de cada veículo, com hodômetro real e o servidor responsável. Em papel ou planilha, isso gera erro, retrabalho e risco de responsabilização pessoal do servidor. Fraude no combustível e falta de prova de quem lançou cada dado são os achados mais comuns de auditoria.

## 03 Objetivo

Fazer o dado correto entrar na origem, provar quem lançou, e fechar o mês e gerar os arquivos do SIM sem erro de formato.

## 04 Público

- **Operador de frota** (prefeitura ou Câmara): lança e fecha o mês.
- **Motorista**: usa o celular em campo, às vezes sem sinal.
- **Auditor** (Controle Interno, Câmara): consulta sem editar.
- Também: gestor geral, responsável de transporte, fiscal do contrato, solicitante, guarda da garagem, prefeito (painel só de leitura), posto e oficina.
- Clientes: Prefeituras e Câmaras do Ceará. Consórcio depois (falta ler o manual dele).

## 05 Funcionalidades principais

1. Cadastro da frota, destinações e baixas (SIM 989 a 993).
2. Abastecimento com travas na hora, QR de uso único, GPS pontual e três provas, selo de evidência (SIM 994).
3. Manutenção com ordem de serviço, preventiva e corretiva (SIM 995).
4. Fechamento do mês: validação, erros em linguagem simples, geração dos `.VCL` e do `.zip`.
5. Trilha de auditoria imutável, segregação de funções, segundo fator, LGPD.
6. Uso dos veículos, escala, reserva, app do motorista sem internet.
7. Painéis, relatórios, alertas (antieconomicidade, preço contra a ANP) e painel do prefeito.
8. Transporte escolar, TFD, Portal da Transparência, API pública, defesa em auditoria e pedidos da LAI.
9. Caixa de entrada para enviar pedidos e documentos, e assinatura com a senha do sistema.

Diferenciais que nenhum concorrente analisado anuncia: segregação de funções bloqueada pelo sistema, alertas de antieconomicidade, comparação com o preço da ANP, importação direta de dados do TCE-CE, validador próprio do arquivo do SIM, transporte escolar e Portal da Transparência automático.

## 06 Fora do escopo

Telemetria, videotelemetria e rastreadores, emissões de CO2, simulador 3D e outros Tribunais de Contas (o FROTTA atende só o TCE-CE). Para depois: assistente com IA.

## 07 Fases

1. **MVP (obrigação legal):** frota, destinações, abastecimento, manutenção, travas, auditoria e arquivos do SIM.
2. **Operação:** app do motorista, uso e reserva, condutores, conferência de notas, QR no posto, treinamento.
3. **Gestão:** painéis, relatórios, alertas, multas, sinistros, comparação com ANP, API, transparência.
4. **Inteligência (opcional):** leitura de foto do hodômetro e da nota fiscal, previsão de manutenção, roteirização.

O piloto só começa com as fases 1 a 3 prontas (decisão de 08/12/2026).

## 08 Métricas de sucesso

A definir com o município-piloto. Candidatas **[proposta]**:
- O arquivo do mês passa no PGI do SimWeb sem erro na primeira tentativa.
- Tempo para fechar o mês.
- Percentual de abastecimentos com as três provas.
- Número de lançamentos corrigidos depois de enviados.

## 09 Pontos em aberto

Município-piloto; tratamento de tanque próprio na tabela 994 (perguntar ao TCE-CE); manual do SIM para consórcios; tecnologia do app nativo do motorista (recomendado Expo, falta confirmar); revisão de LGPD da hospedagem; se o prefeito aprova o envio do mês. Lista completa em `docs/requisitos.md`.
