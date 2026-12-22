# Etapa 7c: correções da revisão jurídica

Origem: revisão feita por IA em 22/12/2026, sem assinatura de advogado. Um PR por parte, nesta ordem, com aprovação entre elas.

| Parte | Assunto | Situação |
|---|---|---|
| A | Posição do motorista | neste PR |
| B | Pacientes e alunos | a fazer |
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
