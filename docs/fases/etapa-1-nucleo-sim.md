# Núcleo do SIM — Plano de implementação (Etapa 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Situação (11/12/2026):** Tasks 1 a 6 com código e testes. Abertos: Task 1, Step 5 (conferir o CSV contra as páginas 332 a 351 do PDF, por uma pessoa) e o teste da amostra no PGI (`docs/piloto/teste-no-pgi.md`), que não trava etapa (decisão de 14/12/2026) e é feito antes do primeiro envio real. Diferenças do plano: `ErroSim.tabela` é opcional, porque um nome de arquivo desconhecido não diz a tabela; erro de entrega fora do padrão usa o código `ENTREGA`; Zod não entrou, porque esta etapa não valida formulário.

**Goal:** gerar, validar e conferir os arquivos `.VCL` das tabelas 989 a 995 em código puro, pronto para a amostra ir ao PGI.

**Architecture:** o layout é dado (um objeto por exercício, conferido contra `docs/dados/sim-layout-2026.csv`). O gerador transforma registros em bytes; o conferidor lê os bytes prontos e não importa nada do gerador. Nenhum acesso a banco, rede ou tela.

**Tech Stack:** TypeScript estrito, Zod 4, fflate, Vitest.

**Spec:** `docs/tce-ce-sim-frota.md`, `docs/plano-de-desenvolvimento.md` (seções 5.4 e 6), `docs/dados/sim-layout-2026.csv`.

## Global Constraints

- Todo valor de campo entra como `string`; decimal é texto com ponto (`"50.000"`). Proibido `number` para valor, litro ou preço.
- Arquivo: ASCII, sem acento, campos por vírgula sem espaço, tipo C entre aspas duplas, tipo N sem aspas, vazio N = `0`, vazio C = `""`. `0` é valor real em `finalidade`, `inclui_*` e `odometro`; nos demais N, `0` é vazio e dá erro (constante `ZERO_VALIDO`, repetida no conferidor).
- Fim de linha CRLF, inclusive na última linha. Constante única `FIM_DE_LINHA`.
- Nome: duas letras + `AAAAMM` + `.VCL`: 989 `VM`, 990 `VL`, 991 `VC`, 992 `DV`, 993 `BV`, 994 `CV`, 995 `CM`.
- Campos por registro: 989 = 22, 990 = 15, 991 = 12, 992 = 10, 993 = 11, 994 = 21, 995 = 20.
- Texto maior que o máximo é **erro**, nunca corte silencioso; a tela oferece encurtar.
- Mensagens de erro em português, com tabela, linha e campo. Sem CPF na mensagem.
- `src/lib/sim/**` não importa de `@/features`, `@/lib/supabase`, `next` nem `react`.

## Review Focus

1. Texto com aspas, vírgula, quebra de linha ou `ç`, `º`, `–`, emoji: o arquivo continua com o número certo de campos e só ASCII.
2. RENAVAM e CPF com zero à esquerda: o zero não some.
3. Decimal com casas a mais (`"6.589"` em 2 casas): `formatarCampo` recusa com `NUMERO`; quem monta o registro chama `arredondar` antes. `"1e3"`, `"1,5"` e negativo são erro.
4. Data impossível (`20260230`) e referência `202613`: erro.
5. Duas linhas 994 com o mesmo veículo, dia e hodômetro, inclusive iguais depois de normalizar: erro que aponta as duas linhas.

---

### Task 1: Layout 2026 como dado

**Files:**
- Create: `src/lib/sim/tipos.ts`, `src/lib/sim/layout-2026.ts`
- Test: `src/lib/sim/layout-2026.test.ts`

**Interfaces:**
- Produces:

