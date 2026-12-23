// @vitest-environment node
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { gerarPdf, type DadosDocumento } from "./pdf";

// O mesmo 1x1 do teste de ponta a ponta.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const imagem = { tipo: "image/png", bytes: new Uint8Array(PNG) };

const base: DadosDocumento = {
  timbrado: { modelo: "centro", nome: "Prefeitura Fictícia", linha2: "Secretaria", rodape: "Rua Fictícia, 1", brasao: imagem },
  titulo: "Teste do papel timbrado",
  paragrafos: ["Texto do documento."],
  protocolo: "AAA-2026-000001",
  versao: 1,
  codigo: "0A1B-2C3D-4E5F",
  emitidoEm: "14/12/2026 10:00",
};

const abrir = async (d: DadosDocumento) => PDFDocument.load(await gerarPdf(d));

describe("PDF no timbrado", () => {
  it.each(["centro", "esquerda", "imagem"] as const)("gera uma página A4 no modelo %s", async (modelo) => {
    const pdf = await abrir({ ...base, timbrado: { ...base.timbrado, modelo, cabecalho: imagem, imagemRodape: imagem } });
    expect(pdf.getPageCount()).toBe(1);
    expect(Math.round(pdf.getPage(0).getWidth())).toBe(595);
    expect(pdf.getTitle()).toBe("Teste do papel timbrado · AAA-2026-000001 v1");
  });

  it("texto longo passa para outra página", async () => {
    const pdf = await abrir({ ...base, paragrafos: Array.from({ length: 80 }, () => "Linha fictícia do documento.") });
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });

  it("não quebra com caractere fora do alfabeto latino nem com palavra sem espaço", async () => {
    await expect(abrir({ ...base, paragrafos: ["emoji 🚗 e 漢", "x".repeat(400), ""] })).resolves.toBeDefined();
  });

  it("relatório sai deitado, em várias páginas e sem protocolo", async () => {
    const linhas = Array.from({ length: 80 }, (_, i) => [`Veículo ${i} `.repeat(20), "1.000,00"]);
    const pdf = await abrir({
      timbrado: base.timbrado, titulo: "Custo por veículo", paragrafos: [], emitidoEm: base.emitidoEm,
      tabela: { cabecalho: ["Veículo", "Total (R$)"], linhas, numericas: [1], total: ["Total", "80.000,00"] },
    });
    expect(pdf.getPageCount()).toBeGreaterThan(1);
    expect(Math.round(pdf.getPage(0).getWidth())).toBe(842);
    expect(pdf.getTitle()).toBe("Custo por veículo");
  });
});
