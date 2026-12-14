import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { entregar, naoAchou } from "@/lib/anexos/entrega";
import { clienteSessao } from "@/lib/supabase/servidor";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) return naoAchou();
  const { data } = await (await clienteSessao())!
    .from("anexos")
    .select("caminho, tipo, nome_arquivo")
    .eq("id", id)
    .maybeSingle();
  return data ? entregar(data.caminho, data.tipo, data.nome_arquivo) : naoAchou();
}
