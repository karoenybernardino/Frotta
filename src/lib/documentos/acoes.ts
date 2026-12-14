"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import type { Modelo } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { gerarPdf, type Imagem } from "./pdf";

export type Estado = { erro?: string; ok?: string } | undefined;

const FALHOU = { erro: "Não foi possível gerar o PDF. Confira as imagens do timbrado e tente de novo." };

// Prova do timbrado: usa o mesmo caminho dos documentos das próximas etapas
// (protocolo no banco, PDF, Storage).
export async function emitirTesteTimbrado(): Promise<Estado> {
  const pessoa = await exigirPapel("administrador");
  const id = pessoa.entidadeId!;
  const supabase = (await clienteSessao())!;
  const balde = supabase.storage.from("anexos");
  const [entidade, timbrado, anexos] = await Promise.all([
    supabase.from("entidades").select("nome").eq("id", id).single(),
    supabase.from("entidade_timbrado").select("modelo, linha2, rodape").eq("entidade_id", id).maybeSingle(),
    supabase
      .from("anexos")
      .select("categoria, tipo, caminho")
      .in("categoria", ["brasao", "cabecalho", "rodape"])
      .is("removido_em", null)
      .order("criado_em", { ascending: false }),
  ]);
  if (entidade.error || timbrado.error || anexos.error) return FALHOU;
  if (!timbrado.data) return { erro: "Salve os dados da entidade antes de gerar o PDF." };

  const imagem = async (categoria: string): Promise<Imagem | undefined> => {
    const anexo = anexos.data.find((a) => a.categoria === categoria);
    if (!anexo) return undefined;
    const { data, error } = await balde.download(anexo.caminho);
    if (error) throw error;
    return { tipo: anexo.tipo, bytes: new Uint8Array(await data.arrayBuffer()) };
  };

  try {
    const [brasao, cabecalho, imagemRodape] = await Promise.all([imagem("brasao"), imagem("cabecalho"), imagem("rodape")]);
    const titulo = "Teste do papel timbrado";
    const emitido = await supabase.rpc("emitir_documento", {
      p_tipo: "teste_timbrado",
      p_dono_tipo: "entidade",
      p_dono_id: id,
      p_titulo: titulo,
    });
    if (emitido.error) return FALHOU;
    const doc = emitido.data as { id: string; protocolo: string; versao: number; codigo: string; criado_em: string };
    const bytes = await gerarPdf({
      timbrado: {
        ...(timbrado.data as { modelo: Modelo; linha2: string; rodape: string }),
        nome: entidade.data.nome,
        brasao,
        cabecalho,
        imagemRodape,
      },
      titulo,
      paragrafos: [
        "Este documento serve para conferir o cabeçalho, o rodapé e o brasão da entidade.",
        "Todo documento emitido pelo FROTTA sai neste papel, com protocolo, código de conferência e versão.",
      ],
      protocolo: doc.protocolo,
      versao: doc.versao,
      codigo: doc.codigo,
      emitidoEm: dataHora(doc.criado_em),
    });
    const caminho = `${id}/${randomUUID()}`;
    const envio = await balde.upload(caminho, bytes, { contentType: "application/pdf" });
    if (envio.error) return FALHOU;
    const registro = await supabase
      .from("documentos")
      .update({ caminho, sha256: createHash("sha256").update(bytes).digest("hex") })
      .eq("id", doc.id);
    if (registro.error) return FALHOU;
    revalidatePath("/administracao/entidade");
    return { ok: `PDF gerado. Protocolo ${doc.protocolo}.` };
  } catch {
    return FALHOU;
  }
}
