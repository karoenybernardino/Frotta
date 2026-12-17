import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("condutores e uso dos veículos", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("CON", ["administrador", "gestor_geral"]));
  });

  test("o gestor cadastra o condutor, o CPF fica mascarado e o pedido não é decidido por quem pediu", async ({ browser }) => {
    const admin = await (await browser.newContext()).newPage();
    await entrar(admin, codigos.administrador!);
    await admin.goto("/administracao/unidades");
    await admin.getByLabel("Nome da unidade").fill("Saúde Fictícia");
    await admin.getByRole("button", { name: "Salvar unidade" }).click();
    await expect(admin.getByRole("cell", { name: "Saúde Fictícia" }).first()).toBeVisible();
    await admin.context().close();

    const page = await (await browser.newContext()).newPage();
    await entrar(page, codigos.gestor_geral!);

    // Condutor: CPF inválido é recusado antes de salvar.
    await page.goto("/condutores/novo");
    const preencher = async (cpf: string) => {
      await page.getByLabel("Nome completo").fill("Condutor Fictício Um");
      await page.getByLabel("Matrícula").fill("1001");
      await page.getByLabel("Vínculo", { exact: true }).selectOption("efetivo");
      await page.getByLabel("Secretaria", { exact: true }).selectOption({ label: "Saúde Fictícia" });
      await page.getByLabel("CPF", { exact: true }).fill(cpf);
      await page.getByLabel("RG", { exact: true }).fill("2003001");
      await page.getByLabel("Número da CNH").fill("12345678901");
      await page.getByLabel("Categoria da CNH").selectOption("D");
      await page.getByLabel("Primeira habilitação").fill("2004-03-15");
      await page.getByLabel("Validade da CNH").fill("2035-01-01");
    };
    await preencher("123.456.789-00");
    await page.getByRole("button", { name: "Cadastrar condutor" }).click();
    await expect(page.getByRole("alert")).toHaveText("O CPF não é válido. Confira os números.");
    await page.getByLabel("CPF", { exact: true }).fill("529.982.247-25");
    await page.getByRole("button", { name: "Cadastrar condutor" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Condutor Fictício Um");

    // A ficha mostra só o meio do CPF; o completo pede o clique e fica na trilha.
    await expect(page.getByText("***.982.247-**")).toBeVisible();
    await expect(page.getByText("52998224725")).toHaveCount(0);
    await semViolacoes(page);
    await page.getByRole("link", { name: "Ver documentos completos" }).click();
    await expect(page.getByText("52998224725")).toBeVisible();

    // A lista também mascara.
    await page.goto("/condutores");
    await expect(page.getByRole("cell", { name: "***.982.247-**" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "CNH em dia" })).toBeVisible();

    // Pedido de veículo: quem pediu não decide o próprio.
    await page.goto("/uso/solicitar");
    await page.getByLabel("Secretaria", { exact: true }).selectOption({ label: "Saúde Fictícia" });
    await page.getByLabel("Finalidade", { exact: true }).fill("Transporte de pacientes");
    await page.getByLabel("Tipo de veículo").selectOption("van");
    const amanha = new Date(Date.now() + 2 * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
    await page.getByLabel("Data da saída").fill(amanha);
    await page.getByLabel("Hora da saída").fill("08:00");
    await page.getByLabel("Data da volta").fill(amanha);
    await page.getByLabel("Hora da volta").fill("12:00");
    await page.getByLabel("Origem").fill("Garagem central");
    await page.getByLabel("Km estimados").fill("120");
    await page.getByLabel("Passageiros").fill("3");
    await page.getByLabel("Quem recebe no destino").fill("Recepção do hospital");
    await page.getByLabel("Percurso").fill("Hospital regional e volta");
    await page.getByLabel("Nomes de quem vai").fill("Pessoa Fictícia Um, Pessoa Fictícia Dois");
    await page.getByLabel("Por que o veículo é necessário").fill("Consulta agendada no hospital regional.");
    await page.getByRole("button", { name: "Enviar pedido" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Pedido \d{4}/);
    await expect(page.getByText("Pessoa Fictícia Um, Pessoa Fictícia Dois")).toBeVisible();
    // O mesmo gestor não vê o formulário de aprovar o próprio pedido (o banco recusa também).
    await expect(page.getByRole("heading", { name: "Aprovar e reservar" })).toHaveCount(0);
    await semViolacoes(page);

    await page.goto("/uso/solicitacoes");
    await expect(page.getByRole("row", { name: /Transporte de pacientes/ }).first()).toContainText(/Aguardando (análise|autorização especial)/);
  });
});
