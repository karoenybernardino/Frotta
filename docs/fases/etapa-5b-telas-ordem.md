# Etapa 5b: telas da ordem de serviço (T50 e T51), ficha, anexos e histórico

**Objetivo:** a pessoa lista, abre, confere, conclui e cancela ordens de serviço pela tela, com anexos, comprovante em PDF e histórico, e vê as ordens na ficha do veículo.

**Base:** quadros T50 (lista) e T51 (ordem); `docs/requisitos.md` (RF08); parte 5a (banco e regras).

## Decisões

| Assunto | Decisão |
|---|---|
| Rotas | `/ordens-servico` (lista do mês), `/ordens-servico/nova` e `/ordens-servico/[id]` (ficha). Menu: Manutenção › Ordens de serviço |
| Lista (T50) | Mês, busca por número ou placa, abas Todas, Com trava, Abertas. Colunas: ordem, data, placas, serviço, oficina, valor, empenho, conferência. Conferência vem do `cruzar` do SIM sobre o mês, como na lista de abastecimentos. Quem não lê fornecedores vê a oficina em branco (RLS) |
| Nova ordem (T51) | O quadro digita documento e nome da oficina. Aqui a oficina é escolhida entre os fornecedores do tipo oficina (documento e nome vêm do cadastro: campos 11 a 13 da 995). O hodômetro menor que a última leitura é trava (o quadro só avisa): o banco já bloqueia. A conferência mostra as travas em texto, mas quem decide é o banco |
| Vários veículos | A ordem nasce com um veículo. Na ficha, "Acrescentar veículo" repete empenho e oficina em cada registro 995. Retirar veículo e cancelar a ordem pedem motivo de 10 letras ou mais |
| Ficha | Dados, veículos com valor, total, conferência do SIM por veículo, concluir com data, cancelar, anexos (nota fiscal, nota de empenho, orçamento, outro), comprovante em PDF no timbrado e histórico |
| Anexos | Dono `ordem_servico`. Só o gestor geral anexa, em ordem não cancelada (banco: `app.pode_anexar`) |
| Comprovante | `FICHAS.ordem_servico`: CPF só com os três dígitos do meio |
| Ficha do veículo | A aba Manutenções lista as ordens do veículo, com link para a ficha |
| Fora desta parte | Solicitação (T52), cotação, vistoria, peças, plano preventivo e pneus (etapas 8 e 9); alerta de antieconomicidade (9a) |

## Tarefas

1. `CATEGORIAS.ordem_servico`, `FICHAS.ordem_servico`, rótulos da trilha, menu.
2. Páginas `/ordens-servico`, `/nova` e `/[id]`; aba Manutenções do veículo.
3. Playwright: abre a ordem, empenho um dia depois e hodômetro menor são recusados, acrescenta veículo, anexa, conclui e cancela.

## Pronto quando

- [ ] Playwright no CI: o fluxo acima passa, com axe nos temas claro e escuro.
- [ ] Vitest do menu e do comprovante.
- [ ] A 995 sai no `.zip` de `/veiculos/sim` com a ordem do mês.
