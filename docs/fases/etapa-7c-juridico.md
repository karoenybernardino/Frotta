# Etapa 7c: correções da revisão jurídica

Origem: revisão feita por IA em 22/12/2026, sem assinatura de advogado. Um PR por parte, nesta ordem, com aprovação entre elas.

| Parte | Assunto | Situação |
|---|---|---|
| A | Posição do motorista | no `main` (PR 53) |
| B | Pacientes e alunos | no `main` (PR 54) |
| C | Política de privacidade | no `main` (PR 55) |
| D | Ajustes (portal, assinatura, nota, titular, recurso LAI, acessibilidade, acessos) | no `main` (PR 56) |
| E | Documentos | neste PR |

O site público e o gerador (antes chamados de 7c no plano) continuam pendentes e passam para depois destas correções.

## Parte A

- Banco: posição com hora anterior à saída da viagem aberta é recusada em definitivo.
- App: fila por pessoa e viagem, apagada sem viagem, ao chegar na tela de entrada (saída, queda por inatividade, outra pessoa) e quando o servidor avisa que a viagem acabou.
- Limpeza de 90 dias agendada por `pg_cron`, com registro de cada execução e alerta no painel da equipe (48 horas).

Limites:

- Quem cai por inatividade e entra de novo perde as posições ainda não enviadas (no máximo 100).
- Aparelho com o relógio atrasado perde as primeiras posições da viagem.
- Se o aparelho for desligado logo após o retorno, a fila só é apagada no próximo acesso ao FROTTA.

## Parte B

- Pedido de veículo pergunta se é paciente ou acompanhante; se sim, o banco recusa nomes.
- Alunos: a entidade define o fim do ano letivo; a rotina diária apaga os nomes depois dele. Aviso 15 dias antes no Início e em Alunos por rota.
- Pacientes: a rotina apaga os códigos dos meses entregues no fechamento.
- `escolar_pacientes` só liga com as quatro confirmações registradas pela equipe (administrador ou implantação).

### Outros lugares onde nome de paciente ou aluno ainda pode entrar

| Onde | Situação |
|---|---|
| Campos livres do pedido (finalidade, percurso, quem recebe, carga, justificativa) | Vão para trilha, telas e PDF; só há o aviso |
| Justificativa de autorização, motivo de recusa e de cancelamento | Idem |
| Reservas: motivo e destino; escala, mapa e garagem mostram o que vem do pedido | Aviso só nas reservas e no pedido |
| Ocorrência do motorista | Aviso |
| Anexos (pedido de veículo, ocorrência, viagem) | Arquivo não é inspecionado |
| Chamados de suporte, mensagens e anexos | Sem aviso |
| Caixa de entrada e assinaturas | Mostram o título e o PDF do pedido |
| Exportações e relatórios | Levam os campos livres; não levam `nomes`, códigos nem alunos |
| Pedidos antigos de ambulância com nomes | Não são alterados; conferir antes do uso real |

Limites: aluno matriculado para o ano seguinte antes da data de fim também é apagado; entidade que não registra a entrega no fechamento não tem os códigos apagados.

## Parte C

- `/privacidade` e `/privacidade/{cnpj}`, sem login. Dados da empresa em `FROTTA_RAZAO_SOCIAL`, `FROTTA_CNPJ` e `FROTTA_EMAIL_PRIVACIDADE` (vazios até a usuária informar).
- Encarregado em Administração, LGPD (só o administrador da entidade edita).
- Ciência por usuário e versão, pedida só quando a política está completa; aviso de localização no `/m` antes de a posição ser enviada.

### Frases do anexo que ficaram de fora

| Frase | Por quê | O que falta |
|---|---|---|
| "Fora da viagem: nada é coletado." e "Fora da viagem, não." | "Estou no posto" lê a posição mesmo sem viagem aberta | Reescrever, ou só permitir na viagem |
| "Se discordar, toque em \"Pedir revisão\". Uma pessoa vai analisar e responder." | O botão ainda não existe | Parte D: recolocar a frase |
| "Se algo importante mudar, avisaremos no sistema antes de a mudança valer." | O sistema pede ciência quando a versão muda, não avisa antes | Decidir o texto ou criar o aviso prévio |

### A confirmar

- O texto omite dados que o sistema guarda: nomes de passageiros e de quem recebe no destino, CPF do usuário do sistema.
- "Supabase em São Paulo" é o plano; conferir o projeto de produção.
- "O celular da entidade" é regra da prefeitura; o sistema não confere de quem é o aparelho.

## Parte E

- `SECURITY.md`, pacote LGPD e RIPD do GPS agora dizem que há posição gravada na viagem.
- Pacote LGPD: ciência registrada, registros de acesso por 6 meses, bases, guarda e mapa de dados.
- `docs/lgpd/incidentes.md`.

### Promessas que o sistema ainda não cumpre (nada foi alterado; a usuária decide)

| Onde | Promessa | Situação |
|---|---|---|
| Tela de login e telas de acesso | "A frota do município em dia com o TCE-CE" | Nenhum arquivo foi testado no PGI |
| `SECURITY.md` 08 | "Backup diário, com teste de restauração periódico" | O plano gratuito não tem backup; o ensaio roda só no banco descartável do CI |
| `SECURITY.md` 02 | "Recuperação de senha por canal verificado"; e-mail usado em convite e recuperação | Não há e-mail: o administrador gera senha provisória |
| `docs/requisitos.md` RF06 e `PRD.md` | App sem internet que guarda registros e fotos; três provas no abastecimento | Fila sem sinal só em parte; não há foto |
| `docs/requisitos.md` (GPS) | "não há rastreamento" | Há posição na viagem |
| `ARCHITECTURE.md` | App Expo; GPS só no abastecimento | É PWA; há posição na viagem |
| `docs/mapa-de-telas.md` T07 | Treinamento com certificado | Só perguntas e respostas |

## Parte D

- Portal: aviso de portal complementar em contratos, gastos e rodapé, com o portal oficial (cadastrado pela entidade) e o PNCP.
- Assinatura com senha: decisão 0011. Aviso ao prefeito, tipo gravado, ato por entidade.
- Nota do motorista: "Pedir revisão" em `/m`; gestor ou controle interno responde em Score de motoristas.
- Titular: cinco tipos novos; prazo de 15 dias.
- LAI: autoridade de recurso cadastrada (obrigatória para negar), aviso na resposta, registro e decisão do recurso por outra pessoa.
- Acessibilidade: símbolo e `/acessibilidade`; roteiro em `roteiro-acessibilidade.md`.
- Registros de acesso: já ficam na trilha (`auditoria`, com usuário, data e IP), sem alteração nem exclusão pela API e sem limpeza agendada. Só acrescentei o teste.

Limites: recurso de pedido sem resposta (omissão) não se registra; pedidos respondidos antes desta versão não guardam quem respondeu, então a trava do recurso não vale para eles; recurso fora dos 10 dias é registrado e marcado.
