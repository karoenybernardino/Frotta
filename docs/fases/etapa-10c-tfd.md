# Etapa 10c: viagens TFD (T73)

Base: `docs/requisitos.md` (RF16), quadro `t73`.

## Portão aberto

O plano exige revisão jurídica antes da 10c (dado de saúde). Em 21/12/2026 a usuária mandou seguir. **Nenhum paciente real entra antes da revisão** e do relatório de impacto (`docs/lgpd/tfd.md`).

## Decisões

1. Módulo `escolar_pacientes`; quem escreve e lê códigos: gestor geral e responsável de transporte da unidade. Controle interno vê viagens e contagens.
2. Paciente é só o código interno da Secretaria (até 10 caracteres: CPF e cartão SUS não cabem). Sem nome, doença ou exame, como sugere a seção 4 do pacote LGPD.
3. Acompanhante é só quantidade.
4. Pacientes mais acompanhantes cabem em lugares menos um (motorista).
5. Cancelar apaga os códigos. Para corrigir, cancela e agenda de novo.

## Diferenças para o quadro

- Ganha hora e unidade de saúde (exigidas pelo RF16) e a ação Cancelar.
- Destino é texto, com sugestão dos já usados.
- "Pacientes" é a lista de códigos, um por linha, em vez de um número.
- Sem condutor: o RF16 não pede.
