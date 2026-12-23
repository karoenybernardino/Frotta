# Pacote LGPD (rascunho técnico)

02/12/2026, atualizado em 22/12/2026. Este é um rascunho técnico para o advogado revisar. **Nada aqui é parecer jurídico.** Bases legais, prazos de retenção e redação de contrato precisam de revisão **antes do piloto**, porque o piloto já usa dado real.

Fontes no projeto: `docs/requisitos.md` (RF12, perfis), `SECURITY.md`, `docs/plano-de-desenvolvimento.md`.

## 1. Papéis

| Quem | Papel na LGPD |
|---|---|
| Prefeitura ou Câmara (cliente) | **Controladora** dos dados da sua frota e dos seus servidores |
| FROTTA | **Operadora**: trata os dados em nome da controladora, conforme o contrato |
| Fornecedores técnicos (Supabase, Vercel etc.) | **Suboperadores** do FROTTA (seção 6) |
| Encarregado de dados (DPO) do FROTTA | A definir. O e-mail de privacidade sai na política quando for configurado |
| Encarregado da prefeitura | Recebe os pedidos de titulares e fala com a ANPD. O administrador cadastra; o contato é público em `/privacidade/{cnpj}` |

## 2. Mapa de dados

Dados pessoais que o sistema trata, para quê, e quem vê.

