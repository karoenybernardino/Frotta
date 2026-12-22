// Cria a prefeitura fictícia da demonstração. Usado pelo script e pelo teste de ponta a ponta.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_ENTIDADE, PERFIS_DEMO } from "./perfis.ts";

const UNIDADE = "de300000-0000-4000-8000-0000000000a1";

export async function semear(banco: SupabaseClient) {
  const ok = async <T>(consulta: PromiseLike<{ data: T; error: { message: string } | null }>) => {
    const { data, error } = await consulta;
    if (error) throw new Error(error.message);
    return data;
  };

  await ok(banco.from("municipios").upsert({ codigo: "998", nome: "Município da Demonstração" }, { ignoreDuplicates: true }));
  await ok(banco.from("entidades").upsert({ id: DEMO_ENTIDADE, municipio_codigo: "998", tipo: "P", nome: "Prefeitura de Demonstração (fictícia)", cnpj: "00000000002054", sigla: "DMO", situacao: "ativa" }, { ignoreDuplicates: true }));
  await ok(banco.from("entidade_modulos").upsert(["combustivel", "manutencao", "multas_sinistros"].map((modulo) => ({ entidade_id: DEMO_ENTIDADE, modulo, ativo: true, motivo: "demonstração" })), { ignoreDuplicates: true }));
  await ok(banco.from("unidades").upsert({ id: UNIDADE, entidade_id: DEMO_ENTIDADE, nome: "Secretaria de Saúde (fictícia)" }, { ignoreDuplicates: true }));

  let motorista = "";
  for (const [papel, p] of Object.entries(PERFIS_DEMO)) {
    // Cada passo confere o que já existe: rodar de novo completa o que faltou.
    const feito = await ok(banco.from("usuarios").select("id").eq("codigo_acesso", p.codigo).maybeSingle());
    let id = (feito as { id: string } | null)?.id;
    if (!id) {
      // Senha aleatória que ninguém vê: a entrada é pela demonstração.
      const { data, error } = await banco.auth.admin.createUser({ email: `${randomUUID()}@login.frotta.invalid`, password: `Aa1${randomUUID()}`, email_confirm: true });
      if (error) throw new Error(error.message);
      id = data.user.id;
      await ok(banco.from("usuarios").insert({ id, entidade_id: DEMO_ENTIDADE, codigo_acesso: p.codigo, nome: `${p.rotulo} (fictício)`, troca_senha_obrigatoria: false }));
      await ok(banco.from("vinculos").insert({ entidade_id: DEMO_ENTIDADE, usuario_id: id, unidade_id: p.comUnidade ? UNIDADE : null, papel }));
    }
    if (papel === "motorista") motorista = id;
  }

  // Veículos, posto e abastecimentos: a chave de serviço não grava nessas tabelas.
  return Boolean(await ok(banco.rpc("semear_demonstracao", { p_motorista: motorista })));
}
