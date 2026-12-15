"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { lerXlsx } from "./xlsx";
import { conferirPlanilha, decodificar, lerCsv, LIMITE_BYTES, type Item } from "./planilha";

export type Estado = { erro?: string; ok?: string } | undefined;

const MAX_ERROS = 30;
const listar = (erros: string[]) =>
  [...erros.slice(0, MAX_ERROS), ...(erros.length > MAX_ERROS ? [`… e mais ${erros.length - MAX_ERROS}.`] : [])].join("\n");

export async function importarPlanilha(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) return { erro: "Escolha a planilha (.xlsx ou CSV)." };
  if (arquivo.size > LIMITE_BYTES) return { erro: "A planilha passa de 900 KB. Divida em partes." };
  const supabase = (await clienteSessao())!;
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  // .xlsx é um zip: começa com "PK".
  const ehXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b;
  let tabela: string[][];
  try {
    tabela = ehXlsx ? await lerXlsx(bytes) : lerCsv(decodificar(bytes));
  } catch {
    return { erro: "Não foi possível ler a planilha. Salve de novo como .xlsx ou CSV." };
  }
  const { itens, erros } = conferirPlanilha(tabela, Number(hoje().slice(0, 4)));

  // Os códigos de órgão e unidade da planilha viram o id do cadastro daquele ano.
  const { data, error } = await supabase.from("unidades_orcamentarias").select("id, codigo, orgaos(codigo, exercicio)");
  if (error) return { erro: "Não foi possível ler as unidades. Tente de novo." };
  const chave = (ano: number, orgao: string, unidade: string) => `${ano}|${orgao}|${Number(unidade)}`;
  const unidades = new Map(
    (data as unknown as { id: string; codigo: string; orgaos: { codigo: string; exercicio: number } }[]).map((u) => [
      chave(u.orgaos.exercicio, u.orgaos.codigo, u.codigo),
      u.id,
    ]),
  );
  const unidadeDe = (i: Item) => unidades.get(chave(i.destinacao!.exercicio, i.destinacao!.orgao, i.destinacao!.unidade));
  for (const i of itens) {
    if (i.destinacao && !unidadeDe(i)) {
      erros.push(`Linha ${i.linha}: não há a unidade ${i.destinacao.orgao}.${i.destinacao.unidade} no orçamento de ${i.destinacao.exercicio}.`);
    }
  }
  if (erros.length) return { erro: listar(erros) };

  const semDestinacao = itens.filter((i) => i.veiculo.renavam && !i.destinacao).length;
  const resumo = `${itens.length} veículos conferidos${semDestinacao ? `, ${semDestinacao} sem destinação` : ""}.`;
  if (formData.get("modo") !== "importar") return { ok: `${resumo} Nada foi gravado. Escolha "Importar" para gravar.` };

  const resultado = await supabase.rpc("importar_frota", {
    p_itens: itens.map((i) => ({
      ...i,
      destinacao: i.destinacao && { uo_id: unidadeDe(i), data: i.destinacao.data, finalidade: i.destinacao.finalidade },
    })),
  });
  if (resultado.error) {
    return { erro: resultado.error.code === "P0001" ? resultado.error.message : "Não foi possível importar. Tente de novo." };
  }
  revalidatePath("/veiculos");
  return { ok: `${resultado.data} veículos importados.` };
}
