import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { carregarTimbrado } from "@/lib/documentos/emitir";
import { gerarPdf } from "@/lib/documentos/pdf";
import { csv } from "@/lib/relatorios/csv";
import { xlsx } from "@/lib/relatorios/xlsx";
import { montarDefesa } from "@/lib/relatorios/defesa";
import { GRUPOS_DEFESA, type GrupoDefesa } from "@/lib/relatorios/defesa-grupos";
import { clienteSessao } from "@/lib/supabase/servidor";

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(pedido: Request) {
  const pessoa = await exigirSessao();
  if (!pessoa.entidadeId || !pessoa.papeis.some((p) => p === "gestor_geral" || p === "controle_interno")) return new Response("Sem permissão.", { status: 403 });
  const f = await pedido.formData();
  const veiculo = String(f.get("veiculo") ?? "");
  const de = String(f.get("de") ?? "");
  const ate = String(f.get("ate") ?? "");
  const grupos = f.getAll("grupo").map(String).filter((g): g is GrupoDefesa => Object.hasOwn(GRUPOS_DEFESA, g));
  if (!/^[0-9a-f-]{36}$/.test(veiculo) || !DIA.test(de) || !DIA.test(ate) || de > ate || !grupos.length) {
    return new Response("Escolha o veículo, um período válido e pelo menos um item.", { status: 400 });
  }
  const formato = String(f.get("formato") || "pdf");
  if (!["pdf", "xlsx", "csv"].includes(formato)) return new Response("Formato desconhecido.", { status: 400 });
  const supabase = (await clienteSessao())!;
  const [pacote, timbrado] = await Promise.all([montarDefesa(supabase, veiculo, de, ate, grupos), carregarTimbrado(pessoa.entidadeId)]);
  if (!pacote || !timbrado) return new Response("Não foi possível gerar o pacote.", { status: 500 });
  if ((await supabase.rpc("registrar_defesa", { p_alvo: veiculo })).error) return new Response("Não foi possível registrar na trilha.", { status: 500 });
  const anexo = { "content-disposition": `attachment; filename="defesa-${de}-a-${ate}.${formato}"` };
  if (formato !== "pdf") {
    const { cabecalho, linhas, numericas } = pacote.tabela;
    const tudo = [cabecalho, ...linhas];
    return formato === "csv"
      ? new Response(csv(tudo), { headers: { "content-type": "text/csv; charset=utf-8", ...anexo } })
      : new Response(xlsx(tudo, numericas) as BodyInit, { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ...anexo } });
  }
  const pdf = await gerarPdf({ timbrado, ...pacote, emitidoEm: dataHora(new Date().toISOString()) });
  return new Response(pdf as BodyInit, { headers: { "content-type": "application/pdf", ...anexo } });
}
