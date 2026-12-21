import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dataHora } from "@/lib/auditoria/auditoria";
import type { Modelo } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { gerarPdf, type DadosDocumento, type Imagem } from "./pdf";

export type Pedido = { tipo: string; donoTipo: string; donoId: string; titulo: string; paragrafos: string[] };

const FALHOU = { erro: "Não foi possível gerar o PDF. Confira as imagens do timbrado e tente de novo." };

/** Nome, textos e imagens do papel timbrado. Null se alguma leitura falhar. */
// O portal público passa o cliente do servidor (sem RLS): por isso toda leitura filtra a entidade.
export async function carregarTimbrado(entidadeId: string, cliente?: SupabaseClient): Promise<DadosDocumento["timbrado"] | null> {
  const supabase = cliente ?? (await clienteSessao())!;
  const balde = supabase.storage.from("anexos");
  const [entidade, timbrado, anexos] = await Promise.all([
    supabase.from("entidades").select("nome").eq("id", entidadeId).single(),
    supabase.from("entidade_timbrado").select("modelo, linha2, rodape").eq("entidade_id", entidadeId).maybeSingle(),
    supabase
      .from("anexos")
      .select("categoria, tipo, caminho")
      .eq("entidade_id", entidadeId)
      .eq("dono_tipo", "entidade")
      .in("categoria", ["brasao", "cabecalho", "rodape"])
      .is("removido_em", null)
      .order("criado_em", { ascending: false }),
  ]);
  if (entidade.error || timbrado.error || anexos.error) return null;

  const imagem = async (categoria: string): Promise<Imagem | undefined> => {
    const anexo = anexos.data.find((a) => a.categoria === categoria);
    if (!anexo) return undefined;
    const { data, error } = await balde.download(anexo.caminho);
    if (error) throw error;
    return { tipo: anexo.tipo, bytes: new Uint8Array(await data.arrayBuffer()) };
  };
  try {
    const [brasao, cabecalho, imagemRodape] = await Promise.all([imagem("brasao"), imagem("cabecalho"), imagem("rodape")]);
    const t = (timbrado.data ?? { modelo: "centro", linha2: "", rodape: "" }) as { modelo: Modelo; linha2: string; rodape: string };
    return { ...t, nome: entidade.data.nome, brasao, cabecalho, imagemRodape };
  } catch {
    return null;
  }
}

// Um documento no timbrado da entidade: protocolo no banco, PDF, Storage.
export async function emitir(entidadeId: string, pedido: Pedido): Promise<{ erro: string } | { protocolo: string }> {
  const supabase = (await clienteSessao())!;
  const balde = supabase.storage.from("anexos");
  const timbrado = await carregarTimbrado(entidadeId);
  if (!timbrado) return FALHOU;

  try {
    const emitido = await supabase.rpc("emitir_documento", {
      p_tipo: pedido.tipo,
      p_dono_tipo: pedido.donoTipo,
      p_dono_id: pedido.donoId,
      p_titulo: pedido.titulo,
    });
    if (emitido.error) return FALHOU;
    const doc = emitido.data as { id: string; protocolo: string; versao: number; codigo: string; criado_em: string };
    const bytes = await gerarPdf({
      timbrado,
      titulo: pedido.titulo,
      paragrafos: pedido.paragrafos,
      protocolo: doc.protocolo,
      versao: doc.versao,
      codigo: doc.codigo,
      emitidoEm: dataHora(doc.criado_em),
    });
    const caminho = `${entidadeId}/${randomUUID()}`;
    const envio = await balde.upload(caminho, bytes, { contentType: "application/pdf" });
    if (envio.error) return FALHOU;
    const registro = await supabase
      .from("documentos")
      .update({ caminho, sha256: createHash("sha256").update(bytes).digest("hex") })
      .eq("id", doc.id);
    return registro.error ? FALHOU : { protocolo: doc.protocolo };
  } catch {
    return FALHOU;
  }
}