```ts
export type CodigoTabela = "989" | "990" | "991" | "992" | "993" | "994" | "995";
export type Campo = {
  nome: string; tipo: "C" | "N";
  tamanho: { modo: "exato" | "max"; n: number };
  decimais: 0 | 2 | 3;
  dominio?: readonly string[];
  vazioPermitido: boolean; requerimento: boolean;
};
export type Tabela = { codigo: CodigoTabela; prefixo: string; nome: string; campos: readonly Campo[] };
export type Layout = { exercicio: number; tabelas: Record<CodigoTabela, Tabela> };
export type Registro = Record<string, string>;
export type ErroSim = { codigo: string; tabela: CodigoTabela; linha: number; campo?: string; mensagem: string };
export const LAYOUT_2026: Layout;
```

- [ ] **Step 1: Teste que falha.** Lê `docs/dados/sim-layout-2026.csv` e compara cada linha com `LAYOUT_2026` (nome, tipo, modo, tamanho, decimais, domínio, vazio, requerimento); afirma as contagens das Global Constraints e os sete prefixos.
- [ ] **Step 2:** `npx vitest run src/lib/sim/layout-2026.test.ts`. Esperado: FAIL, módulo não existe.
- [ ] **Step 3:** Escrever `tipos.ts` e `layout-2026.ts` com o conteúdo do CSV. Campos de mesmo prefixo (992 a 995, campos 1 a 7) compartilham uma constante `CABECALHO_DESTINACAO`.
- [ ] **Step 4:** Rodar de novo. Esperado: PASS.
- [ ] **Step 5: Conferência humana.** Abrir as páginas 332 a 351 do PDF do manual e marcar cada campo do CSV contra a página. O CSV veio da extração do texto, com colunas embaralhadas. Divergência corrige CSV e layout juntos. Registrar quem conferiu e a data no cabeçalho de `docs/tce-ce-sim-frota.md`.
- [ ] **Step 6:** `git commit -m "feat(sim): layout 2026 das tabelas 989 a 995"`

### Task 2: Limpar texto e formatar campo

**Files:**
- Create: `src/lib/sim/formatar.ts`
- Test: `src/lib/sim/formatar.test.ts`

**Interfaces:**
- Consumes: `Campo`.
- Produces: `limparTexto(s: string): string`; `arredondar(valor: string, casas: 0 | 2 | 3): string` (meio para cima; lança em texto que não casa `/^\d+(\.\d+)?$/`); `formatarCampo(campo: Campo, valor: string): { ok: true; texto: string } | { ok: false; codigo: string; mensagem: string }`.
- Códigos de erro: `TAMANHO`, `DOMINIO`, `NUMERO`, `VAZIO`, `DATA`.

- [ ] **Step 1: Testes que falham.**

```ts
expect(limparTexto("São João – nº 5 \"A\"\r\nçã")).toBe("Sao Joao - no 5 A ca");
expect(limparTexto("a😀b")).toBe("ab");
expect(arredondar("6.589", 2)).toBe("6.59");
expect(arredondar("6.585", 2)).toBe("6.59");
expect(arredondar("50", 3)).toBe("50.000");
expect(() => arredondar("1e3", 2)).toThrow();
expect(() => arredondar("1,5", 2)).toThrow();
expect(() => arredondar("-1", 2)).toThrow();
expect(formatarCampo(precoUnitario, "6.589")).toMatchObject({ ok: false, codigo: "NUMERO" });
expect(formatarCampo(precoUnitario, "0")).toMatchObject({ ok: false, codigo: "VAZIO" });
expect(formatarCampo(finalidade, "0")).toEqual({ ok: true, texto: "0" });
expect(formatarCampo(odometro, "045210")).toMatchObject({ ok: false, codigo: "NUMERO" });
expect(formatarCampo(tombo, "123")).toMatchObject({ ok: false, codigo: "TAMANHO" });
expect(formatarCampo(renavam, "01234567899")).toEqual({ ok: true, texto: '"01234567899"' });
expect(formatarCampo(tombo, "")).toEqual({ ok: true, texto: '""' });
expect(formatarCampo(dataAbastecimento, "20260230")).toMatchObject({ ok: false, codigo: "DATA" });
expect(formatarCampo(referencia, "202613")).toMatchObject({ ok: false, codigo: "DATA" });
expect(formatarCampo(nomeFornecedor, "A".repeat(61))).toMatchObject({ ok: false, codigo: "TAMANHO" });
expect(formatarCampo(combustivel, "X")).toMatchObject({ ok: false, codigo: "DOMINIO" });
expect(formatarCampo(odometro, "1000000")).toMatchObject({ ok: false, codigo: "TAMANHO" });
expect(formatarCampo(odometro, "45210")).toEqual({ ok: true, texto: "45210" });
```

