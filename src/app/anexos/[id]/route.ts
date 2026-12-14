import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";

// Entrega o arquivo pelo próprio site, com a sessão da pessoa: o RLS decide quem vê.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigirSessao();
  const { id } = await params;
  const naoAchou = new Response("Arquivo não encontrado.", { status: 404 });
  if (!z.guid().safeParse(id).success) return naoAchou;
  const supabase = (await clienteSessao())!;
  const { data: anexo } = await supabase.from("anexos").select("caminho, tipo, nome_arquivo").eq("id", id).maybeSingle();
  if (!anexo) return naoAchou;
  const { data, error } = await supabase.storage.from("anexos").download(anexo.caminho);
  if (error) return naoAchou;
  return new Response(data, {
    headers: {
      "Content-Type": anexo.tipo,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(anexo.nome_arquivo)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
