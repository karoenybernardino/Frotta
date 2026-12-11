# Estilo de código

Regras para manter o código legível e igual em todo o projeto.

## 01 Idioma

- **Interface, mensagens e documentos:** português do Brasil.
- **Código** (variáveis, funções, tabelas, colunas): português sem acento, como no LicCONT, com os termos do manual do SIM sem tradução (decisão de 02/12/2026, para reaproveitar o LicCONT). Termos técnicos de biblioteca ficam em inglês.

| Português | Código |
|---|---|
| veículo | `veiculo` |
| abastecimento | `abastecimento` |
| manutenção, ordem de serviço | `manutencao`, `ordem_servico` |
| condutor, motorista | `condutor` |
| destinação, baixa | `destinacao`, `baixa` |
| secretaria, unidade orçamentária | `unidade` |
| entidade (Prefeitura, Câmara, consórcio) | `entidade` |
| hodômetro, horímetro | `odometro`, `horimetro` |
| fornecedor (posto, oficina) | `fornecedor` |
| empenho | `empenho` |
| trilha de auditoria | `auditoria` |

## 02 TypeScript

- Modo estrito ligado. Sem `any`; se for inevitável, comentário de uma linha com o motivo.
- Tipos dos dados vêm dos esquemas Zod (`z.infer`), não digitados à mão.
- Dinheiro e litros: nunca em ponto flutuante solto. Valores em centavos (inteiro) ou decimal exato; formate só na tela.
- Datas do SIM (abastecimento, OS, baixa) são `date` em horário de Fortaleza. Instantes ficam em UTC. Datas do SIM são `AAAAMMDD`, geradas só em `src/lib/sim`.

## 03 Nomes e arquivos

- Componentes: `PascalCase` (`FormularioAbastecimento`). Funções e variáveis: `camelCase`. Constantes: `UPPER_SNAKE_CASE`. Tabelas e colunas do banco: `snake_case`.
- Um componente por arquivo. Nome do arquivo igual ao do componente.
- Componentes funcionais e pequenos. Se passa de uns 150 linhas, divida.
- Nomes que dizem o que é: `ultimoOdometro`, não `uo`.

## 04 Regras de negócio

- Travas e alertas ficam em funções puras, com um teste cada, em `src/features/<módulo>/regras`. A tela só chama a função e mostra o resultado.
- Cada regra tem um código e uma mensagem em português simples (por exemplo `ODOMETRO_MENOR`). A mensagem diz o que houve e como corrigir.
- Limites configuráveis (intervalo mínimo, margem de preço) vêm da configuração da entidade, nunca fixos no código.

## 05 Banco de dados

- Toda mudança de estrutura é uma migration nova. Nunca edite uma migration já aplicada.
- Toda tabela de negócio tem `entidade_id`, RLS ligado, índice nas chaves estrangeiras, `criado_em`, `criado_por`.
- Nada de consulta dentro de laço (ver `ARCHITECTURE.md`, seção 06).

## 06 Interface

- Só tokens do `DESIGN_SYSTEM.md`. Sem cor, fonte ou espaçamento solto.
- Todo componente funciona nos modos claro e escuro e tem estado de foco, carregando, erro e vazio.
- Acessível: HTML semântico, rótulo em todo campo, foco visível, nada que dependa só da cor.

## 07 Comentários e commits

- Comente só o porquê que o código não mostra, em uma linha.
- Atalho com limite conhecido: `shortcut: <limite>, <quando trocar>`.
- Commits curtos e no imperativo, um assunto por commit.

## 08 Formatação

- Prettier e ESLint do projeto são a regra final. Rode `npm run lint` antes de entregar.
