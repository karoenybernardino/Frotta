import { expect, test } from "@playwright/test";
import { aviso, criarEntidade, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date());

test.describe("multas, sinistros, peças e leilão", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  test("gestor registra cada ocorrência e os relatórios baixam", async ({ browser }) => {
    test.setTimeout(240_000);
    const { banco, entidade, codigos } = await criarEntidade("OCO", ["administrador", "gestor_geral"]);
    const { estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Van Teste", tanque: "60", km: "1000", fornecedor: "oficina", documento: "00.000.000/0001-91", modulo: "manutencao",
    });
    const { error } = await banco.from("entidade_modulos").insert({ entidade_id: entidade, modulo: "multas_sinistros", ativo: true, motivo: "teste" });
    expect(error).toBeNull();
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    const veiculo = () => page.getByLabel("Veículo", { exact: true }).selectOption({ label: "Van Teste" });
    const campo = (rotulo: string, valor: string) => page.getByLabel(rotulo, { exact: true }).fill(valor);
    const botao = (nome: string) => page.getByRole("button", { name: nome }).click();

    await page.goto("/multas");
    await campo("Número do auto (AIT)", "AIT900001");
    await veiculo();
    await campo("Data da infração", hoje);
    await campo("Hora", "00:01");
    await campo("Local", "Rua Fictícia");
    await campo("Código da infração", "745-50");
    await campo("Descrição da infração", "Velocidade acima do limite");
    await page.getByLabel("Gravidade").selectOption("media");
    await campo("Valor (R$)", "130,16");
    await campo("Órgão autuador", "DER-CE");
    await campo("Notificação recebida em", hoje);
    await botao("Registrar multa");
    await expect(aviso(page, "Multa registrada")).toBeVisible();
    await semViolacoes(page);
    await page.getByRole("link", { name: "AIT900001" }).click();
    await campo("Motivo do recurso", "A placa da foto não é a deste veículo");
    await botao("Registrar recurso");
    await expect(page.getByText("Em recurso")).toBeVisible();
    await semViolacoes(page);

    await page.goto("/licenciamento");
    await veiculo();
    await page.getByLabel("Documento", { exact: true }).selectOption("seguro");
    await campo("Vence em", hoje);
    await campo("Comprovante", "APOL 1");
    await botao("Registrar vencimento");
    await expect(page.getByRole("cell", { name: "Vence hoje" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/sinistros");
    await veiculo();
    await page.getByLabel("O que foi").selectOption("acidente");
    await campo("Data", hoje);
    await campo("Local", "Rua Fictícia");
    await campo("Boletim de ocorrência", "BO 12345");
    await page.getByLabel("Seguradora acionada").selectOption("nao");
    await campo("O que aconteceu", "Batida leve na traseira do veículo");
    await botao("Registrar sinistro");
    await expect(aviso(page, "Sinistro registrado")).toBeVisible();
    await semViolacoes(page);
    await page.getByRole("link", { name: /^SIN-/ }).click();
    await campo("Oficina", "Oficina Fictícia");
    await campo("Valor (R$)", "900,00");
    await campo("Data", hoje);
    await botao("Registrar orçamento");
    await expect(page.getByRole("cell", { name: "Oficina Fictícia" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/despesas");
    await veiculo();
    await page.getByLabel("Tipo").selectOption("lavagem");
    await campo("Valor (R$)", "45,00");
    await campo("Comprovante", "REC 8812");
    await botao("Lançar");
    await expect(page.getByRole("cell", { name: "REC 8812" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/pecas");
    await campo("Nome da peça", "Filtro de óleo");
    await campo("Código ou referência", "FO-1");
    await page.getByLabel("Categoria").selectOption("filtros");
    await campo("Saldo mínimo", "2");
    await botao("Salvar peça");
    await expect(aviso(page, "Peça cadastrada")).toBeVisible();
    await page.getByLabel("Peça que chegou").selectOption({ label: "Filtro de óleo, FO-1" });
    await campo("Quantidade recebida", "5");
    await campo("Valor unitário (R$)", "20,00");
    await campo("Nota fiscal", "NF 1");
    await page.getByLabel("Fornecedor", { exact: true }).selectOption({ label: "Fornecedor Fictício Teste" });
    await botao("Registrar entrada");
    await expect(aviso(page, "Entrada registrada")).toBeVisible();
    await expect(page.getByRole("cell", { name: "5,00" })).toBeVisible();
    await semViolacoes(page);

    await page.goto("/leilao");
    await veiculo();
    await page.getByLabel("Motivo").selectOption("inservivel");
    await campo("Número do laudo", "L-1");
    await campo("Data do laudo", hoje);
    await botao("Abrir processo");
    await page.getByRole("link", { name: "Van Teste" }).click();
    const pdf = Buffer.from("%PDF-1.4\n% ficticio\n");
    await page.getByLabel("Laudo", { exact: true }).setInputFiles({ name: "laudo-ficticio.pdf", mimeType: "application/pdf", buffer: pdf });
    await expect(page.getByRole("link", { name: "laudo-ficticio.pdf" })).toBeVisible();
    await campo("Valor avaliado (R$)", "18500,00");
    await campo("Data da avaliação", hoje);
    await botao("Concluir avaliação");
    await expect(page.getByText("18.500,00")).toBeVisible();
    await semViolacoes(page);

    for (const rel of ["multas", "vencimentos", "sinistros", "despesas", "pecas"]) {
      for (const formato of ["pdf", "xlsx", "csv"]) {
        const r = await page.request.get(`/relatorios/baixar?rel=${rel}&formato=${formato}`);
        expect(r.status(), `${rel}.${formato}`).toBe(200);
      }
    }
    await page.goto("/alertas");
    await expect(page.getByText("Seguro vencendo")).toBeVisible();
  });
});
