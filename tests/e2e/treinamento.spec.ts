import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

test.describe("treinamento e certificado", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");
  let codigos: Record<string, string>;

  test.beforeAll(async () => {
    ({ codigos } = await criarEntidade("TRE", ["gestor_geral", "controle_interno"]));
  });

  test("o gestor conclui a trilha, emite o certificado e o controle interno o vê", async ({ browser }) => {
    test.setTimeout(120_000);
    const gestor = await (await browser.newContext()).newPage();
    await entrar(gestor, codigos.gestor_geral!);
    await gestor.goto("/treinamento");
    await semViolacoes(gestor);
    await gestor.getByRole("link", { name: "Começar" }).click();
    const botoes = gestor.getByRole("button", { name: "Concluir lição" });
    await expect(botoes.first()).toBeVisible(); // count() não espera a página abrir
    // Cada envio troca o formulário por "Concluída": o número de botões cai de um em um.
    for (let restam = await botoes.count(); restam > 0; restam--) {
      await botoes.first().click();
      await expect(botoes).toHaveCount(restam - 1);
    }
    await gestor.getByRole("button", { name: "Emitir certificado" }).click();
    await expect(gestor.getByRole("heading", { name: "Certificado de treinamento" })).toBeVisible();
    await expect(gestor.getByText(/Código TRE-\d{4}-0001/)).toBeVisible();
    await semViolacoes(gestor);

    const controle = await (await browser.newContext()).newPage();
    await entrar(controle, codigos.controle_interno!);
    await controle.goto("/treinamento");
    await expect(controle.getByRole("cell", { name: "Pessoa gestor_geral" })).toBeVisible();
    await semViolacoes(controle);
  });
});
