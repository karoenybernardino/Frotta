import { dataHora } from "@/lib/auditoria/auditoria";
import { carregarTimbrado } from "@/lib/documentos/emitir";
import { gerarPdf } from "@/lib/documentos/pdf";
import { hoje } from "@/lib/entidade/regras";
import { dadosDoPortal, entidadeDoPortal } from "@/lib/portal/dados";
import { ehAgrupar, ehRecurso, mesDoPortal, tabela, tabelaGastos, type Gasto } from "@/lib/portal/regras";
import { csv } from "@/lib/relatorios/csv";
import { ods } from "@/lib/relatorios/ods";
import { clienteServico } from "@/lib/supabase/servidor";

const TIPOS = {
  json: "application/json; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  pdf: "application/pdf",
};
const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status });

// Dados abertos do portal (Lei 12.527, art. 8º, § 3º): sem senha, JSON por padrão.
export async function GET(pedido: Request, { params }: { params: Promise<{ cnpj: string; recurso: string }> }) {
  const { cnpj, recurso } = await params;
  const p = new URL(pedido.url).searchParams;
  const formato = (p.get("formato") ?? "json") as keyof typeof TIPOS;
  if (!ehRecurso(recurso) || !Object.hasOwn(TIPOS, formato)) return erro(404, "Recurso ou formato desconhecido.");
  const mes = mesDoPortal(p.get("mes") ?? undefined, hoje());
  const [entidade, dados] = await Promise.all([entidadeDoPortal(cnpj), dadosDoPortal(cnpj, recurso, mes)]);
  if (!entidade || !dados) return erro(404, "Portal fora do ar.");

  const cabecalhos: Record<string, string> = { "content-type": TIPOS[formato] };
  if (formato === "json") return new Response(JSON.stringify({ atualizado_em: new Date().toISOString(), dados }), { headers: cabecalhos });

  const ver = p.get("ver") ?? undefined;
  const r = recurso === "gastos" && ehAgrupar(ver) ? tabelaGastos(dados as Gasto[], ver, mes) : tabela(recurso, dados);
  const placa = p.get("placa");
  const linhas = placa ? r.linhas.filter((l) => l[0] === placa) : r.linhas;
  cabecalhos["content-disposition"] = `attachment; filename="${placa && /^[A-Z0-9]{7}$/.test(placa) ? `ficha-${placa}` : recurso}.${formato}"`;
  if (formato === "csv") return new Response(csv([r.cabecalho, ...linhas]), { headers: cabecalhos });
  if (formato === "ods") return new Response(ods([r.cabecalho, ...linhas]) as BodyInit, { headers: cabecalhos });

  const servico = clienteServico();
  const timbrado = servico && (await carregarTimbrado(entidade.id, servico));
  if (!timbrado) return erro(503, "Não foi possível gerar o PDF agora.");
  const emitidoEm = dataHora(new Date().toISOString());
  if (placa) {
    const ficha = linhas[0];
    if (recurso !== "veiculos" || !ficha) return erro(404, "Veículo não encontrado.");
    const pdf = await gerarPdf({ timbrado, titulo: `Ficha pública do veículo ${placa}`, paragrafos: r.cabecalho.map((c, i) => `${c}: ${ficha[i] || "não se aplica"}`), emitidoEm });
    return new Response(pdf as BodyInit, { headers: cabecalhos });
  }
  const pdf = await gerarPdf({ timbrado, titulo: r.titulo, paragrafos: [r.texto, r.nota], tabela: { ...r, linhas }, emitidoEm });
  return new Response(pdf as BodyInit, { headers: cabecalhos });
}
