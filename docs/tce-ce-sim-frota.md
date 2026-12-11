# TCE-CE · SIM — Tabelas de frota (o que o sistema precisa gerar)

Fonte: **Manual do SIM – Versão 2026 – Municípios**, TCE-CE. Aprovado pela Portaria nº 1227/2025 (DOE-TCE/CE 19/12/2025), atualizado pela Portaria nº 130/2026 (DOE-TCE/CE 02/03/2026). Capítulo das tabelas 989 a 995, páginas 332–350.
PDF: https://www.tce.ce.gov.br/downloads/municipios/sim-documentacao-e-programas/Manual_SIM_2026_-_Municpios_vMAR-1.pdf

> O texto foi extraído do PDF automaticamente e as colunas vieram embaralhadas. A ordem dos campos foi reconstruída pela numeração do manual. **Conferir no PDF antes de programar o exportador.**

## Formato físico do arquivo e envio (manual itens 4.1 a 4.5)

**Arquivo `.VCL`:**
- Texto puro, **ASCII MS-DOS, sem acentuação** (trocar acentos e ç na exportação).
- Um registro por linha, com quebra de linha no fim.
- Campos separados por **vírgula**, sem espaço antes ou depois.
- **Campo texto entre aspas duplas** `""`. Campo numérico sem aspas.
- Decimais com **ponto**, 2 casas: `20000.00` (a quantidade de combustível usa 3 casas).
- Campo vazio: numérico = `0`; texto = `""`.
- O primeiro campo é sempre o código da tabela (989 a 995).
- Tamanho exato (datas, códigos) ou "até N posições": nunca passar do máximo.
- Campo com opções ("Informar:") não aceita outro valor.
- Nome: 2 letras da tabela + AAAAMM + `.VCL`. Ex.: `CV202601.VCL`.

Exemplo de linha da 994 (valores inventados, só para mostrar o formato):
`"994","152",202600,"01","0102",20260105,"12345678901",20260112,45210,"D",1,50.000,6.12,306.00,1,"1","12345678000199","POSTO EXEMPLO","12345678901","JOSE DA SILVA",202601`

**Envio:**
- Todos os arquivos do mês vão em **um único `.zip`** com nome fixo: `MMM` + `AAAA` + `MM` + tipo + unidade, ex. `002202604C0101.zip` (município 002, 2026, abril, **C**âmara, órgão 01 unidade 01). Tipos: `P` Prefeitura, `C` Câmara, `I` Administração Indireta, `O` Orçamento.
- O envio é pela internet, no **SIMWEB**, com login e senha do gestor cadastrado no TCE (cadastro por peticionamento eletrônico).
- **Prazo: até o dia 30 do mês seguinte** (Art. 42 da Constituição do Estado e Instrução Normativa vigente).
- O TCE fornece o **PGI (Programa Gerador de Informações)**, que testa os arquivos antes do envio: nome, número de campos, separadores, tamanho, tipo e campos obrigatórios. Gera o ofício de entrega. O SIMWEB depois confere o conteúdo e dá o Recibo ou o Relatório de Ocorrência.
- Depois de 31 de janeiro do ano seguinte o TCE não aceita mais alterações que mudem dados orçamentários, financeiros ou patrimoniais.

**Para o sistema (corrigido em 02/12/2026):** o `.zip` oficial leva **todos** os arquivos do mês, com a contabilidade e o ofício, e o PGI confere somatórios de receita e despesa. Por isso o FROTTA entrega os `.VCL` da frota a quem monta a remessa. Se o TCE aceita remessa só da frota: **não confirmado** (perguntas em `plano-de-desenvolvimento.md`, 6.1). Todo arquivo gerado deve passar no PGI antes da primeira entrega real.

## PGI: fica dentro do SimWeb (correção)

O PGI **não é um programa para baixar**. O manual (item 4.1.2.2) diz que ele é o item "PGI" do menu do portal **SimWeb**: o usuário sobe o `.zip`, o PGI roda os testes e, se aprovar, gera o ofício; se reprovar, mostra o relatório de erro. Só dá para usar com o login do gestor da prefeitura.
- Para construir e testar o exportador **não precisamos do PGI**: ele confere nome do arquivo, número de campos, separadores, tamanho, tipo e campo obrigatório vazio. O sistema faz essas mesmas conferências (seção "Validador próprio" abaixo).
- O PGI só entra no teste final, no piloto, com o login de uma prefeitura.

