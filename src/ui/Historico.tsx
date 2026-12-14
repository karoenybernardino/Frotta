import { autor, dataHora, idsParaNomes, item, rotuloAcao, type Registro } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Painel } from "./Painel";

// Histórico de um cadastro: as linhas da trilha que apontam para ele.
// O RLS só devolve a trilha a administrador e controle interno.
export async function Historico({ ids }: { ids: string[] }) {
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase
    .from("auditoria")
    .select("id, usuario_id, acao, alvo_tabela, alvo_id, antes, depois, ip, criado_em")
    .in("alvo_id", ids)
    .order("criado_em", { ascending: false })
    .order("id", { ascending: false })
    // shortcut: últimas 20; o resto está em Trilha de auditoria.
    .limit(20);
  const registros = (data ?? []) as Registro[];
  const { data: pessoas } = await supabase.from("usuarios").select("id, nome").in("id", idsParaNomes(registros).usuarios);
  const nomes = new Map<string, string>(pessoas?.map((p) => [p.id, p.nome]));

  return (
    <Painel aria-labelledby="t-historico" className="grid gap-2 p-5">
      <h2 id="t-historico" className="text-lg">
        Histórico
      </h2>
      {error ? (
        <p role="alert" className="font-semibold text-erro">
          Não foi possível carregar o histórico.
        </p>
      ) : registros.length === 0 ? (
        <p className="text-muted">Nada registrado ainda.</p>
      ) : (
        <ol className="grid gap-1 text-[13px]">
          {registros.map((r) => (
            <li key={r.id}>
              <span className="tabular-nums text-muted">{dataHora(r.criado_em)}</span> · {autor(r, nomes)} ·{" "}
              {rotuloAcao(r.acao)} · {item(r, nomes)}
            </li>
          ))}
        </ol>
      )}
    </Painel>
  );
}
