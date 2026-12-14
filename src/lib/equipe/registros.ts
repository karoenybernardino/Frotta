import "server-only";
import { autor, dataHora, item, rotuloAcao, type Registro } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { aplicarTipo, tipoDoRegistro, type esquemaFiltrosRegistros } from "./regras";

export type Filtros = ReturnType<typeof esquemaFiltrosRegistros.parse>;

const motivoDe = ({ depois }: Registro) => (typeof depois?.motivo === "string" ? `. Motivo: ${depois.motivo}` : "");

// O que a equipe FROTTA fez (E09). Três consultas, sem laço no banco.
export async function buscarRegistros({ tipo, cliente }: Pick<Filtros, "tipo" | "cliente">, inicio: number, fim: number) {
  const supabase = (await clienteSessao())!;
  const [equipe, entidades] = await Promise.all([
    supabase.from("equipe").select("usuario_id, nome"),
    supabase.from("entidades").select("id, nome").order("nome"),
  ]);
  if (equipe.error || entidades.error) return null;

  let consulta = supabase
    .from("auditoria")
    .select("id, entidade_id, usuario_id, acao, alvo_tabela, alvo_id, antes, depois, ip, criado_em", { count: "exact" })
    // Só a equipe: com autorização de suporte o RLS também mostraria o que o cliente fez.
    .in("usuario_id", equipe.data.map((e) => e.usuario_id));
  if (cliente) consulta = consulta.eq("entidade_id", cliente);
  if (tipo) consulta = aplicarTipo(consulta, tipo);
  const { data, count, error } = await consulta
    .order("criado_em", { ascending: false })
    .order("id", { ascending: false })
    .range(inicio, fim);
  // PGRST103: a página pedida passou do fim.
  if (error && error.code !== "PGRST103") return null;

  const nomes = new Map<string, string>(equipe.data.map((e) => [e.usuario_id, e.nome]));
  const clientes = new Map<string, string>(entidades.data.map((e) => [e.id, e.nome]));
  const linhas = ((data ?? []) as (Registro & { entidade_id: string | null })[]).map((r) => ({
    id: r.id,
    quando: dataHora(r.criado_em),
    quem: autor(r, nomes),
    cliente: clientes.get(r.entidade_id ?? "") ?? "—",
    tipo: tipoDoRegistro(r),
    oQue: `${rotuloAcao(r.acao)}: ${item(r, nomes)}${motivoDe(r)}`,
  }));
  return { linhas, total: count ?? 0, entidades: entidades.data };
}