| Dado | Titular | Onde aparece | Finalidade | Quem vê | Observação |
|---|---|---|---|---|---|
| Nome, CPF, matrícula | Servidor, motorista | Condutores, lançamentos (campos 19 e 20 do SIM: servidor responsável) | Identificar quem lançou e quem dirigiu | Gestor, responsável, controle interno | CPF mascarado para quem não precisa ver |
| Nome, CPF, RG e CNH do condutor; nomes dos passageiros do pedido | Motorista; servidores e pacientes que viajam | Condutores (8a), solicitações de veículo | Escalar motorista habilitado e provar quem ia no veículo | Gestor (documentos completos); responsável da secretaria; controle interno | CPF, RG e CNH fora da leitura direta (só pela função que grava quem consultou); lista mostra o meio do CPF e o fim da CNH; nomes dos passageiros fora da trilha e do PDF; guarda não vê documentos |
| Nome, cargo, data, hora, IP e aparelho de quem assina; texto dos pedidos da caixa | Servidor | Assinaturas e caixa de entrada (8f) | Provar quem assinou e quem pediu o quê | Quem assina, quem pediu, gestor e controle interno | Senha conferida só no servidor, nunca guardada; a conferência pública (`/conferir`) mostra apenas nome, cargo e data de quem assinou, a quem tem o código impresso no documento |
| Texto livre de chamados e comunicados; quem abriu e quem leu | Servidor | Suporte, comunicados e faturamento (8g) | Atender o cliente e provar o que a equipe viu | Pessoa do cliente que abriu, administrador do cliente e equipe FROTTA | O formulário pede para não escrever senha, CPF ou dado de cidadão; a trilha não guarda o texto; a equipe só entra no ambiente com autorização do administrador do cliente, por prazo curto e registrada |
| CPF e nome de quem recebeu o combustível, digitados pelo posto; código de acesso do posto e da oficina | Servidor que recebe o combustível; pessoa do posto ou da oficina | Requisição de abastecimento e cotação de manutenção (8b) | Provar quem autorizou, quem abasteceu e quanto, e comparar orçamentos | Gestor, responsável da secretaria, controle interno e o próprio posto (só as requisições dele); a oficina vê só os pedidos em que foi convidada | O CPF vai para o abastecimento (já previsto na tabela 994 do SIM) e não aparece na tela do posto depois de gravado; posto e oficina só leem o que é do fornecedor ligado à conta, e o administrador da entidade faz a ligação |
| Nome, série e parada do aluno | Criança e adolescente | Transporte escolar (10b) | Saber quem vai em cada rota | Gestor e responsável de transporte | Ver `escolar.md`; sem revisão jurídica |
| Código interno do paciente, destino e data | Paciente (saúde, sensível) | Viagens TFD (10c) | Lotar o veículo | Gestor e responsável de transporte | Sem nome; ver `tfd.md`; sem revisão jurídica |
| Nome, CPF, e-mail e texto do pedido | Cidadão | Pedido de acesso à informação no portal (10a) | Responder no prazo da LAI | Gestor e controle interno | Ver `portal.md` |
| CNH (número, categoria, validade) | Motorista | Condutores | Conferir habilitação | Gestor, responsável | Anexo da CNH em armazenamento privado |
| Ocorrência da viagem (tipo, texto livre, hora do aparelho), ligada ao motorista e ao veículo | Motorista | Ocorrências (8c) | Registrar avaria, pneu, acidente ou multa no ato, mesmo sem sinal | Gestor, controle interno, responsável da secretaria, o próprio motorista | Imutável; o texto livre não deve ter dado de terceiros; no aparelho fica só até o envio |
| Nome, CPF, e-mail, telefone e portaria do responsável pelo envio | Prefeito ou Presidente | Dados da entidade | Exigência do SIM e do envio | Administrador, controle interno | Fora da trilha de auditoria (só quem mudou e quando) |
| Arquivos anexados (portaria, ofício de referência, timbrado) | Pode citar servidores | Anexos | Comprovar o cadastro | Administrador e controle interno; brasão e timbrado, a entidade toda | Armazenamento privado (decisão 0004). Nada é apagado: remover marca o anexo |
| E-mail e telefone | Usuário | Cadastro, alertas | Login e avisos | 2 | WhatsApp só se o município ativar |
| Localização do abastecimento (GPS) | Motorista | Abastecimento (etapa 8c) | Provar que o veículo estava no posto | Gestor, fiscal, controle interno | Leitura única; guarda só distância, precisão e resultado. Acontece mesmo sem viagem aberta |
| Posição, velocidade e direção na viagem | Motorista | Frota ao vivo (decisão 0008) | Saber onde está o veículo em serviço e conferir km | Gestor, controle interno, responsável da secretaria | A cada 20 segundos, no máximo, só entre a saída e o retorno; apagada em 90 dias |
| Nome, e-mail e telefone do encarregado | Encarregado | Política de privacidade | Exigência da LGPD (art. 41) | Público | Cadastro do administrador |
| Usuário, versão, data e hora da ciência | Usuário e motorista | Primeiro acesso e app do motorista | Provar que a informação foi dada | A própria pessoa, administrador e controle interno | É ciência, não consentimento |
| Pedido de revisão da nota e a resposta | Motorista | Score | Revisão de decisão automatizada (art. 20) | O próprio motorista, gestor e controle interno | Texto fora da trilha |
| Recurso de pedido de informação | Cidadão | LAI | Decidir o recurso | Gestor e controle interno | Texto fora da trilha |
| Fotos (hodômetro, bomba, painel) | Pode mostrar pessoas ao fundo | Abastecimento, vistoria | Prova do lançamento | Gestor, fiscal, controle interno | Orientar o motorista a não fotografar pessoas |
| CPF ou CNPJ de proprietário, locador, cedente | Pessoa física ou empresa | Veículos, locados, cedidos | Exigência do SIM (989 a 991) | Gestor | |
| IP, aparelho e horário | Usuário | Trilha de auditoria | Segurança e prova | Controle interno, administrador | Retenção mínima de 5 anos |
| Nome e cargo do gestor e do fiscal do contrato | Agente público | Cadastro do cliente, na área da equipe FROTTA | Contrato com a entidade | Equipe FROTTA, administrador e controle interno | Fora da trilha de auditoria |
| **Alunos** (nome, escola, rota) | **Criança ou adolescente** | Transporte escolar (etapa 10b) | Rotas e custo por aluno | Secretaria de Educação | **Cuidado especial** (seção 4) |
| **Pacientes e acompanhantes** | **Saúde: dado sensível** | TFD (etapa 10c) | Viagem de tratamento | Secretaria de Saúde | **Cuidado especial** (seção 4) |

**Minimização:**
- Do servidor: nome, e-mail institucional, matrícula; CPF só onde o SIM exige.
- Dados de proprietário, locador e fornecedor vêm do que o SIM já pede.
- O portal público e a API **não** trazem dados de condutores.
- Os dados abertos do SIM que o sistema importa (órgãos, unidades, preços) são públicos e sem dado pessoal; o RENAVAM e o CPF vêm mascarados.

## 3. Bases legais (a validar pelo advogado)

