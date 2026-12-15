"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { primeiroErro } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { conferirMes } from "./dados";
import { esquemaEntrega, esquemaMes, esquemaReabrir, mesTerminou } from "./fechamento";

export type Estado = { erro?: string; ok?: string } | undefined;

// P0001 são as travas do banco, escritas para a tela; o resto não sai.
const traduzir = (e: { code: string; message: string }): Estado => ({
  erro:
    e.code === "P0001"
      ? e.message
      : e.code === "42501"
        ? "Você não pode mexer no fechamento. Só o gestor geral fecha o mês."
        : "Não foi possível salvar. Tente de novo.",
});

export async function fecharMes(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaMes.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const mes = String(dados.data.mes);
  if (!mesTerminou(mes, hoje())) return { erro: "O mês ainda não terminou. Feche depois do último dia." };
  const supabase = (await clienteSessao())!;
  // A regra do SIM roda aqui, no servidor: o banco só guarda o resumo e trava o mês.
  const mesConferido = await conferirMes(supabase, mes);
  if (!mesConferido) return { erro: "Não foi possível conferir o mês. Tente de novo." };
  if (mesConferido.pacote.erros.length)
    return { erro: `Há ${mesConferido.pacote.erros.length} erro(s) para corrigir antes de fechar. Veja a lista de erros.` };
  const { error } = await supabase.rpc("fechar_mes", { p_mes: dados.data.mes, p_resumo: mesConferido.pacote.resumo });
  if (error) return traduzir(error);
  revalidatePath("/fechamento", "layout");
  return { ok: "Mês fechado. Agora gere os arquivos." };
}

export async function reabrirMes(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaReabrir.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("reabrir_mes", { p_mes: dados.data.mes, p_motivo: dados.data.motivo });
  if (error) return traduzir(error);
  revalidatePath("/fechamento", "layout");
  return { ok: "Mês reaberto. Lançamentos voltam a ser aceitos." };
}

export async function registrarEntrega(_: Estado, formData: FormData): Promise<Estado> {
  await exigirPapel("gestor_geral");
  const dados = esquemaEntrega.safeParse(Object.fromEntries(formData));
  if (!dados.success) return primeiroErro(dados.error);
  const { error } = await (await clienteSessao())!.rpc("registrar_entrega", {
    p_mes: dados.data.mes,
    p_recebedor: dados.data.recebedor,
    p_data: dados.data.data,
  });
  if (error) return traduzir(error);
  revalidatePath("/fechamento", "layout");
  return { ok: "Entrega registrada. Daqui em diante, só por requerimento ao TCE." };
}