### Validador próprio

O exportador confere, antes de gerar o `.zip`, o mesmo que o PGI (manual, item 4.1.2.2 e 4.5): nome do arquivo (`2 letras + AAAAMM + .VCL`); número de campos de cada linha; vírgula como separador; texto entre aspas; tamanho exato ou máximo de cada campo; campos de opção com valor da lista; campos não nulos preenchidos; ASCII sem acento. Depois confere as regras entre tabelas (seção "Campos por tabela"). Cada erro aparece em português claro, com o veículo e a linha.

## API de dados abertos do SIM (dados reais do TCE-CE)

O TCE-CE publica os dados enviados pelas prefeituras, **sem login**: `https://api-dados-abertos.tce.ce.gov.br/sim/` (documentação Swagger no mesmo endereço; especificação em `/sim/openapi_prod.yaml`). Testei em 02/12/2026 e funcionou.

- Parâmetros: `codigo_municipio` (3 dígitos, tabela do TCE), `exercicio_orcamento` (ex.: 202600), `data_referencia_doc` (AAAAMM), `$count` (máx. 1000) e `$start_index` para paginar.
- Tem as 7 tabelas de frota: `veiculos_municipais`, `veiculos_locados`, `veiculos_cedidos_terceiros`, `destinacao_veiculos`, `baixa_destinacao_veiculos`, `controle_abastecimento_veiculos`, `controle_manutencao_veiculos`. Também `orgaos`, `unidades_orcamentarias`, `unidades_gestoras`, `municipios`.
- O TCE **mascara** RENAVAM, CPF, e-mail, telefone e endereço. Dá para ver o volume e os padrões, mas não ligar um abastecimento a um veículo.
- Aviso do TCE (segundo terceiros, não confirmado): a API pode aceitar só acessos de IP brasileiro.

**Para que serve no projeto:**
1. **Importar Órgãos e Unidades Orçamentárias de qualquer município** (`orgaos`, `unidades_orcamentarias`), sem a prefeitura precisar mandar planilha. Testado com Sobral (código 162, exercício 202600).
2. **Dados de teste reais** para o exportador e o validador.
3. **Preço de referência dos combustíveis** a partir do que as prefeituras do Ceará realmente pagam, município por município e mês a mês.
4. **Respostas a dúvidas do manual** olhando como as prefeituras já enviam (ver abaixo).

### Panorama real dos abastecimentos (outubro/2025, todo o Ceará)

Baixei a tabela 994 de **184 municípios** (referência 202510): **183 enviaram dados**, somando **140.254 abastecimentos**. Isso mostra que quase toda prefeitura do Ceará já manda esses arquivos hoje, com algum sistema ou planilha.

| Forma de pagamento (campo 15) | Parte dos abastecimentos |
|---|---|
| 1 – Autorização para faturamento mensal | **64%** |
| 2 – Cartão combustível | 34% |
| 3 – Cartão corporativo | 1,6% |
| 4 – Suprimento de fundos | 0,7% |

**Conclusão:** a maioria compra direto do posto, por autorização. É o modo em que o FROTTA mais se diferencia (aplica as travas que só o cartão tinha). Os dois modos continuam necessários.

Preço por litro (só abastecimentos em litros):

| Combustível | Mediana no estado | Faixa da mediana entre municípios | Litros por abastecimento (mediana / 95%) |
|---|---|---|---|
| Gasolina (G) | R$ 6,61 | R$ 5,43 a R$ 7,86 (180 municípios) | 31 L / 50 L |
| Diesel (D) | R$ 6,59 | R$ 5,50 a R$ 7,99 (177 municípios) | 74 L / 200 L |
| Etanol (E) | R$ 5,39 | só 7 municípios, poucos dados | 36 L / 105 L |

Dentro de um mesmo município o preço quase não muda (a prefeitura costuma ter preço fixo em contrato): 95% dos abastecimentos de gasolina ficam até 2,5% acima da mediana do município, e 99% até 6,6%. Entre municípios a diferença é grande (±19% da mediana do estado). Isso define as margens padrão dos alertas de preço (ver `docs/requisitos.md`).

Limite: um único mês, e o TCE mascara o RENAVAM, então não deu para calcular consumo por veículo nem intervalo entre abastecimentos.

### Mês da tabela 995: resolvido com dados reais

