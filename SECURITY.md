# Segurança

O FROTTA guarda dados de prefeituras e de servidores (CPF, CNH) e prova quem lançou cada dado enviado ao TCE. Segurança aqui não é opcional. Requisito de origem: RF12 em `docs/requisitos.md`.

## 01 Princípios

1. **Quem fez, o quê, quando:** toda alteração tem autor, data e valor antes e depois.
2. **Cada entidade só vê o que é dela:** Prefeitura, Câmara e consórcio são isolados.
3. **Menor acesso possível:** cada perfil vê só o que precisa.
4. **Nada de segredo no navegador.**

## 02 Autenticação

- Login com **código de acesso** e senha (decisão de 11/12/2026). O código tem 3 letras da entidade e 4 números sorteados (ex.: SVE-4821), é gerado pelo sistema, único, não muda e não é reaproveitado. CPF e e-mail não servem para entrar; ainda não há envio de e-mail: quem esqueceu o código ou a senha fala com o administrador da entidade, que informa o código e gera uma senha provisória. A resposta na tela é a mesma exista ou não o cadastro. O código não é segredo: quem protege é a senha, o bloqueio e o segundo fator. Segundo fator (código no celular) obrigatório para gestor geral, administrador, controle interno e equipe FROTTA; opcional para os demais.
- Bloqueio temporário após tentativas erradas. Recuperação de senha por canal verificado.
- Sessões com expiração. O app do motorista guarda a sessão de forma segura no aparelho.

## 03 Autorização

- **RLS ligado em todas as tabelas de negócio**, por `entidade_id` e, quando houver, por secretaria (`unidade_id`) conforme o perfil. Testado no banco (`supabase/tests`).
- **Segregação de funções** bloqueada no servidor, não só na tela: guarda não é condutor; quem autoriza não confere a nota; motorista não autoriza o próprio abastecimento.
- Perfil de controle interno e prefeito: só leitura, sem permissão de escrita no banco.
- Posto e oficina: acesso só aos próprios registros.

## 04 Trilha de auditoria

- Tabela de auditoria **só de inserção**: ninguém tem `UPDATE` nem `DELETE`.
- Gravada por gatilho na mesma transação do lançamento, para não haver lançamento sem registro.
- Guarda: usuário, ação, data e hora, IP, valor antes e depois.
- Correção de dado já enviado ao SIM cria novo registro ligado ao original.
- Retenção mínima de 5 anos.

## 05 Dados pessoais (LGPD)

- CPF e CNH mascarados para quem não precisa ver. Registro de quem consultou dado pessoal.
- Portal público e API: sem dados pessoais de condutores.
- Transporte escolar: só os dados do aluno que forem necessários.
- **Localização do motorista:** Há duas coletas: no posto, uma leitura única que não é guardada como posição; na viagem, entre a saída e o retorno, a posição é gravada a cada 20 segundos, no máximo, e apagada em 90 dias (decisão 0008). Consta na política de privacidade (`/privacidade`); falta a revisão de LGPD antes do piloto.
- **Registros de acesso:** quem entrou, quando e de qual IP, por no mínimo 6 meses (Marco Civil, art. 15). Ficam na trilha, que ninguém altera nem apaga.
- **Incidentes:** passo a passo em `docs/lgpd/incidentes.md`.
- Atendimento a pedido do titular e política de privacidade publicada.

## 06 Segredos e configuração

- Chaves em variáveis de ambiente, nunca no repositório. `.env*` no `.gitignore`.
- A chave de serviço do Supabase só no servidor.
- Dependências conferidas contra vulnerabilidades conhecidas no CI.

## 07 Entrada de dados e arquivos

- Todo dado é validado no servidor com Zod, mesmo já validado na tela.
- Envio de arquivos: tipo e tamanho conferidos no servidor, nome de arquivo recriado, armazenamento privado com link temporário. Não confiar na extensão.
- Importação de relatório de cartão: lida como dados, nunca executada.
- Mensagens de erro ao usuário não mostram detalhes internos.

## 08 Cópia de segurança e continuidade

- **Hoje não há backup diário:** o plano gratuito não oferece. Antes do piloto, contratar plano com backup diário e ensaiar a restauração nele. Por enquanto o ensaio de restauração roda só no banco descartável do CI.
- Plano de resposta a incidente e aviso ao cliente e à ANPD quando a lei exigir.

## 09 Portabilidade

Ao fim do contrato, entrega de todo o histórico em CSV, JSON e PDF com termo de entrega (RF14).

## 10 Lista de verificação antes de publicar

- [ ] RLS testado: uma entidade não lê dados de outra.
- [ ] Ninguém consegue alterar ou apagar a trilha de auditoria.
- [ ] Segundo fator ativo para os perfis obrigatórios.
- [ ] Nenhuma chave no código nem no navegador.
- [ ] Envio de arquivos validado no servidor.
- [ ] Backup restaurado em teste.
- [ ] Revisão de LGPD feita (inclui GPS).
