"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { destinoDe, esquemaPedido, esquemaTratar } from "./caixa";

export type { Estado };

export async function enviarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaPedido.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const p = d.data;
  const { pessoa, unidade } = destinoDe(p.para);
  const { data, erro } = await chamar(
    "enviar_pedido",
    {
      p_tipo: p.tipo, p_para: pessoa, p_unidade: unidade, p_assunto: p.assunto, p_prioridade: p.prioridade, p_prazo: p.prazo || null,
      p_veiculo: p.veiculo || null, p_detalhes: p.detalhes, p_precisa_ate: p.precisa_ate || null,
    },
    "Você não pode enviar pedido por aqui.",
  );
  if (erro) return erro;
  revalidatePath("/caixa");
  redirect(`/caixa/${data}`);
}

export async function tratarPedido(_: Estado, formData: FormData): Promise<Estado> {
  await exigirSessao();
  const d = esquemaTratar.safeParse(Object.fromEntries(formData));
  if (!d.success) return primeiroErro(d.error);
  const { erro } = await chamar(
    "tratar_pedido",
    { p_id: d.data.id, p_acao: d.data.acao, p_para: d.data.para || null, p_comentario: d.data.comentario || null },
    "Só quem recebe o pedido pode tratá-lo.",
  );
  if (erro) return erro;
  revalidatePath(`/caixa/${d.data.id}`);
  revalidatePath("/caixa");
  return { ok: "Registrado." };
}
