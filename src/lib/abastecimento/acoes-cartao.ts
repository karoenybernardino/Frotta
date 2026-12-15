"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { decodificar, lerCsv, LIMITE_BYTES } from "@/lib/frota/planilha";
import { lerXlsx } from "@/lib/frota/xlsx";
import { clienteSessao } from "@/lib/supabase/servidor";
import { calcularAlertas, precoDoContrato, type Leitura } from "./alertas";
import { CAMPOS, ehErro, normalizarLinha, sugerirMapa, validarMapa, type ErroLinha, type LinhaCartao, type Mapa } from "./cartao";
import { contratosComPreco, limitesDaEntidade } from "./dados";

const MAX_LINHAS = 6000;

export type ResultadoCartao =
  | { erro: string }
  | { passo: "ler"; cabecalho: string[]; mapa: Mapa; amostra: string[][]; linhas: number }
  | { passo: "resultado"; lidas: number; aceitas: number; recusadas: ErroLinha[]; gravado: boolean };

const falha = (erro: string) => ({ erro });

async function lerArquivo(arquivo: unknown): Promise<string[][] | { erro: string }> {
  if (!(arquivo instanceof File) || !arquivo.size) return falha("Escolha o arquivo do cartão (.xlsx ou CSV).");
  if (arquivo.size > LIMITE_BYTES) return falha("O arquivo passa de 900 KB. Divida em partes.");
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  try {
    return bytes[0] === 0x50 && bytes[1] === 0x4b ? await lerXlsx(bytes) : lerCsv(decodificar(bytes));
  } catch {
    return falha("Não foi possível ler o arquivo. Salve de novo como .xlsx ou CSV.");
  }
}

/** Leituras já gravadas dos veículos na janela do arquivo, em páginas de 1000 (RLS filtra a entidade). */
async function jaGravadas(supabase: NonNullable<Awaited<ReturnType<typeof clienteSessao>>>, ids: string[], de: string, ate: string) {
  const mapa = new Map<string, Leitura[]>();
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase
      .from("abastecimentos")
      .select("veiculo_id, data, hora, odometro, quantidade::text")
      .in("veiculo_id", ids)
      .is("cancelado_em", null)
      .gte("data", de)
      .lte("data", ate)
      .order("id")
      .range(i, i + 999);
    if (error) throw new Error("leitura");
    for (const a of data as unknown as (Leitura & { veiculo_id: string })[]) {
      mapa.set(a.veiculo_id, [...(mapa.get(a.veiculo_id) ?? []), { ...a, hora: a.hora?.slice(0, 5) ?? null }]);
    }
    if (data.length < 1000) return mapa;
  }
}

