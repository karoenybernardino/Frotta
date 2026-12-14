import { formatarCampo } from "./formatar.ts";
import { FIM_DE_LINHA, type CodigoTabela, type ErroSim, type Layout, type Registro } from "./tipos.ts";

/** Um arquivo .VCL do mês. Com qualquer erro, `bytes` sai vazio: arquivo pela metade nunca vai ao TCE. */
export function gerarArquivo(
  tabela: CodigoTabela,
  registros: Registro[],
  anoMes: string,
  layout: Layout,
): { nome: string; bytes: Uint8Array; erros: ErroSim[] } {
  const t = layout.tabelas[tabela];
  const erros: ErroSim[] = [];
  const linhas: string[] = [];

  registros.forEach((r, i) => {
    const linha = i + 1;
    const partes: string[] = [];
    for (const campo of t.campos) {
      const f = formatarCampo(campo, r[campo.nome] ?? "");
      if (f.ok) partes.push(f.texto);
      else erros.push({ codigo: f.codigo, tabela, linha, campo: campo.nome, mensagem: `Tabela ${tabela}, linha ${linha}. ${f.mensagem}` });
    }
    if ((r.referencia ?? "") !== anoMes) {
      erros.push({ codigo: "REFERENCIA", tabela, linha, campo: "referencia", mensagem: `Tabela ${tabela}, linha ${linha}. A referência precisa ser o mês do arquivo (${anoMes}).` });
    }
    linhas.push(partes.join(",") + FIM_DE_LINHA);
  });

  const bytes = erros.length ? new Uint8Array() : new TextEncoder().encode(linhas.join(""));
  return { nome: `${t.prefixo}${anoMes}.VCL`, bytes, erros };
}
