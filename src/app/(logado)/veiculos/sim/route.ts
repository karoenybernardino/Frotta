import { exigirPapel } from "@/lib/acesso/sessao";
import { frotaParaSim } from "@/lib/frota/dados-sim";
import { conferirFrota } from "@/lib/sim/frota";
import { clienteSessao } from "@/lib/supabase/servidor";

// Prévia dos arquivos da frota (989 a 994) no modo contabilidade. O fechamento é da etapa 6.
export async function GET(pedido: Request) {
  await exigirPapel("gestor_geral", "controle_interno");
  const mes = (new URL(pedido.url).searchParams.get("mes") ?? "").replace("-", "");
  if (!/^20\d{2}(0[1-9]|1[0-2])$/.test(mes)) return new Response("Informe o mês como AAAAMM.", { status: 400 });
  const supabase = (await clienteSessao())!;
  const [frota, entidade] = await Promise.all([frotaParaSim(supabase, mes), supabase.from("entidades").select("tipo").single()]);
  if (!frota || entidade.error) return new Response("Não foi possível ler a frota.", { status: 500 });
  const pacote = conferirFrota(frota, mes, entidade.data.tipo as "P" | "C");
  const texto = (linhas: string[], status: number) =>
    new Response(linhas.join("\n"), { status, headers: { "content-type": "text/plain; charset=utf-8" } });

  if (pacote.erros.length) {
    const placas = new Map(frota.veiculos.map((v) => [v.id, v.placa ?? v.modelo]));
    const linhas = [...pacote.errosPorVeiculo].flatMap(([id, erros]) =>
      erros.map((e) => `${placas.get(id) ?? "Arquivo"}: ${e.tabela ? `tabela ${e.tabela}, ` : ""}${e.mensagem}`),
    );
    return texto([`Corrija antes de gerar os arquivos de ${mes}:`, "", ...linhas], 422);
  }
  if (!pacote.resumo.length) return texto([`Não há registros da frota para o mês ${mes}.`], 200);
  return new Response(new Uint8Array(pacote.zip), {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${pacote.nome}"` },
  });
}
