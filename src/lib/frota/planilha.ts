// Importação da frota por planilha CSV: lê, confere com os mesmos esquemas das telas. Sem banco.
import { z } from "zod";
import { esquemaCessao, esquemaLocacao } from "./contratos";
import { esquemaDestinacao } from "./destinacao";
import { esquemaVeiculo } from "./veiculo";

export const COLUNAS = [
  "renavam", "placa", "chassi", "marca", "modelo", "cor", "ano_fabricacao", "ano_modelo", "combustivel", "tipo_veiculo",
  "doc_proprietario", "nome_proprietario", "cidade_emplacamento", "uf_emplacamento", "vinculacao", "tombo", "odometro",
  "data_entrada", "ja_no_sim", "exercicio", "orgao", "unidade", "data_inclusao", "finalidade",
  "contrato_numero", "contrato_data", "cpf_gestor", "locador_documento", "locador_nome", "forma_cobranca", "custo_unitario",
  "termo_numero", "termo_data", "quem_cedeu", "inicio", "fim_previsto", "cpf_cessionario", "nome_cessionario", "objeto",
] as const;

export const LIMITE_LINHAS = 1000;
export const LIMITE_BYTES = 900_000; // cabe no corpo de uma ação de servidor (1 MB)

/** O Excel salva CSV em Windows-1252 ou UTF-8. */
export function decodificar(bytes: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** CSV com aspas; o separador é o que aparece no cabeçalho (";" ou ","). */
export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, "");
  const sep = limpo.split("\n", 1)[0]!.includes(";") ? ";" : ",";
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i]!;
    if (aspas) {
      if (c !== '"') campo += c;
      else if (limpo[i + 1] === '"') campo += limpo[++i];
      else aspas = false;
    } else if (c === '"' && campo === "") aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n") {
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else if (c !== "\r") campo += c;
  }
  if (campo !== "" || linha.length) linhas.push([...linha, campo]);
  return linhas;
}

// 05/03/2026 -> 2026-03-05; o que não for data assim fica como está, para o esquema recusar.
const iso = (v: string) => v.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
const snBooleano = (v: string) => ({ S: "true", N: "false", "": "false" })[v.toUpperCase()] ?? v;
const QUALQUER_ID = "00000000-0000-0000-0000-000000000000";

export type Item = {
  linha: number;
  veiculo: z.output<typeof esquemaVeiculo>;
  destinacao: { exercicio: number; orgao: string; unidade: string; data: string; finalidade: string } | null;
  locacao: Omit<z.output<typeof esquemaLocacao>, "veiculo_id"> | null;
  cessao: Omit<z.output<typeof esquemaCessao>, "veiculo_id"> | null;
};

const esquemaLugar = z.object({
  exercicio: z.coerce.number().int().min(2020, "exercício inválido.").max(2100, "exercício inválido."),
  orgao: z.string().regex(/^\d{2}$/, "o código do órgão tem dois números."),
  unidade: z.string().regex(/^\d{1,4}$/, "o código da unidade tem de um a quatro números."),
  data: esquemaDestinacao.shape.data,
  finalidade: esquemaDestinacao.shape.finalidade,
});

export function conferirPlanilha(tabela: string[][], anoAtual: number): { itens: Item[]; erros: string[] } {
  const cabecalho = (tabela[0] ?? []).map((c) => c.trim().toLowerCase());
  const faltam = COLUNAS.filter((c) => !cabecalho.includes(c));
  if (faltam.length) return { itens: [], erros: [`Faltam colunas na primeira linha: ${faltam.join(", ")}. Baixe o modelo.`] };
  const corpo = tabela.slice(1).map((celulas, i) => ({ linha: i + 2, celulas })).filter((l) => l.celulas.some((c) => c.trim()));
  if (!corpo.length) return { itens: [], erros: ["A planilha não tem nenhuma linha preenchida."] };
  if (corpo.length > LIMITE_LINHAS) return { itens: [], erros: [`A planilha passa de ${LIMITE_LINHAS} linhas. Divida em partes.`] };

  const itens: Item[] = [];
  const erros: string[] = [];
  const vistos = new Map<string, number>();

  for (const { linha, celulas } of corpo) {
    const r = Object.fromEntries(COLUNAS.map((c) => [c, (celulas[cabecalho.indexOf(c)] ?? "").trim()])) as Record<(typeof COLUNAS)[number], string>;
    const antes = erros.length;
    const conferir = <T extends z.ZodType>(esquema: T, valores: unknown): z.output<T> | null => {
      const lido = esquema.safeParse(valores);
      if (lido.success) return lido.data;
      for (const e of lido.error.issues) erros.push(`Linha ${linha}, ${String(e.path[0] ?? "")}: ${e.message}`);
      return null;
    };

    const documento = r.doc_proprietario.replace(/\D/g, "");
    const veiculo = conferir(esquemaVeiculo, {
      ...r,
      tipo_doc_proprietario: documento.length === 11 ? "2" : "1",
      combustivel: r.combustivel.toUpperCase(),
      tipo_veiculo: r.tipo_veiculo.toUpperCase(),
      vinculacao: r.vinculacao.toUpperCase(),
      medidor: "km",
      data_entrada: iso(r.data_entrada),
      ja_no_sim: snBooleano(r.ja_no_sim),
    });

    let destinacao: Item["destinacao"] = null;
    if (r.orgao || r.unidade || r.data_inclusao || r.finalidade) {
      destinacao = conferir(esquemaLugar, {
        exercicio: r.exercicio || anoAtual,
        orgao: r.orgao,
        unidade: r.unidade,
        data: iso(r.data_inclusao),
        finalidade: r.finalidade,
      });
    }

    const vinculo = r.vinculacao.toUpperCase();
    let locacao: Item["locacao"] = null;
    if (vinculo === "L" && r.contrato_numero) {
      const locador = r.locador_documento.replace(/\D/g, "");
      locacao = conferir(esquemaLocacao, {
        veiculo_id: QUALQUER_ID,
        numero: r.contrato_numero,
        data_contrato: iso(r.contrato_data),
        cpf_gestor: r.cpf_gestor,
        tipo_doc_locador: locador.length === 11 ? "2" : "1",
        doc_locador: r.locador_documento,
        nome_locador: r.locador_nome,
        forma_cobranca: r.forma_cobranca || "2",
        custo_unitario: r.custo_unitario,
        ja_no_sim: snBooleano(r.ja_no_sim),
      });
    }
    let cessao: Item["cessao"] = null;
    if (vinculo === "C" && r.termo_numero) {
      cessao = conferir(esquemaCessao, {
        veiculo_id: QUALQUER_ID,
        numero: r.termo_numero,
        data_termo: iso(r.termo_data),
        quem_cedeu: r.quem_cedeu,
        municipio_cedente: "",
        inicio: iso(r.inicio),
        fim_previsto: iso(r.fim_previsto),
        cpf_cessionario: r.cpf_cessionario,
        nome_cessionario: r.nome_cessionario,
        objeto: r.objeto,
        ja_no_sim: snBooleano(r.ja_no_sim),
      });
    }

    if (veiculo?.renavam) {
      const repetido = vistos.get(veiculo.renavam);
      if (repetido) erros.push(`Linha ${linha}: o RENAVAM é o mesmo da linha ${repetido}.`);
      vistos.set(veiculo.renavam, linha);
    }
    if (veiculo && erros.length === antes) itens.push({ linha, veiculo, destinacao, locacao, cessao });
  }
  return { itens, erros };
}

export const modeloCsv = () => `﻿${COLUNAS.join(";")}\r\n`;