const recuo = (iso: string, dias: number) => new Date(Date.parse(`${iso}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

export async function processarCartao(formData: FormData): Promise<ResultadoCartao> {
  const pessoa = await exigirPapel("gestor_geral");
  const tabela = await lerArquivo(formData.get("arquivo"));
  if ("erro" in tabela) return tabela;
  const [cabecalho = [], ...dados] = tabela;
  const corpo = dados.filter((l) => l.some((c) => c.trim()));
  if (!cabecalho.length || !corpo.length) return falha("O arquivo está vazio ou sem linhas de dados.");
  if (corpo.length > MAX_LINHAS) return falha("O arquivo tem mais de 6.000 linhas. Divida em partes.");

  const supabase = (await clienteSessao())!;
  const fornecedor = String(formData.get("fornecedor_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(fornecedor)) return falha("Escolha a administradora do cartão.");
  const passo = String(formData.get("passo") ?? "ler");

  if (passo === "ler") {
    const { data } = await supabase.from("mapeamentos_cartao").select("colunas").eq("fornecedor_id", fornecedor).maybeSingle();
    const guardado = (data?.colunas ?? {}) as Mapa;
    const valido = Object.keys(guardado).length > 0 && validarMapa(guardado, cabecalho) === null;
    return { passo: "ler", cabecalho, mapa: valido ? guardado : sugerirMapa(cabecalho), amostra: corpo.slice(0, 3), linhas: corpo.length };
  }

  let mapa: Mapa;
  try {
    mapa = JSON.parse(String(formData.get("mapa") ?? "{}")) as Mapa;
  } catch {
    return falha("Escolha as colunas de novo.");
  }
  mapa = Object.fromEntries(CAMPOS.filter((c) => mapa[c.id]).map((c) => [c.id, mapa[c.id]])) as Mapa;
  const erroMapa = validarMapa(mapa, cabecalho);
  if (erroMapa) return falha(erroMapa);

  // 1) cada linha no formato do lançamento; a primeira de dados é a linha 2 do arquivo
  const recusadas: ErroLinha[] = [];
  const boas: LinhaCartao[] = [];
  dados.forEach((l, i) => {
    if (!l.some((c) => c.trim())) return;
    const r = normalizarLinha(Object.fromEntries(cabecalho.map((h, k) => [h, l[k] ?? ""])), mapa, i + 2);
    if (ehErro(r)) recusadas.push(r);
    else boas.push(r);
  });

  // 2) placa -> veículo, numa consulta só
  const placas = [...new Set(boas.map((b) => b.placa))];
  const { data: veiculos, error: erroVeiculos } = placas.length
    ? await supabase.from("veiculos").select("id, placa").in("placa", placas)
    : { data: [], error: null };
  if (erroVeiculos) return falha("Não foi possível ler os veículos. Tente de novo.");
  const idDe = new Map((veiculos ?? []).map((v) => [v.placa, v.id]));

  const itens: (LinhaCartao & { veiculo_id: string })[] = [];
  for (const b of boas) {
    const id = idDe.get(b.placa);
    if (id) itens.push({ ...b, veiculo_id: id });
    else recusadas.push({ linha: b.linha, placa: b.placa, motivo: "Placa não cadastrada na frota. Cadastre o veículo e importe de novo." });
  }

  // 3) alertas (avisam, não travam), com o que já está no banco e as linhas anteriores do arquivo
  let alertasPorLinha = new Map<number, string[]>();
  if (itens.length) {
    try {
      const datas = itens.map((i) => i.data).sort();
      const [gravadas, contratos, limites] = await Promise.all([
        jaGravadas(supabase, [...new Set(itens.map((i) => i.veiculo_id))], recuo(datas[0]!, 7), datas.at(-1)!),
        contratosComPreco(supabase),
        limitesDaEntidade(supabase),
      ]);
      const ordem = (a: Leitura, b: Leitura) => `${b.data}${b.hora ?? ""}`.localeCompare(`${a.data}${a.hora ?? ""}`);
      for (const i of [...itens].sort((a, b) => `${a.data}${a.hora ?? ""}${a.odometro}`.localeCompare(`${b.data}${b.hora ?? ""}${b.odometro}`))) {
        const antes = [...(gravadas.get(i.veiculo_id) ?? [])].sort(ordem);
        const nova: Leitura = { data: i.data, hora: i.hora, odometro: i.odometro, quantidade: i.quantidade.toFixed(3) };
        const lista = calcularAlertas(
          { ...nova, preco_unitario: i.preco.toFixed(2) }, antes,
          precoDoContrato(contratos, fornecedor, i.data, i.combustivel), limites,
        );
        alertasPorLinha.set(i.linha, lista);
        gravadas.set(i.veiculo_id, [...antes, nova]);
      }
    } catch {
      alertasPorLinha = new Map(); // sem alerta é melhor que sem importação; o banco mantém as travas
    }
  }

  const gravar = passo === "importar";
  const { data: r, error } = await supabase.rpc("importar_abastecimentos", {
    p_itens: itens.map((i) => ({ ...i, alertas: alertasPorLinha.get(i.linha) ?? [] })),
    p_fornecedor: fornecedor,
    p_gravar: gravar,
  });
  if (error) {
    return falha(
      error.code === "P0001" ? error.message
        : error.code === "42501" ? "Você não pode importar aqui. Confira o módulo de combustível e o seu perfil."
        : "Não foi possível importar. Tente de novo.",
    );
  }
  const resultado = r as unknown as { aceitas: number; recusadas: { linha: number; motivo: string }[] };
  const placaDe = new Map(itens.map((i) => [i.linha, i.placa]));
  for (const x of resultado.recusadas) recusadas.push({ linha: x.linha, placa: placaDe.get(x.linha) ?? "", motivo: x.motivo });

  if (gravar) {
    await supabase.from("mapeamentos_cartao").upsert({ entidade_id: pessoa.entidadeId, fornecedor_id: fornecedor, colunas: mapa } as never, { onConflict: "entidade_id,fornecedor_id" });
    revalidatePath("/abastecimentos");
  }
  return { passo: "resultado", lidas: corpo.length, aceitas: resultado.aceitas, recusadas: recusadas.sort((a, b) => a.linha - b.linha), gravado: gravar };
}