Analisei os 614 registros de manutenção de Sobral enviados em 2025-06, 2025-10 e 2025-11:
- **614 de 614** têm a data de referência igual ao **mês da ordem de serviço**.
- Só **345 de 614** coincidem com o mês do empenho.
- Em **613 de 614** o empenho foi emitido **antes** da OS (confirma a regra do bloqueio "OS com data anterior ao empenho").

**Decisão:** a 995 sai no **mês da OS**. Limite da conclusão: só olhei um município (Sobral).

## Tabelas de apoio (não geradas por nós)

As tabelas **103 Órgãos** (`OR2026.BAS`) e **104 Unidades Orçamentárias** (`UO2026.BAS`) são enviadas pelo Prefeito junto com o orçamento. O sistema de frota **importa** esses dois cadastros do município; não os gera.
- Órgão: código (2 posições), nome, CNPJ, tipo de unidade administrativa.
- Unidade orçamentária: código do órgão (2), código da unidade (até 4), nome (até 80), tipo de administração (`D` direta, `I` indireta).
- A tabela de municípios (código de 3 posições) está em `docs/dados/municipios-tce-ce.csv` (184 municípios, extraída do manual).

## Visão geral

| Tabela | Nome | Arquivo | Quando enviar |
|---|---|---|---|
| 989 | Veículos Municipais | `VM2026MM.VCL` | Quando o veículo entra (compra, locação, cessão) e quando muda dado do CRLV (por requerimento) |
| 990 | Veículos Locados | `VL2026MM.VCL` | Ao celebrar contrato de locação (inclui **transporte escolar** terceirizado) |
| 991 | Veículos Cedidos por Terceiros | `VC2026MM.VCL` | Ao firmar termo de cessão com outro ente ou particular |
| 992 | Destinação de Veículos | `DV2026MM.VCL` | **Todo janeiro** (todos os veículos, com odômetro de 31/12) + a cada nova destinação |
| 993 | Baixa na Destinação | `BV2026MM.VCL` | Sempre que a destinação muda ou termina |
| 994 | Controle de Abastecimento | `CV2026MM.VCL` | **Todo mês**, todos os abastecimentos |
| 995 | Controle de Manutenção | `CM2026MM.VCL` | No mês da ordem de serviço |

Quem responde: Prefeito (veículos do Executivo) ou Presidente da Câmara (veículos do Legislativo). **O sistema precisa separar Prefeitura e Câmara.**

Os campos marcados (*) no manual só podem ser corrigidos depois por **requerimento** ao TCE. O sistema deve avisar o usuário antes de exportar uma mudança nesses campos.

## Campos por tabela

Todas começam com: 1. Tipo do Documento (o número da tabela) · 2. Código do Município (3 posições, tabela do item 5.4.1). Todas terminam com **Data de Referência da Documentação** (AAAAMM).

### 989 – Veículos Municipais (22 campos)
3 RENAVAM (11) · 4 Placa* (7, "ABC1234" ou "ABC1B34") · 5 Chassi/VIN (17) · 6 Tipo doc. proprietário* (1=CNPJ, 2=CPF) · 7 Doc. proprietário* (até 25) · 8 Nome proprietário* (até 60) · 9 Cidade emplacamento* (até 20) · 10 UF emplacamento* (2) · 11 Ano fabricação (4) · 12 Ano modelo (4) · 13 Marca (até 20) · 14 Modelo/Versão (até 30) · 15 Cor* (até 15) · 16 Combustível (G, E, D, F=flex, N=gasolina+GNV, T=etanol+GNV, L=elétrico, H=híbrido) · 17 Tipo de veículo (A automóvel, B caminhonete, C utilitário, D moto, E quadriciclo, F caminhão, G trator, H reboque, I ônibus/micro, Z outros) · 18 Vinculação (P próprio, L locado, C cedido) · 19 Nº tombo patrimonial (20; só próprio, igual à Tabela 980 de bens) · 20 Situação (1 em uso, 2 cedido p/ terceiros, 3 ocioso, 4 sucata, 5 alienado, 6 devolvido ao locador, 7 devolvido ao cedente) · 21 Odômetro no cadastro (6) · 22 Data ref.

