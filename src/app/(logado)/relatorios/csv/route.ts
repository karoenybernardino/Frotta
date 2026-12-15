import { exigirPapel } from "@/lib/acesso/sessao";
import { mesValido } from "@/lib/fechamento/fechamento";
import { csv } from "@/lib/relatorios/csv";
import { relatorioAbastecimento, relatorioSim } from "@/lib/relatorios/dados";
import { clienteSessao } from "@/lib/supabase/servidor";

export async function GET(pedido: Request) {
  await exigirPapel("gestor_geral", "controle_interno");
  const p = new URL(pedido.url).searchParams;
  const mes = (p.get("mes") ?? "").replace("-", "");
  if (!mesValido(mes)) return new Response("Informe o mês como AAAA-MM.", { status: 400 });
  const supabase = (await clienteSessao())!;
  const sim = p.get("rel") === "sim";
  const r = sim ? await relatorioSim(supabase, mes) : await relatorioAbastecimento(supabase, mes, p.get("secretaria") ?? "");
  if (!r) return new Response("Não foi possível gerar o relatório.", { status: 500 });
  const nome = `${sim ? "arquivos-sim" : "abastecimento"}-${mes}.csv`;
  return new Response(csv([r.cabecalho, ...r.linhas, ...(r.total ? [r.total] : [])]), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${nome}"` },
  });
}