(`renavam`, `tombo` etc. são campos tirados de `LAYOUT_2026`.) O número decimal é calculado com `BigInt`, para não passar por ponto flutuante. "Exercício" (`202600`) não é data: só os campos que começam com `data_`, `inicio_`, `fim_` (8 dígitos) e `referencia` (AAAAMM) são validados como data.

- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar. `limparTexto`: NFD, remover marcas, `º` e `ª` viram `o` e `a`, travessões viram `-`, aspas somem, `\r\n\t` viram um espaço, resto fora de ASCII 32 a 126 some, espaços repetidos viram um, apara as pontas. O limite de tamanho é medido **depois** de limpar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** `git commit -m "feat(sim): limpeza de texto e formatação de campo"`

### Task 3: Gerador do arquivo

**Files:**
- Create: `src/lib/sim/gerar.ts`, `src/lib/sim/__fixtures__/` (um `.json` por tabela com 3 registros fictícios)
- Test: `src/lib/sim/gerar.test.ts`, `src/lib/sim/__golden__/<PREFIXO>202601.VCL`

**Interfaces:**
- Consumes: `formatarCampo`, `LAYOUT_2026`.
- Produces: `gerarArquivo(tabela: CodigoTabela, registros: Registro[], anoMes: string, layout: Layout): { nome: string; bytes: Uint8Array; erros: ErroSim[] }`. Com erro, `bytes` é vazio. Lista vazia devolve `bytes` vazio e nenhum erro (o chamador decide não incluir o arquivo).

- [ ] **Step 1: Testes que falham.** (a) 994: a linha do exemplo de `docs/tce-ce-sim-frota.md` sai igual, com CRLF no fim; (b) para cada tabela, o resultado é idêntico byte a byte ao golden; (c) todo byte é ASCII; (d) registro com campo faltando devolve um erro com `linha: 1` e o nome do campo, e `bytes.length === 0`; (e) `referencia` diferente de `anoMes` é erro `REFERENCIA`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Criar os golden **escritos à mão** a partir do manual, um por tabela, nunca gravados a partir da saída do próprio gerador.
- [ ] **Step 5:** Rodar. Esperado: PASS. `git commit -m "feat(sim): gerador com arquivos de referência"`

### Task 4: Conferidor independente

**Files:**
- Create: `src/lib/sim/conferir.ts`
- Test: `src/lib/sim/conferir.test.ts`

**Interfaces:**
- Consumes: `Layout`, `ErroSim`. **Não** importa `formatar.ts` nem `gerar.ts`.
- Produces: `conferirArquivo(nome: string, bytes: Uint8Array, anoMes: string, layout: Layout): ErroSim[]`. Códigos: `NOME`, `NAO_ASCII`, `FIM_LINHA`, `QTD_CAMPOS`, `ASPAS`, `TAMANHO`, `TIPO`, `DECIMAIS`, `DATA`, `REFERENCIA`, `DOMINIO`, `VAZIO`, `ARQUIVO_VAZIO`.

