import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Contas do Auth, sempre com a chave de serviço. Quem chama já conferiu a permissão.

// E-mail interno aleatório: nunca o e-mail real (plano, 5.2).
export async function criarConta(servico: SupabaseClient, senha: string) {
  const { data, error } = await servico.auth.admin.createUser({
    email: `${crypto.randomUUID()}@login.frotta.invalid`,
    password: senha,
    email_confirm: true,
  });
  return error ? null : data.user.id;
}

// Grava a senha provisória; apaga o segundo fator antes, se pedido (celular perdido).
export async function gravarSenhaProvisoria(servico: SupabaseClient, id: string, senha: string, zerarFator: boolean) {
  if (zerarFator) {
    const { data, error } = await servico.auth.admin.mfa.listFactors({ userId: id });
    if (error) return false;
    for (const f of data.factors) {
      if ((await servico.auth.admin.mfa.deleteFactor({ id: f.id, userId: id })).error) return false;
    }
  }
  return !(await servico.auth.admin.updateUserById(id, { password: senha })).error;
}
