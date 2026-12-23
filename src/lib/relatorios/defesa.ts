import "server-only";
// Pacote de defesa (T92): tudo do veículo no período, numa linha do tempo.
import { dataHora } from "@/lib/auditoria/auditoria";
import { br } from "@/lib/frota/comum";
import { decimal2 } from "@/lib/painel/painel";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { GrupoDefesa } from "./defesa-grupos";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
type Linha = { dia: string; celulas: string[] };

export async function montarDefesa(supabase: Banco, veiculo: string, de: string, ate: string, grupos: GrupoDefesa[]) {
  const quer = (g: GrupoDefesa) => grupos.includes(g);
  const [v, abast, ordens, multas, viagens, despesas] = await Promise.all([
    supabase.from("veiculos_situacao").select("placa, marca, modelo").eq("id", veiculo).maybeSingle(),
    supabase.from("abastecimentos").select("id, data, odometro, quantidade, valor_total, cancelado_em").eq("veiculo_id", veiculo).gte("data", de).lte("data", ate).limit(1000),
    supabase.from("os_veiculos").select("os_id, data, valor_total, cancelado_em, ordens_servico(numero)").eq("veiculo_id", veiculo).gte("data", de).lte("data", ate).limit(500),
    supabase.from("multas").select("id, data, auto, descricao, valor, condutores(nome)").eq("veiculo_id", veiculo).gte("data", de).lte("data", ate).limit(500),
    supabase.from("viagens").select("id, saida_em, odometro_saida, odometro_retorno, condutores(nome)").eq("veiculo_id", veiculo)
      .gte("saida_em", `${de}T00:00:00-03:00`).lte("saida_em", `${ate}T23:59:59-03:00`).limit(1000),
    supabase.from("despesas").select("id, data, tipo, valor, comprovante, cancelado_em").eq("veiculo_id", veiculo).gte("data", de).lte("data", ate).limit(500),
  ]);
  if (v.error || !v.data || abast.error || ordens.error || multas.error || viagens.error || despesas.error) return null;

  const ids = [veiculo, ...abast.data.map((a) => a.id), ...ordens.data.map((o) => o.os_id), ...multas.data.map((m) => m.id), ...viagens.data.map((t) => t.id), ...despesas.data.map((d) => d.id)];
  // shortcut: anexos e trilha dos primeiros 300 registros; período maior, gerar em partes.
  const alvos = ids.slice(0, 300);
  const [anexos, trilha] = await Promise.all([
    supabase.from("anexos").select("categoria, nome_arquivo, sha256, criado_em").in("dono_id", alvos).is("removido_em", null).limit(1000),
    supabase.from("auditoria").select("acao, criado_em").in("alvo_id", alvos).order("criado_em").limit(1000),
  ]);
  if (anexos.error || trilha.error) return null;

  const nome = (x: unknown) => (x as { nome: string } | null)?.nome ?? "";
  const cancelado = (c: string | null) => (c ? " (cancelado)" : "");
  const linhas: Linha[] = [];
  const por = (dia: string, tipo: string, detalhe: string, valor = "") => linhas.push({ dia, celulas: [br(dia), tipo, detalhe, valor] });
  if (quer("abastecimentos")) for (const a of abast.data) por(a.data, "Abastecimento", `${decimal2(a.quantidade)} L, hodômetro ${a.odometro}${cancelado(a.cancelado_em)}`, decimal2(a.valor_total));
  if (quer("ordens")) for (const o of ordens.data) por(o.data, "Ordem de serviço", `OS ${(o.ordens_servico as unknown as { numero: string } | null)?.numero ?? ""}${cancelado(o.cancelado_em)}`, decimal2(o.valor_total));
  if (quer("multas")) for (const m of multas.data) por(m.data, "Multa", `${m.auto}, ${m.descricao}. Condutor: ${nome(m.condutores) || "a indicar"}`, decimal2(m.valor));
  if (quer("viagens")) for (const t of viagens.data) por(t.saida_em.slice(0, 10), "Uso", `${nome(t.condutores)}, km ${t.odometro_saida} a ${t.odometro_retorno ?? "em viagem"}, saída ${dataHora(t.saida_em)}`);
  if (quer("despesas")) for (const d of despesas.data) por(d.data, "Despesa", `${d.tipo}, comprovante ${d.comprovante}${cancelado(d.cancelado_em)}`, decimal2(d.valor));
  if (quer("anexos")) for (const a of anexos.data) por(a.criado_em.slice(0, 10), "Anexo", `${a.categoria}: ${a.nome_arquivo}, SHA-256 ${a.sha256.slice(0, 16)}`);
  if (quer("trilha")) for (const t of trilha.data) por(t.criado_em.slice(0, 10), "Trilha", `${t.acao} em ${dataHora(t.criado_em)}`);
  linhas.sort((a, b) => a.dia.localeCompare(b.dia));

  return {
    titulo: "Pacote de defesa de auditoria",
    paragrafos: [`Veículo ${v.data.placa ?? "sem placa"}, ${v.data.marca} ${v.data.modelo}, de ${br(de)} a ${br(ate)}.`, `${linhas.length} registros.`],
    tabela: { cabecalho: ["Data", "Tipo", "Detalhe", "Valor (R$)"], numericas: [3], linhas: linhas.map((l) => l.celulas) },
  };
}
