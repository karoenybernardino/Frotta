# Etapa 4b: anexos, selo de evidência e ficha do lançamento

**Objetivo:** cada abastecimento tem a sua ficha, com as provas anexadas, o selo de evidência, o comprovante em PDF, o histórico e o cancelamento com motivo.

**Base:** quadro T41 (comprovantes); `docs/requisitos.md`, RF07 (selo de evidência); parte 4a.

## Decisões

| Assunto | Decisão |
|---|---|
| Dono do anexo | Novo tipo `abastecimento`. Categorias: cupom ou nota fiscal, foto do hodômetro, foto da bomba, outro. Fotos só JPG ou PNG; nota, também PDF; até 10 MB |
| Quem anexa | Só o gestor geral, e só em lançamento não cancelado (banco: `app.pode_anexar`). Quem lê o veículo lê os anexos (`app.pode_ver_anexo`) |
| Selo | Cinco provas: QR, GPS, hodômetro, bomba, nota. No web contam as três anexadas; QR e GPS aparecem como "vem com o app" até a etapa 8. O selo mostra "N de 5 provas" e a lista, sempre em texto |
| Provas por lançamento | Visão `abastecimento_provas` (`security_invoker`): uma consulta por mês, sem laço |
| Comprovante | PDF no papel timbrado pelo gerador da 2e (`FICHAS.abastecimento`), com o CPF mostrado só nos três dígitos do meio |
| Cancelar | Pela função da 4a, com motivo de 10 letras ou mais. Já enviado ao SIM só por requerimento |
| Histórico | A trilha de `abastecimentos` (CPF e nome fora dela) aparece na ficha |

## Diferenças dos quadros

- O quadro envia os comprovantes dentro do formulário. Aqui a foto entra na ficha, depois de salvar: o lançamento precisa existir para ter dono. A lista do mês leva à ficha pela data.
- Envio com barra de progresso, pausa e retomada (quadro) é do componente `EnvioArquivo` já existente, sem mudança.

## Tarefas

1. Migration `20261217200000_abastecimento_anexos.sql` e `supabase/tests/abastecimento_anexos.test.sql`.
2. `CATEGORIAS.abastecimento`, `evidencia.ts` e `SeloEvidencia`; `FICHAS.abastecimento`; rótulos da trilha.
3. Página `/abastecimentos/[id]`; coluna "Provas" e link na lista.
4. Playwright: anexa, vê o selo, cancela e lança de novo.

## Pronto quando

- [ ] pgTAP: gestor anexa; responsável lê e não anexa; outra secretaria e outra entidade não veem; cancelado não recebe anexo.
- [ ] Vitest: o selo conta só as provas anexadas.
- [ ] Playwright no CI: anexa a foto da bomba, o selo vira "1 de 5 provas", cancela e lança de novo.
