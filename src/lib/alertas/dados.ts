import "server-only";
import { um } from "@/lib/frota/comum";
import type { clienteSessao } from "@/lib/supabase/servidor";
import { DIAS_OS, DIAS_VENCIMENTO, montarAlertas, somarDias, type Alerta } from "./alertas";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
export type AlertaTratado = Alerta & { justificativa: string; tratado_em: string; por: string };

const JANELA_ABASTECIMENTO = 90;

/** Os alertas de hoje, separados em abertos e tratados. Null se alguma leitura falhar. */
export async function carregarAlertas(supabase: Banco, hoje: string): Promise<{ abertos: Alerta[]; tratados: AlertaTratado[] } | null> {
  const ate = somarDias(hoje, DIAS_VENCIMENTO);
  const desde = somarDias(hoje, -DIAS_VENCIMENTO);
  const [abastecimentos, contratos, locacoes, cessoes, ordens, veiculos, tratados, presencas, frota] = await Promise.all([
    supabase.from("abastecimentos").select("id, data, veiculo_id, alertas").is("cancelado_em", null).neq("alertas", "{}")
      .gte("data", somarDias(hoje, -JANELA_ABASTECIMENTO)).order("data", { ascending: false }).limit(500),
    supabase.from("contratos").select("id, numero, fim, fornecedores(nome)").lte("fim", ate).gte("fim", desde),
    supabase.from("locacoes").select("id, veiculo_id, numero, fim").not("fim", "is", null).lte("fim", ate).gte("fim", desde),
    supabase.from("cessoes").select("id, veiculo_id, numero, fim_previsto").lte("fim_previsto", ate).gte("fim_previsto", desde),
    supabase.from("os_veiculos").select("os_id, veiculo_id, ordens_servico!inner(numero, data_os, situacao)").is("cancelado_em", null)
      .eq("ordens_servico.situacao", "aberta").order("os_id").limit(1000),
    supabase.from("veiculos_situacao").select("id, placa, modelo, uo_nome").limit(1000),
    supabase.from("alertas_tratados").select("chave, justificativa, tratado_em, tratado_por"),
    supabase.from("presencas_posto").select("id, situacao, distancia_m, registrada_em, fornecedores(nome), condutores(nome)").neq("situacao", "dentro")
      .gte("registrada_em", `${somarDias(hoje, -JANELA_ABASTECIMENTO)}T00:00:00Z`).order("registrada_em", { ascending: false }).limit(200),
    supabase.rpc("frota_ao_vivo"),
  ]);
  if (abastecimentos.error || contratos.error || locacoes.error || cessoes.error || ordens.error || veiculos.error || tratados.error || presencas.error || frota.error) return null;

  const porId = new Map(veiculos.data.map((v) => [v.id, { placa: v.placa ?? v.modelo, secretaria: v.uo_nome ?? "" }]));
  const vistas = new Set<string>();
  const ordensAbertas = ordens.data.flatMap((l) => {
    const o = um(l.ordens_servico as { numero: string; data_os: string } | { numero: string; data_os: string }[] | null);
    if (!o || vistas.has(l.os_id) || o.data_os > somarDias(hoje, -DIAS_OS)) return [];
    vistas.add(l.os_id);
    return [{ id: l.os_id, numero: o.numero, data_os: o.data_os, veiculo_id: l.veiculo_id }];
  });

  const todos = montarAlertas({
    hoje,
    veiculo: (id) => (id ? porId.get(id) : undefined),
    abastecimentos: abastecimentos.data,
    vencimentos: [
      ...contratos.data.map((c) => ({
        chave: `contrato:${c.id}`, rotulo: `${um(c.fornecedores as { nome: string } | { nome: string }[] | null)?.nome ?? "Fornecedor"}, contrato ${c.numero}.`,
        fim: c.fim, veiculo_id: null, href: "/fornecedores",
      })),
      ...locacoes.data.map((l) => ({ chave: `locacao:${l.id}`, rotulo: `Locação, contrato ${l.numero}.`, fim: l.fim!, veiculo_id: l.veiculo_id, href: `/locados/${l.id}` })),
      ...cessoes.data.map((c) => ({ chave: `cessao:${c.id}`, rotulo: `Termo de cessão ${c.numero}.`, fim: c.fim_previsto, veiculo_id: c.veiculo_id, href: `/cedidos/${c.id}` })),
    ],
    ordens: ordensAbertas,
    semSinal: ((frota.data ?? []) as { viagem_id: string; veiculo: string; motorista: string; situacao: string }[])
      .filter((v) => v.situacao === "sem_sinal").map((v) => ({ viagem_id: v.viagem_id, veiculo: v.veiculo, motorista: v.motorista, dia: hoje })),
    presencas: presencas.data.map((p) => ({
      id: p.id, situacao: p.situacao as "fora" | "sem_posicao", distancia_m: p.distancia_m, dia: p.registrada_em.slice(0, 10),
      posto: um(p.fornecedores as { nome: string } | { nome: string }[] | null)?.nome ?? "posto",
      motorista: um(p.condutores as { nome: string } | { nome: string }[] | null)?.nome ?? "Motorista",
    })),
  });

  const feitos = new Map(tratados.data.map((t) => [t.chave, t]));
  const { data: pessoas } = await supabase.from("usuarios").select("id, nome").in("id", [...new Set(tratados.data.map((t) => t.tratado_por).filter((x): x is string => !!x))]);
  const nomes = new Map(pessoas?.map((p) => [p.id, p.nome]));
  return {
    abertos: todos.filter((a) => !feitos.has(a.chave)),
    tratados: todos.flatMap((a) => {
      const t = feitos.get(a.chave);
      return t ? [{ ...a, justificativa: t.justificativa, tratado_em: t.tratado_em, por: nomes.get(t.tratado_por ?? "") ?? "Pessoa da entidade" }] : [];
    }),
  };
}
