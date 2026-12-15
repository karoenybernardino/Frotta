import { createHash } from "node:crypto";
import { exigirPapel } from "@/lib/acesso/sessao";
import { conferirMes } from "@/lib/fechamento/dados";
import { mesValido, resumoMudou } from "@/lib/fechamento/fechamento";
import { clienteSessao } from "@/lib/supabase/servidor";

const texto = (linhas: string[], status: number) =>
  new Response(linhas.join("\n"), { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// O .zip do mês fechado, no modo contabilidade. Cada geração fica registrada com o SHA-256 do arquivo.
export async function GET(pedido: Request) {
  await exigirPapel("gestor_geral");
  const mes = (new URL(pedido.url).searchParams.get("mes") ?? "").replace("-", "");
  if (!mesValido(mes)) return texto(["Informe o mês como AAAAMM."], 400);
  const supabase = (await clienteSessao())!;
  const conferido = await conferirMes(supabase, mes);
  if (!conferido) return texto(["Não foi possível ler a frota."], 500);
  const { pacote, fechamento } = conferido;

  if (!fechamento) return texto(["Feche o mês antes de gerar os arquivos."], 409);
  if (pacote.erros.length) return texto(["Há erros no mês. Reabra o fechamento e corrija."], 422);
  if (resumoMudou(fechamento.resumo, pacote.resumo))
    return texto(["Os dados do mês mudaram depois do fechamento. Reabra o fechamento, confira e feche de novo."], 409);
  if (!pacote.resumo.length) return texto(["Não há registros da frota neste mês."], 200);

  const zip = new Uint8Array(pacote.zip);
  const { error } = await supabase.rpc("registrar_pacote", {
    p_mes: Number(mes),
    p_nome: pacote.nome,
    p_sha256: createHash("sha256").update(zip).digest("hex"),
    p_resumo: pacote.resumo,
  });
  if (error) return texto(["Não foi possível registrar o pacote. Tente de novo."], 500);
  return new Response(zip, {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${pacote.nome}"` },
  });
}
