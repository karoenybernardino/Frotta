# Etapa 10b: transporte escolar (T70 a T72)

Base: `docs/requisitos.md` (RF15), quadros `t70`, `t71`, `t72`.

## Portão aberto

O plano exige revisão jurídica antes da 10b (dados de crianças). Em 21/12/2026 a usuária mandou começar e rever depois. **Nenhum aluno real entra antes da revisão** e do relatório de impacto (`docs/lgpd/escolar.md`).

## Decisões

1. Módulo `escolar_pacientes`: desligado, o banco recusa leitura e escrita.
2. Nomes de alunos: só gestor geral e responsável de transporte da unidade da rota. Controle interno e relatórios veem só contagens.
3. Aluno: nome, série e parada. Retirar apaga a linha; a trilha registra o ato sem nome.
4. Condutor da rota: ativo, com curso de transporte escolar e CNH em dia (RF05).
5. Lugares: novo campo no cadastro do veículo; sem ele a rota não recebe aluno.
6. Custo do mês: combustível, manutenção e locação do veículo, divididos entre as rotas dele pelos km por dia. Km é o rodado no mês.
7. Fonte do recurso (próprio, FUNDEB, PNATE) e condutor são campos da rota.

## Diferenças para os quadros

- T70 ganha condutor e fonte (exigidos pelo RF15).
- T72 sem o custo do motorista: o sistema não guarda salário.
- Custo por aluno usa os alunos de hoje, mesmo em mês passado.
- Escola é texto, com sugestão das já usadas.

## Fora desta parte

10c (TFD). Excluir rota (só desativar).
