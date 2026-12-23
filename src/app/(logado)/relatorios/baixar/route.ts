import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { carregarTimbrado } from "@/lib/documentos/emitir";
import { gerarPdf } from "@/lib/documentos/pdf";
import { mesValido } from "@/lib/fechamento/fechamento";
import { csv } from "@/lib/relatorios/csv";
import { lerFiltros, montar, podeVer, RELATORIOS } from "@/lib/relatorios/pedido";
import { xlsx } from "@/lib/relatorios/xlsx";
import { clienteSessao } from "@/lib/supabase/servidor";

const TIPOS = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

export async function GET(pedido: Request) {
  const pessoa = await exigirSessao();
  const p = Object.fromEntries(new URL(pedido.url).searchParams);
  const formato = (p.formato ?? "csv") as keyof typeof TIPOS;
  if (!Object.hasOwn(TIPOS, formato)) return new Response("Formato desconhecido.", { status: 400 });
  if ([p.mes, p.de].some((m) => m !== undefined && !mesValido(m.replace("-", "")))) return new Response("Informe o mês como AAAA-MM.", { status: 400 });
  const f = lerFiltros(p);
  if (!pessoa.entidadeId || !podeVer(f.rel, pessoa.papeis)) return new Response("Sem permissão para este relatório.", { status: 403 });
  const falhou = () => new Response("Não foi possível gerar o relatório.", { status: 500 });
  const supabase = (await clienteSessao())!;
  const r = await montar(supabase, f);
  if (!r) return falhou();
  if ((await supabase.rpc("registrar_exportacao", { p_relatorio: f.rel })).error) return new Response("Não foi possível registrar na trilha.", { status: 500 });

  const tudo = [r.cabecalho, ...r.linhas, ...(r.total ? [r.total] : [])];
  let corpo: BodyInit;
  if (formato === "pdf") {
    const timbrado = await carregarTimbrado(pessoa.entidadeId);
    if (!timbrado) return falhou();
    corpo = (await gerarPdf({ timbrado, titulo: r.titulo, paragrafos: [r.texto, r.nota], tabela: r, emitidoEm: dataHora(new Date().toISOString()) })) as BodyInit;
  } else {
    corpo = formato === "xlsx" ? (xlsx(tudo, r.numericas) as BodyInit) : csv(tudo);
  }
  return new Response(corpo, {
    headers: { "content-type": TIPOS[formato], "content-disposition": `attachment; filename="${RELATORIOS[f.rel].arquivo}-${f.mes}.${formato}"` },
  });
}
