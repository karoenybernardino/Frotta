# Etapa 7c: correções da revisão jurídica

Origem: revisão feita por IA em 22/12/2026, sem assinatura de advogado. Um PR por parte, nesta ordem, com aprovação entre elas.

| Parte | Assunto | Situação |
|---|---|---|
| A | Posição do motorista | PR 53 |
| B | Pacientes e alunos | neste PR |
| C | Política de privacidade | a fazer |
| D | Ajustes (portal, assinatura, nota, titular, recurso LAI, acessibilidade, acessos) | a fazer |
| E | Documentos | a fazer |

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