Proposta de ponto de partida. A confirmar:

| Tratamento | Base provável |
|---|---|
| Frota, abastecimento e manutenção; envio ao TCE | Cumprimento de obrigação legal ou regulatória e execução de políticas públicas |
| Trilha de auditoria, controle de acesso | Obrigação legal e legítimo interesse de segurança |
| Alertas por WhatsApp | A definir; pode exigir consentimento do servidor |
| Localização no posto e na viagem | Execução de política pública (art. 7º, III, e art. 23) |
| Transporte escolar | Arts. 7º, III, e 14 |
| Paciente em viagem de tratamento | Art. 11, II, b |
| Pedido de informação e seu recurso | Obrigação legal (art. 7º, II) |
| Registros de acesso | Art. 7º, II, e art. 46; Marco Civil, art. 15 |

São as bases que a política publicada (`/privacidade`) informa. A ciência registrada não é consentimento.

## 4. Crianças e saúde (revisão obrigatória antes das etapas 10b e 10c)

- **Transporte escolar:** dados de crianças e adolescentes exigem tratamento no seu melhor interesse e coleta do mínimo (a lei trata expressamente do tema). O que a Secretaria de Educação já tem e onde está é pergunta aberta (`docs/requisitos.md`).
- **TFD:** dado de saúde é sensível e tem hipóteses legais mais restritas. Avaliar se o sistema precisa mesmo do nome do paciente ou se um identificador da Secretaria basta.
- Até essa revisão, **as etapas 10b e 10c não começam** (o Portal da Transparência, 10a, não depende dela).

## 5. Anexo contratual (pontos mínimos)

1. Objeto, finalidade e dados tratados.
2. Papéis (controladora e operadora) e instruções da controladora.
3. Lista de suboperadores e como avisar a prefeitura de mudança.
4. Medidas de segurança (resumo do `SECURITY.md`).
5. Hospedagem no Brasil e regra para transferência internacional.
6. Prazo de guarda (mínimo de 5 anos para auditoria) e devolução ou eliminação ao fim do contrato.
7. Portabilidade: entrega em CSV, JSON e PDF com termo (RF14).
8. Incidentes: prazo para o FROTTA avisar a prefeitura.
9. Acesso da equipe FROTTA aos dados do cliente: só com autorização registrada.
10. Auditoria pela controladora.

## 6. Suboperadores

Toda entrada nova exige uma decisão em `docs/decisoes/`.

| Fornecedor | Finalidade | Dados | Região | Etapa | Situação |
|---|---|---|---|---|---|
| Supabase | Banco, login, arquivos (Storage, decisão 0004) | Todos os dados do sistema | São Paulo (`sa-east-1`) | 2 | **Revisar DPA e transferência internacional** |
| Vercel | Hospedagem e funções | Dados em trânsito, logs técnicos | São Paulo (`gru1`) para funções; **onde ficam os logs: não verificado** | 0 | **Revisar DPA** |
| OpenFreeMap | Fundo de ruas do mapa (decisão 0013) | IP do gestor e área do mapa vista; IP do visitante da página inicial (demonstração) | Exterior; **local e retenção não verificados** | 0 | **Conferir antes do dado real** |
| E-mail transacional (a escolher) | Recuperação de senha e avisos | E-mail e texto curto | A verificar | 2 | A escolher |
| Provedor de WhatsApp (a escolher) | Alertas opcionais | Telefone e texto do alerta | A verificar | 9c | A escolher |
| OpenStreetMap Nominatim (decisão 0007) | Achar a latitude e a longitude do posto pelo endereço | Só o endereço do posto (pessoa jurídica) e o IP do servidor; nenhum dado pessoal | A verificar | 8h | Aceito; uso manual e raro, 1 pedido por segundo |
| Monitoramento de erros (a escolher) | Falhas em produção | Configurar **sem** dado pessoal | A verificar | 7 | A escolher |
| Expo / EAS | Compilar o app | Nenhum dado de cliente (só o código) | — | 8c | Confirmar |
| TCE-CE (API de dados abertos) | Importar órgãos e unidades (decisão 0005). Não é suboperador: só consulta a dado público | Vai o código do município e o ano; nenhum dado pessoal | Brasil | 3a | Aceito |
| GitHub | Código e CI | Nenhum dado pessoal (só dados fictícios) | EUA | 0 | Dados fictícios apenas |

