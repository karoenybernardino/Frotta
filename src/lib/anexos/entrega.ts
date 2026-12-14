import "server-only";
import { clienteSessao } from "@/lib/supabase/servidor";

export const naoAchou = () => new Response("Arquivo não encontrado.", { status: 404 });

// Entrega o arquivo pelo próprio site, com a sessão da pessoa: o RLS decide quem vê.
export async function entregar(caminho: string, tipo: string, nome: string) {
  const { data, error } = await (await clienteSessao())!.storage.from("anexos").download(caminho);
  if (error) return naoAchou();
  return new Response(data, {
    headers: {
      "Content-Type": tipo,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
