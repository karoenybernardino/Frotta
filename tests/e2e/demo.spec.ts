import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { semear } from "../../src/lib/demo/semear";
import { PERFIS_DEMO } from "../../src/lib/demo/perfis";
import { aceitar, semBanco, semViolacoes } from "./apoio";

test("a demonstração entra em cada perfil sem senha", async ({ browser }) => {
  test.skip(semBanco, "Precisa do Supabase local (roda no CI).");
  test.setTimeout(120_000);
  const banco = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  await semear(banco);
  expect(await semear(banco)).toBe(false); // rodar de novo não duplica

  // Duas voltas: a segunda usa o segundo fator já guardado.
  for (let volta = 0; volta < 2; volta++) {
    for (const p of Object.values(PERFIS_DEMO)) {
      const contexto = await browser.newContext();
      const page = await contexto.newPage();
      await page.goto("/demo");
      if (volta === 0 && p.codigo === "DMO-0001") await semViolacoes(page);
      await page.getByRole("button", { name: new RegExp(p.rotulo) }).click();
      await expect(page).toHaveURL(new RegExp(`${p.inicio}$`));
      if (volta === 0) await aceitar(page);
      await contexto.close();
    }
  }
});