- [ ] **Step 1: Testes que falham.** Cada golden da Task 3 devolve `[]`. Mutações de um golden devolvem o código esperado: nome `cv202601.vcl` (minúsculo) → `NOME`; byte 0xE7 → `NAO_ASCII`; LF sozinho → `FIM_LINHA`; uma vírgula a mais fora de aspas → `QTD_CAMPOS`; vírgula dentro de aspas → nenhum erro; `50,000` no lugar de `50.000` → `QTD_CAMPOS`; campo C sem aspas → `ASPAS`; ano com 3 dígitos → `TAMANHO`; letra em campo N → `TIPO`; `50.0` onde são 3 casas → `DECIMAIS`; `20260230` → `DATA`; referência de outro mês → `REFERENCIA`; zero bytes → `ARQUIVO_VAZIO`; `finalidade` 0 → nenhum erro; `quantidade` `0.000` → `VAZIO`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar um leitor de estados (fora de aspas, dentro de aspas); nada de `split(",")`.
- [ ] **Step 4:** Rodar. Esperado: PASS. Acrescentar em `gerar.test.ts` um teste que passa a saída do gerador pelo conferidor para as 7 tabelas, com textos hostis do Review Focus 1.
- [ ] **Step 5:** `git commit -m "feat(sim): conferidor independente do gerador"`

### Task 5: Regras entre tabelas

**Files:**
- Create: `src/lib/sim/cruzar.ts`
- Test: `src/lib/sim/cruzar.test.ts`

**Interfaces:**
- Consumes: `Registro`, `ErroSim`.
- Produces: `type Lote = Partial<Record<CodigoTabela, Registro[]>>`; `type Estado = { veiculos: { renavam: string; vinculacao: "P"|"L"|"C"; situacao: string }[]; destinacoes: { exercicio: string; orgao: string; unidade: string; data_inclusao: string; renavam: string; finalidade: string; data_baixa?: string }[]; ultimoOdometro: Record<string, { data: string; odometro: string }>; trocasDePainel: { renavam: string; data: string }[]; contratos990: string[]; termos991: string[] }` (o que já foi enviado antes; os dois últimos são RENAVAMs; `ultimoOdometro` por RENAVAM); `cruzar(lote: Lote, estado: Estado): ErroSim[]`.

- [ ] **Step 1: Um teste por regra, com caso que passa e caso que falha.**

| Código | Regra |
|---|---|
| `VEICULO_INEXISTENTE` | 990 a 995 citam RENAVAM que está no 989 do lote ou no estado |
| `VEICULO_REPETIDO` | 989 repete RENAVAM do lote ou do estado |
| `CHAVE_REPETIDA` | 994 repete (renavam, data, odômetro); 995 repete (renavam, número da OS) |
| `SEM_DESTINACAO` | 993, 994 e 995 precisam de destinação com a mesma chave dos campos 3 a 7, válida na data, sem baixa anterior à data |
| `DESTINACAO_OBRIGATORIA` | Só no **cadastro** (989 do lote): situação 1, 3 ou 4 sem 992 no lote; situação 2 com 992 no lote também é erro |
| `FINALIDADE` | Só compara 992 com o 989 **do mesmo lote** (o SIM recalcula a situação depois). Em uso: 0 a 7. Ocioso: 8. Sucata: 9 |
| `LOCADO_SEM_990` | 989 vinculação L do lote sem 990 no lote nem em `contratos990`. 990 de veículo já cadastrado com outra vinculação é **aviso ao usuário**, não erro (o veículo pode voltar como locado) e fica fora de `cruzar` |
| `CEDIDO_SEM_991` | 989 vinculação C do lote sem 991 no lote nem em `termos991` |
| `MOTIVO_VINCULACAO` | 993 motivo 1 só para L; motivo 4 só para C; 5 e 6 só para P |
| `TOMBO` | P exige tombo com 20 posições; L e C exigem vazio |
| `BAIXA_SEM_NOVA` | 993 motivo 2 ou 3 sem 992 nova do mesmo veículo com data igual ou posterior |
| `EMPENHO_POSTERIOR` | 995 com `data_empenho` depois de `data_os` |
| `ODOMETRO_MENOR` | 994 em ordem de (data, odômetro) com odômetro menor que o anterior do mesmo veículo, começando por `ultimoOdometro`; a comparação recomeça depois de cada `trocasDePainel`. Testar: virada de mês, troca de painel, dois no mesmo dia em ordem invertida |
| `TOTAL` | 994: `quantidade × preco_unitario` difere de `valor_total` em mais de `quantidade × 0,005 + 0,01` (folga do preço com 3 casas do posto) |

- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar, uma função por regra; uma passada com mapas por RENAVAM, sem laço dentro de laço.
- [ ] **Step 4:** Rodar. Esperado: PASS. Acrescentar teste com 6.000 abastecimentos: termina em menos de 2 segundos.
- [ ] **Step 5:** `git commit -m "feat(sim): regras entre tabelas"`

### Task 6: Pacote do mês e amostra para o PGI

**Files:**
- Create: `src/lib/sim/pacote.ts`, `src/lib/sim/prazo.ts`, `scripts/amostra-sim.mts`, `docs/piloto/teste-no-pgi.md`
- Test: `src/lib/sim/pacote.test.ts`, `src/lib/sim/prazo.test.ts`

**Interfaces:**
- Consumes: `gerarArquivo`, `conferirArquivo`, `cruzar`.
- Produces: `montarPacote(p: { lote: Lote; estado: Estado; anoMes: string; layout: Layout; entrega: { modo: "contabilidade" | "remessa"; municipio: string; tipo: "P" | "C"; unidade: string } }): { nome: string; zip: Uint8Array; erros: ErroSim[]; resumo: { tabela: CodigoTabela; registros: number; sha256: string }[] }`; `prazoDeEnvio(anoMes: string): string` (AAAA-MM-DD).

- [ ] **Step 1: Testes que falham.** Modo contabilidade: `frotta-<municipio>-<tipo>-<AAAAMM>.zip`; modo remessa: `002202604C0101.zip` para município `002`, abril de 2026, tipo C, unidade `0101`, e `057202605PAAAAA.zip` para Prefeitura; com qualquer erro o `zip` é vazio; tabela sem registro não entra; descompactar devolve os mesmos bytes; `prazoDeEnvio("202601") === "2026-02-28"`, `prazoDeEnvio("202701") === "2027-02-28"`, `prazoDeEnvio("202603") === "2026-04-30"`, `prazoDeEnvio("202612") === "2027-01-30"`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar com `fflate` e `node:crypto`.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** `scripts/amostra-sim.mts` gera em `amostra/` (no `.gitignore`) um pacote **fictício**: 5 veículos, CPFs e CNPJs de teste válidos no dígito, 20 abastecimentos. Gera os **dois modos** (contabilidade e remessa), com município, tipo e unidade passados por argumento. Se o PGI recusar remessa só de frota, o plano B é a contabilidade do município juntar os `.VCL` a uma remessa de teste; anotar qual foi usado. `docs/piloto/teste-no-pgi.md` diz, para quem não programa: o que a amostra é, que o teste é **só a checagem, sem enviar ao TCE**, o que anotar de cada erro e as 15 perguntas do plano (seção 6.1).
- [ ] **Step 6:** `node scripts/amostra-sim.mts 162 P AAAAA` (Node 24 executa TypeScript; importar com extensão `.ts`). Esperado: um `.zip` e "0 erros".
- [ ] **Step 7:** Teste de fronteira: `npx vitest run src/lib/sim` mais regra do ESLint `no-restricted-imports` para `src/lib/sim/**` (Global Constraints). Conferir que um import de `react` faz o lint falhar; desfazer.
- [ ] **Step 8:** `git commit -m "feat(sim): pacote do mês, prazo e amostra para o PGI"`

## Pronto quando

- [ ] `npx vitest run src/lib/sim` verde no CI, com os 7 golden.
- [ ] Layout conferido por uma pessoa contra o PDF (Task 1, Step 5).
- [ ] Amostra entregue a um município; resultado do PGI anotado em `docs/piloto/teste-no-pgi.md`. **Se ainda não houver município, a etapa fecha com esse item aberto e visível; ele é feito antes do primeiro envio real (decisão de 14/12/2026).**
