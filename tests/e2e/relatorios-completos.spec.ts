import { expect, test } from "@playwright/test";
import { criarEntidade, entrar, semBanco, semViolacoes } from "./apoio";

const DO_CONTROLE = ["frota", "notas", "uso", "manutencoes", "condutores", "fornecedores", "tanque", "trilha", "empenho"];

test.describe("relatórios da 9e", () => {
  test.skip(semBanco, "sem Supabase local nesta máquina");

  // Sem banco local, é este teste que prova que cada consulta existe no banco.
  test("cada relatório baixa nos três formatos e o download fica na trilha", async ({ page }) => {
    test.setTimeout(180_000);
    const { codigos } = await criarEntidade("REL", ["controle_interno"]);
    await entrar(page, codigos.controle_interno!);
    for (const rel of DO_CONTROLE) {
      for (const formato of ["pdf", "xlsx", "csv"]) {
        const r = await page.request.get(`/relatorios/baixar?rel=${rel}&formato=${formato}`);
        expect(r.status(), `${rel} ${formato}`).toBe(200);
      }
    }
    // Sem mês no endereço, o relatório abre o mês passado; o download de agora está no mês corrente.
    const mes = new Date().toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" }).slice(0, 7);
    await page.goto(`/relatorios?rel=trilha&mes=${mes}`);
    await expect(page.getByRole("cell", { name: "Relatório frota" }).first()).toBeVisible();
    await semViolacoes(page);
  });
});
