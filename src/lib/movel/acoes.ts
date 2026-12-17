"use server";

import { exigirPapel } from "@/lib/acesso/sessao";
import { chamar } from "@/lib/uso/rpc";
import { esquemaOcorrencia, type Ocorrencia } from "./fila";

export type Resultado = { ok: true } | { ok: false; erro: string; definitivo: boolean };

/** Chamada pela fila do aparelho. `definitivo`: o servidor entendeu e recusou; repetir não adianta. */
export async function enviarOcorrencia(o: Ocorrencia): Promise<Resultado> {
  await exigirPapel("motorista");
  const d = esquemaOcorrencia.safeParse(o);
  if (!d.success) return { ok: false, erro: d.error.issues[0]?.message ?? "Dados inválidos.", definitivo: true };
  const { erro } = await chamar(
    "registrar_ocorrencia",
    { p_chave: d.data.chave, p_veiculo: d.data.veiculo, p_tipo: d.data.tipo, p_descricao: d.data.descricao, p_ocorreu_em: d.data.ocorreu_em },
    "Só motorista com cadastro registra ocorrência.",
  );
  if (erro) return { ok: false, erro: erro.erro ?? "Não foi possível enviar.", definitivo: !erro.erro?.startsWith("Não foi possível") };
  return { ok: true };
}
