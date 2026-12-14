# Etapa 3a: órgãos, fornecedores e regras de alerta

**Objetivo:** a entidade tem a estrutura orçamentária do SIM (órgãos e unidades), os fornecedores com contrato e os limites dos alertas.

**Base:** plano de desenvolvimento, seção 4; quadros T96, T98 e T99; `docs/tce-ce-sim-frota.md`.

## Decisões

| Assunto | Decisão |
|---|---|
| Órgãos e unidades | Por exercício (`orgaos`, `unidades_orcamentarias`), separados das secretarias de permissão (`unidades`). Cada unidade orçamentária aponta para uma secretaria; a importação cria a secretaria com o nome do órgão, se não existir |
| Importar do TCE-CE | API pública, chamada só pelo servidor (`docs/decisoes/0005-api-tce.md`). Prefeitura: órgãos com código numérico, fora Legislativo (tipo `02`), reserva (`99`) e o próprio município (`AA`). Câmara: só o tipo `02` |
| Código da unidade | De 1 a 4 números, como o SIM aceita (o quadro pede 4; a API devolve `01`) |
| Quem escreve | Órgãos: administrador. Fornecedores: gestor geral. Regras: administrador e gestor geral |
| Fornecedor | CNPJ ou CPF, único por entidade. Tipo: posto, oficina ou locadora |
| Preço contratado | Por item (gasolina, etanol, diesel, GNV, energia, hora de serviço, mensalidade), não texto livre: a etapa 4 compara o preço do abastecimento |
| Aditivo | Só por função do banco: nova data depois da atual, com número e justificativa |
| Documentos | Ficha do fornecedor em PDF no timbrado, anexos (contrato, aditivo, certidão) e histórico. O gestor geral passa a enviar anexos e ler a trilha da frota |
| Regras de alerta | Uma linha por entidade com o que mudou do padrão. Os alertas em si nascem nas etapas 4 e 6 |

## Diferenças dos quadros

- Formulários em página própria, não em janela.
- Sem a coluna "Gasto em 2026" (etapa 4) e sem o botão "Portal" (etapa 8b).
- E-mail e WhatsApp aparecem desligados em Regras: o envio nasce em 6c e 9c.
- Sem a coluna "Veículos" em Órgãos até a 3d (destinação).

## Tarefas

1. Migration `20261216100000_frota_apoio.sql` e `supabase/tests/frota_apoio.test.sql`.
2. `src/lib/sim/dominios.ts`, `src/lib/frota/apoio.ts` (Zod) e `tce.ts` (resposta da API para linhas), com Vitest.
3. Anexos, documentos e histórico reaproveitáveis (`src/ui/Anexos.tsx`, `src/ui/Documentos.tsx`, `src/lib/documentos/emitir.ts`).
4. Telas `/administracao/orgaos`, `/administracao/regras`, `/fornecedores`, `/fornecedores/novo`, `/fornecedores/[id]`; menu.

## Pronto quando

- [ ] pgTAP: A não lê B; só o papel certo escreve; aditivo não volta a data.
- [ ] Vitest: regras e mapeamento da API.
- [ ] Playwright no CI: cria órgão e unidade, fornecedor com contrato, anexo, PDF e histórico.
