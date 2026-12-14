import { describe, expect, it } from "vitest";
import { conferirConteudo, erroDeTamanho, regraDe, tipoDoConteudo } from "./regras";

const PDF = new TextEncoder().encode("%PDF-1.7\n");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const brasao = regraDe("entidade", "brasao")!;

describe("anexos", () => {
  it("lê o tipo pelos primeiros bytes", () => {
    expect(tipoDoConteudo(PDF)).toBe("application/pdf");
    expect(tipoDoConteudo(PNG)).toBe("image/png");
    expect(tipoDoConteudo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(tipoDoConteudo(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(tipoDoConteudo(new Uint8Array([0x89, 0x50]))).toBeNull();
  });

  it("recusa tipo errado para a categoria, vazio e grande demais", () => {
    expect(conferirConteudo(brasao, PNG)).toEqual({ tipo: "image/png" });
    expect(conferirConteudo(brasao, PDF)).toEqual({ erro: "Envie uma imagem PNG ou JPG." });
    expect(erroDeTamanho(brasao, 0)).toBe("O arquivo está vazio.");
    expect(erroDeTamanho(brasao, 1024 * 1024)).toBeNull();
    expect(erroDeTamanho(brasao, 1024 * 1024 + 1)).toBe("Arquivo grande demais. Use até 1,0 MB.");
  });

  it("não aceita categoria inventada", () => {
    expect(regraDe("entidade", "toString")).toBeUndefined();
    expect(regraDe("veiculo", "brasao")).toBeUndefined();
  });
});