Regras:
- Campos 3 a 16 **exatamente como no CRLV**. Em locado, o proprietário é o do CRLV, não a locadora.
- Um veículo só pode ser cadastrado **uma vez por município**. Se voltar, só nova destinação (992).
- "C" (cedido) só quando o cedente é de outro ente ou particular. Cessão dentro do município = "P" + destinação.
- Situação 1, 3 ou 4 exige registro na 992. A situação é atualizada pelo próprio SIM a partir de 992/993: **não enviar alteração do campo 20 por requerimento**.

### 990 – Veículos Locados (15 campos)
3 CPF do gestor que celebrou o contrato · 4 Nº contrato (até 15, igual à Tabela Contratos) · 5 Data do contrato · 6 RENAVAM · 7–9 Locador (tipo doc*, doc, nome) · 10 Forma de cobrança (1 km, 2 mês, 3 quinzena, 4 semana, 5 dia, 6 hora) · 11 Custo unitário* (10+2 decimais) · 12 Inclui manutenção (0/1) · 13 Inclui motorista (0/1) · 14 Inclui combustível (0/1) · 15 Data ref.

Regras: o veículo também vai na 989 com vinculação "L". Transporte escolar sem custo individual por rota: usar custo médio mensal por veículo.

### 991 – Veículos Cedidos por Terceiros (12 campos)
3 Nº termo de cessão · 4 Data do termo · 5 RENAVAM · 6 Município cedente (vazio se não for município do CE) · 7 Início vigência · 8 Fim previsto* · 9–10 CPF e nome do responsável cessionário · 11 Objeto (até 255) · 12 Data ref.

### 992 – Destinação de Veículos (10 campos)
3 Exercício (AAAA00) · 4 Órgão (2) · 5 Unidade orçamentária (até 4) · 6 Data de inclusão na UO · 7 RENAVAM · 8 Odômetro na inclusão · 9 Finalidade (1 transporte escolar, 2 pacientes, 3 servidores, 4 guarda municipal, 5 autarquia de trânsito, 6 trabalho pesado, 7 coleta de resíduos, 8 garagem/ocioso, 9 pátio/sucata, 0 outras) · 10 Data ref.

Regras:
- Em uso: finalidade 0 a 7. Ocioso: **8**. Sucata: **9**.
- Pode ter mais de uma destinação ao mesmo tempo, em UOs diferentes, se mais de uma UO paga o veículo.
- Veículo em manutenção continua "em uso". Troca curta dentro da mesma UO não precisa registrar.
- **Todo janeiro reenviar todos**, com odômetro de 31/12 do ano anterior.

### 993 – Baixa na Destinação (11 campos)
3–7 iguais à 992 (exercício, órgão, UO, data inclusão, RENAVAM) · 8 Data da baixa · 9 Motivo (1 fim da locação, 2 mudança de UO, 3 mudança de finalidade, 4 fim da cessão, 5 alienação, 6 cessão a terceiros) · 10 Odômetro na baixa · 11 Data ref.

Regras: motivo 2 ou 3 exige nova 992. Motivos 1, 4, 5, 6 mudam a situação na 989 automaticamente (6, 7, 5, 2). Enviar mesmo se a baixa for em 31/12.

### 994 – Controle de Abastecimento (21 campos) — **mensal**
3–7 iguais à 992 (exercício, órgão, UO, data inclusão na UO, RENAVAM) · 8 Data do abastecimento · 9 Odômetro · 10 Combustível (G, E, D, N=GNV, L=elétrico) · 11 Unidade (1 litro, 2 m³, 3 kWh) · 12 Quantidade (10+**3** decimais) · 13 Preço unitário (10+2) · 14 Valor total (10+2) · 15 Pagamento (1 autorização p/ faturamento mensal, 2 cartão combustível, 3 cartão corporativo, 4 suprimento de fundos) · 16–18 Fornecedor (tipo doc*, doc*, nome*) · 19–20 CPF e nome do servidor que abasteceu · 21 Data ref.

Regras:
- Órgão e UO **iguais** aos da destinação (992) do veículo.
- **Proibido** dois abastecimentos no mesmo dia, mesmo veículo, mesmo odômetro.
- Odômetro quebrado: **nunca estimar**. Informar o que o mostrador marca e consertar já. O servidor dos campos 19–20 responde por dado falso.
- Pagando com cartão combustível, o fornecedor (17–18) é a **administradora do cartão**, não o posto.
- Servidor (19–20): de preferência quem abasteceu; senão, o responsável pela frota.