**Fontes públicas (não são suboperadores):** API de dados abertos do SIM do TCE-CE e levantamento de preços da ANP. O sistema só lê; não envia dado de cliente.

**Transferência internacional:** os fornecedores são empresas estrangeiras. Ter o banco em São Paulo não elimina a possibilidade de acesso, suporte, logs ou backups no exterior. Exige contrato (DPA) e cláusulas-padrão da ANPD. **Não verifiquei os contratos do Supabase nem da Vercel.**

## 7. Direitos dos titulares

- Pedidos (acesso, correção, eliminação, portabilidade) chegam ao encarregado da **prefeitura**, que é a controladora.
- O FROTTA oferece ferramenta para a prefeitura responder: busca por pessoa, exportação e registro do atendimento (RF12).
- Atenção: dado que **já foi enviado ao TCE** ou que a lei manda guardar não se elimina a pedido. A correção cria registro novo ligado ao original (nunca apaga o original).
- Registro de quem consultou dado pessoal.

## 8. Plano de incidentes

1. **Conter:** revogar acesso, trocar chaves, isolar o que foi afetado.
2. **Avaliar:** que dados, de quem, quantos, por quanto tempo.
3. **Avisar a prefeitura** sem demora, com o que se sabe.
4. **Apoiar** a prefeitura na comunicação à ANPD e aos titulares dentro do prazo da regulamentação (conferir o prazo vigente com o advogado).
5. **Registrar** o incidente, a causa e a correção.
6. Contato de segurança publicado e monitorado.

Detalhe, prazos e modelo de aviso: `docs/lgpd/incidentes.md`.

## 9. Retenção (proposta, a validar)

| Dado | Prazo proposto |
|---|---|
| Trilha de auditoria | Mínimo de 5 anos |
| Lançamentos de frota e provas | Mínimo de 5 anos (auditorias e fiscalizações) |
| Fotos de abastecimento e vistoria | Mesmo prazo do lançamento |
| Conta de usuário desligado | Desativar na hora; manter o registro enquanto houver lançamento dele |
| Registros de acesso (quem, quando, IP) | Registros de acesso, mínimo de 6 meses; hoje ficam na trilha, sem exclusão |
| Posição na viagem | 90 dias, apagada por tarefa agendada |
| Aluno | Até sair da rota ou acabar o ano letivo (a entidade informa a data) |
| Código do paciente | Até a entrega do mês da viagem na prestação de contas |
| Logs da hospedagem | A verificar no contrato |
| Ao fim do contrato | Entrega ao cliente em formato aberto; depois, eliminar na data combinada |

O prazo final depende da tabela de temporalidade do município e do advogado.

## 10. Política de privacidade e termo de uso

- Política em `/privacidade` e `/privacidade/{cnpj}`; ciência da política e dos Termos de uso (rascunho) registrada no primeiro acesso e a cada versão (versão, data, usuário). Contas da equipe FROTTA não passam por essa tela.
- O **app do motorista** mostra o aviso de localização antes da primeira viagem. Fotos ainda não são coletadas.
- Textos finais: advogado. Revisão de 23/12/2026 (IA, sem advogado), com a base de cada mudança: `docs/lgpd/revisao-termos-politica.md`. O aviso de rascunho some sozinho quando os dados da empresa são configurados (na política da entidade, também o encarregado).

## 11. RIPD (relatório de impacto)

Fazer antes do piloto para os tratamentos de maior risco: GPS no abastecimento (rascunho em `docs/lgpd/ripd-gps.md`), fotos, e (antes das etapas 10b e 10c) alunos e pacientes. Modelo e conteúdo: advogado e encarregado.

## 12. Pendências

- [ ] Revisar o contrato (DPA) do Supabase e da Vercel e as cláusulas de transferência internacional.
- [ ] Definir o encarregado de dados do FROTTA.
- [ ] Contratar advogado para o anexo contratual, a política e os termos.
- [ ] Escolher e registrar e-mail, WhatsApp, mapa e monitoramento (cada um com decisão em `docs/decisoes/`).
- [ ] Definir bases legais finais e prazos de retenção.
- [ ] RIPD do GPS e das fotos antes do piloto.
