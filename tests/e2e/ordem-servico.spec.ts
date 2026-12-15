import { expect, test } from "@playwright/test";
import { criarEntidade, criarVeiculoDestinado, prepararCombustivel, semBanco, semViolacoes } from "./apoio";

const ano = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric" }).format(new Date()));

test.describe("ordem de serviço", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let veiculo: string;
  let segundo: string;
  let estado: Awaited<ReturnType<typeof prepararCombustivel>>["estado"];

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180_000);
    const { banco, entidade, codigos } = await criarEntidade("OSV", ["administrador", "gestor_geral"]);
    ({ veiculo, estado } = await prepararCombustivel(browser, {
      codigos, entidade, banco, modelo: "Onibus Teste", tanque: "50", km: "1000", fornecedor: "oficina", documento: "00.000.000/0001-91", modulo: "manutencao",
    }));
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    segundo = await criarVeiculoDestinado(page, ano, { modelo: "Caminhao Teste", tanque: "80", km: "400" });
    await page.context().close();
  });

  test("abre a ordem com as travas, acrescenta veículo, anexa, conclui e cancela", async ({ browser }) => {
    test.setTimeout(150_000);
    const page = await (await browser.newContext({ storageState: estado })).newPage();
    const dia = (d: string) => `${ano}-01-${d}`;
    const preencher = async (numero: string, km: string, empenho: string) => {
      await page.goto("/ordens-servico/nova");
      await page.getByLabel("Veículo", { exact: true }).selectOption(veiculo);
      await page.getByLabel("Número da ordem").fill(numero);
      await page.getByLabel("Data da ordem").fill(dia("02"));
      await page.getByLabel("Hodômetro na data (km)").fill(km);
      await page.getByLabel("Serviço feito").fill("Revisão de freios, troca de pastilhas e discos");
      await page.getByLabel("Oficina", { exact: true }).selectOption({ label: "Fornecedor Fictício Teste" });
      await page.getByLabel("Valor total (R$)").fill("2.310,00");
      await page.getByLabel("Número da nota de empenho").fill("11090012");
      await page.getByLabel("Data do empenho").fill(empenho);
      await page.getByLabel("Nome do responsável").fill("Responsável Fictício");
      await page.getByLabel("CPF do responsável").fill("529.982.247-25");
    };

    // Conferência na tela e as travas do banco.
    await preencher("0231", "999", dia("03"));
    await expect(page.getByText("Ordem antes do empenho")).toBeVisible();
    await expect(page.getByText("Hodômetro não cresce")).toBeVisible();
    await page.getByRole("button", { name: "Salvar ordem" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "O empenho precisa ser anterior" })).toBeVisible();
    await page.getByLabel("Data do empenho").fill(dia("02"));
    await page.getByLabel("Hodômetro na data (km)").fill("999");
    await page.getByRole("button", { name: "Salvar ordem" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "menor que a última leitura" })).toBeVisible();
    await page.getByLabel("Hodômetro na data (km)").fill("1000");
    await expect(page.getByText("Hodômetro coerente")).toBeVisible();
    await page.getByRole("button", { name: "Salvar ordem" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ordem de serviço 0231");
    await expect(page.getByText("Total da ordem: R$ 2310,00")).toBeVisible();
    const ficha = page.url();

    // Número repetido no ano.
    await preencher("0231", "1000", dia("02"));
    await page.getByRole("button", { name: "Salvar ordem" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Já existe uma ordem com este número" })).toBeVisible();

    // Segundo veículo, anexo e a ficha sem violação de acessibilidade.
    await page.goto(ficha);
    await page.getByLabel("Veículo a acrescentar").selectOption(segundo);
    await page.getByLabel("Hodômetro (km)").fill("399");
    await page.getByLabel("Valor deste veículo (R$)").fill("760,00");
    await page.getByLabel("Serviço neste veículo").fill("Alinhamento e balanceamento");
    await page.getByRole("button", { name: "Acrescentar à ordem" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "menor que a última leitura" })).toBeVisible();
    await page.getByLabel("Hodômetro (km)").fill("400");
    await page.getByRole("button", { name: "Acrescentar à ordem" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Veículo acrescentado à ordem." })).toBeVisible();
    await expect(page.getByText("Total da ordem: R$ 3070,00")).toBeVisible();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    await page.getByLabel("Nota de empenho", { exact: true }).setInputFiles({ name: "empenho-ficticio.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("link", { name: "empenho-ficticio.png" })).toBeVisible();
    await semViolacoes(page);

    // Lista do mês: a ordem aparece uma vez, com os dois veículos.
    await page.goto(`/ordens-servico?mes=${ano}01`);
    await expect(page.getByRole("link", { name: "Abrir a ordem 0231" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "3.070,00" })).toBeVisible();
    await semViolacoes(page);

    // A aba Manutenções da ficha do veículo leva à ordem.
    await page.goto(`/veiculos/${veiculo}?aba=manutencoes`);
    await expect(page.getByRole("link", { name: "Ordem 0231" })).toBeVisible();

    // Concluir e cancelar outra ordem.
    await page.goto(ficha);
    await page.getByLabel("Data da conclusão").fill(dia("02"));
    await page.getByRole("button", { name: "Concluir ordem" }).click();
    await expect(page.getByText(`Concluída em 02/01/${ano}.`)).toBeVisible();
    await page.getByText("Lançada errada? Cancele e lance de novo").click();
    await page.getByLabel("Motivo", { exact: true }).last().fill("Lançada na oficina errada");
    await page.getByRole("button", { name: "Cancelar esta ordem" }).click();
    await expect(page.getByText("Cancelada em")).toBeVisible();
    await semViolacoes(page);
  });
});
