import { defineConfig, devices } from "@playwright/test";

const porta = 3100;

// Roda contra o build de produção: a CSP de produção é a que importa.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${porta}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- -p ${porta}`,
    url: `http://localhost:${porta}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: { FROTTA_DESIGN: "1", FROTTA_DEMO: "1", FROTTA_RAZAO_SOCIAL: "Empresa Fictícia de Teste", FROTTA_CNPJ: "00.000.000/0001-00", FROTTA_EMAIL_PRIVACIDADE: "privacidade@exemplo.test" },
  },
});