### 995 – Controle de Manutenção (20 campos)
3–7 iguais à 992 · 8 Nº da OS (até 10) · 9 Data da OS · 10 Odômetro na data · 11–13 Prestador (tipo doc*, doc*, nome*) · 14 Valor total (10+2) · 15 Descrição do serviço (até 255) · 16 Data da nota de empenho · 17 Nº da nota de empenho (até 8) · 18–19 CPF e nome do servidor responsável · 21 Data ref.

> O manual numera o último campo como "21", mas a tabela tem **20 campos**: contei as especificações (tipo, município, exercício, órgão, UO, data de inclusão, RENAVAM, OS, data, odômetro, tipo doc., doc., nome, valor, descrição, data do empenho, nº do empenho, CPF, nome do servidor, data de referência). O "21" é erro de numeração do manual. O arquivo tem 20 campos, com a data de referência por último.

Regras: um registro por OS e por veículo. Se um empenho cobre várias OS ou veículos, repetir os dados do empenho em cada registro.

**Mês de envio — o manual se contradiz:** o item (a) diz "no mês da emissão do **empenho**" e o item (d.1) diz "no mês em que foi emitida a **ordem de serviço**". Sem resposta oficial, o sistema deve **gerar a 995 pelo mês da OS** (e permitir mudar a regra por configuração) e a dúvida deve ser enviada ao TCE-CE. Como a OS precisa ter empenho anterior à data (regra de bloqueio), os dois meses costumam ser o mesmo ou vizinhos.

## O que isso muda no sistema

1. **Cadastro de veículo = espelho do CRLV.** Campos e listas de valores exatamente como na 989. Placa nos dois formatos.
2. **Estrutura orçamentária da prefeitura:** exercício, órgão e unidade orçamentária (iguais à Tabela Órgãos do SIM). Cada veículo pertence a uma ou mais UOs.
3. **Ciclo de vida do veículo:** destinação, troca de UO, troca de finalidade, baixa. É uma linha do tempo por veículo, não um campo "secretaria".
4. **Contratos de locação e termos de cessão** como cadastros próprios, ligados ao veículo.
5. **Abastecimento com as travas do TCE:** odômetro nunca menor que o anterior; bloqueio de dois no mesmo dia com mesmo odômetro; quantidade com 3 casas decimais; forma de pagamento; servidor responsável com CPF.
6. **OS de manutenção com nota de empenho** (data e número).
7. **Separação Prefeitura × Câmara**, cada uma com seu responsável pelo envio.
8. **Exportador SIM:** gera os 7 arquivos `.VCL` do mês, com validação antes de exportar (mostra o que vai dar erro no TCE).
9. **Rotina de janeiro:** botão que gera a 992 de todos os veículos com odômetro de 31/12.
10. **Aviso de campo que exige requerimento** antes de alterar placa, proprietário, cor, fornecedor etc.
11. **Transporte escolar** já tem lugar oficial: finalidade 1 na 992 e contrato na 990. Isso reforça a ideia de um módulo de transporte escolar.
12. **Finalidade "Transporte de Pacientes"** (código 2) também existe no TCE: um módulo de TFD tem respaldo direto.

## Pendências

- [x] Formato do arquivo, zip e prazo: lido (seção "Formato físico do arquivo e envio").
- [x] Códigos de município e layout de Órgãos/UO: lidos (`docs/dados/municipios-tce-ce.csv`).
- [x] Validador do TCE: é o **PGI, dentro do SimWeb** (não há o que baixar). Teste final só no piloto, com login de prefeitura. Até lá, validador próprio.
- [x] Campo 20 da 995: não falta campo nenhum; o "21" é erro de numeração do manual.
- [x] Mês de envio da 995: **mês da OS** (614 de 614 registros reais de Sobral).
- [ ] Tanque próprio de combustível: o manual **não trata** disso na 994. Perguntar ao TCE-CE como informar fornecedor e preço quando o combustível sai do tanque da prefeitura (provavelmente o fornecedor é quem vendeu o combustível ao tanque).
- [ ] Conferir no PDF os tipos (texto/número) e tamanhos de cada campo, porque a extração embaralhou as colunas. (A especificação OpenAPI em `/sim/openapi_prod.yaml` traz o tipo de cada campo e pode ajudar a conferir.)
- [ ] Rodar um arquivo gerado por nós no PGI (SimWeb) antes de vender: precisa do login de uma prefeitura.
