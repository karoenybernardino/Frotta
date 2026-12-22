// Cria a prefeitura fictícia da demonstração. Usado pelo script e pelo teste de ponta a ponta.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_ENTIDADE, PERFIS_DEMO } from "./perfis.ts";

const UNIDADE = "de300000-0000-4000-8000-0000000000a1";
const CPF_FICTICIO = "52998224725";
const dia = (d: Date) => d.toISOString().slice(0, 10);

export async function semear(banco: SupabaseClient, hoje = new Date()) {
  const ok = async <T>(consulta: PromiseLike<{ data: T; error: { message: string } | null }>) => {
    const { data, error } = await consulta;
    if (error) throw new Error(error.message);
    return data;
  };

  const existente = await ok(banco.from("entidades").select("id").eq("id", DEMO_ENTIDADE).maybeSingle());
  if (existente) return false;

  const ano = hoje.getUTCFullYear();
  await ok(banco.from("municipios").upsert({ codigo: "998", nome: "Município da Demonstração" }, { ignoreDuplicates: true }));
  await ok(banco.from("entidades").insert({ id: DEMO_ENTIDADE, municipio_codigo: "998", tipo: "P", nome: "Prefeitura de Demonstração (fictícia)", cnpj: "00000000002054", sigla: "DMO", situacao: "ativa" }));
  await ok(banco.from("entidade_modulos").insert(["combustivel", "manutencao", "multas_sinistros"].map((modulo) => ({ entidade_id: DEMO_ENTIDADE, modulo, ativo: true, motivo: "demonstração" }))));
  await ok(banco.from("unidades").insert({ id: UNIDADE, entidade_id: DEMO_ENTIDADE, nome: "Secretaria de Saúde (fictícia)" }));

  for (const [papel, p] of Object.entries(PERFIS_DEMO)) {
    // Senha aleatória que ninguém vê: a entrada é pela demonstração.
    const { data, error } = await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: `Aa1${randomUUID()}`, email_confirm: true });
    if (error) throw new Error(error.message);
    const id = data.user.id;
    await ok(banco.from("usuarios").insert({ id, entidade_id: DEMO_ENTIDADE, codigo_acesso: p.codigo, nome: `${p.rotulo} (fictício)`.slice(0, 200), troca_senha_obrigatoria: false }));
    await ok(banco.from("vinculos").insert({ entidade_id: DEMO_ENTIDADE, usuario_id: id, unidade_id: p.comUnidade ? UNIDADE : null, papel }));
    if (papel === "motorista") {
      await ok(banco.from("condutores").insert({ entidade_id: DEMO_ENTIDADE, unidade_id: UNIDADE, usuario_id: id, nome: "Motorista Fictício", matricula: "1001", vinculo: "efetivo", cpf: CPF_FICTICIO, rg: "0000000", cnh_numero: "00000000000", cnh_categoria: "D", primeira_habilitacao: "2015-01-10", cnh_validade: `${ano + 3}-01-10` }));
    }
  }

  const posto = randomUUID();
  await ok(banco.from("fornecedores").insert({ id: posto, entidade_id: DEMO_ENTIDADE, tipo: "posto", tipo_doc: "1", documento: "00000000000191", nome: "Posto Fictício" }));
  const orgao = randomUUID();
  const uo = randomUUID();
  await ok(banco.from("orgaos").insert({ id: orgao, entidade_id: DEMO_ENTIDADE, exercicio: ano, codigo: "10", nome: "Saúde (fictício)" }));
  await ok(banco.from("unidades_orcamentarias").insert({ id: uo, entidade_id: DEMO_ENTIDADE, orgao_id: orgao, codigo: "1001", nome: "Fundo de Saúde (fictício)" }));

  const veiculos = [["Fiat", "Ambulância Ducato", "FRT1A01"], ["Volkswagen", "Gol", "FRT1A02"], ["Mercedes", "Ônibus escolar", "FRT1A03"], ["Toyota", "Hilux", "FRT1A04"], ["Fiat", "Strada", "FRT1A05"], ["Chevrolet", "Onix", "FRT1A06"]]
    .map(([marca, modelo, placa]) => ({ id: randomUUID(), destinacao: randomUUID(), marca, modelo, placa }));
  await ok(banco.from("veiculos").insert(veiculos.map((v) => ({ id: v.id, entidade_id: DEMO_ENTIDADE, marca: v.marca, modelo: v.modelo, placa: v.placa, ano_fabricacao: 2022, ano_modelo: 2022, combustivel: "D", tipo_veiculo: "Z", vinculacao: "P", data_entrada: `${ano}-01-01`, odometro: 10000 }))));
  await ok(banco.from("destinacoes").insert(veiculos.map((v) => ({ id: v.destinacao, entidade_id: DEMO_ENTIDADE, veiculo_id: v.id, uo_id: uo, exercicio: ano, data_inclusao: `${ano}-01-02`, odometro: 10000, finalidade: "2", referencia: ano * 100 + 1 }))));

  // Um abastecimento por semana nos últimos 2 meses, sem sair do exercício.
  const semanas = [8, 7, 6, 5, 4, 3, 2, 1].map((n) => new Date(hoje.getTime() - n * 7 * 86_400_000)).filter((d) => dia(d) >= `${ano}-01-02`);
  if (semanas.length) {
    await ok(banco.from("abastecimentos").insert(veiculos.flatMap((v, i) => semanas.map((d, s) => ({
      entidade_id: DEMO_ENTIDADE, veiculo_id: v.id, destinacao_id: v.destinacao, fornecedor_id: posto, data: dia(d), odometro: 10000 + (s + 1) * (300 + i * 20), combustivel: "D", unidade_medida: "1",
      quantidade: 40, preco_unitario: 6, valor_total: 240, tipo_pagamento: "1", cpf_responsavel: CPF_FICTICIO, nome_responsavel: "Servidor Fictício", empenho: "DEMO", referencia: Number(dia(d).slice(0, 7).replace("-", "")),
    })))));
  }
  return true;
}
