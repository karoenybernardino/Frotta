import { clienteServico } from "@/lib/supabase/servidor";
import { hashDaChave } from "@/lib/transparencia/chave";
import { RECURSOS_API } from "@/lib/transparencia/regras";

const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status, headers: { "cache-control": "no-store" } });

// API de leitura (decisão 0010). A entidade sai da chave, nunca do pedido.
// shortcut: sem limite de chamadas por minuto; pôr quando houver uso de verdade.
export async function GET(pedido: Request, { params }: { params: Promise<{ recurso: string }> }) {
  const { recurso } = await params;
  if (!(RECURSOS_API as readonly string[]).includes(recurso)) return erro(404, `Recurso desconhecido. Use: ${RECURSOS_API.join(", ")}.`);
  const chave = /^Bearer (frt_[A-Za-z0-9_-]{20,100})$/.exec(pedido.headers.get("authorization") ?? "")?.[1];
  if (!chave) return erro(401, "Envie a chave em Authorization: Bearer.");
  const pagina = Number(new URL(pedido.url).searchParams.get("pagina") ?? 1);
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > 10_000) return erro(400, "Página inválida.");
  const banco = clienteServico();
  if (!banco) return erro(503, "API indisponível.");
  const { data, error } = await banco.rpc("api_ler", { p_hash: hashDaChave(chave), p_recurso: recurso, p_pagina: pagina });
  if (error) return erro(500, "Não foi possível ler os dados.");
  if (data === null) return erro(401, "Chave inválida ou revogada.");
  return Response.json({ pagina, dados: data }, { headers: { "cache-control": "no-store" } });
}
