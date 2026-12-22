"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COOKIE_ATIVIDADE, opcoesCookie } from "@/lib/acesso/cookies";
import { ipDaRequisicao } from "@/lib/acesso/regras";
import { clienteServico, clienteSessao } from "@/lib/supabase/servidor";
import { DEMO_ENTIDADE, perfilLiberado } from "./perfis";
import { totp } from "./totp";

// Segundo fator dos perfis da demonstração: o servidor guarda o segredo na conta fictícia e responde sozinho.
async function passarFator(supabase: SupabaseClient, servico: SupabaseClient, id: string, segredo: unknown) {
  const fatores = (await servico.auth.admin.mfa.listFactors({ userId: id })).data?.factors ?? [];
  const pronto = fatores.find((f) => f.status === "verified");
  if (pronto && typeof segredo === "string") {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: pronto.id, code: totp(segredo) });
    if (!error) return true;
  }
  // Primeira visita, ou um visitante mexeu no fator: recomeça.
  for (const f of fatores) await servico.auth.admin.mfa.deleteFactor({ id: f.id, userId: id });
  const novo = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Demonstração" });
  if (novo.error) return false;
  await servico.auth.admin.updateUserById(id, { app_metadata: { demo_totp: novo.data.totp.secret } });
  return !(await supabase.auth.mfa.challengeAndVerify({ factorId: novo.data.id, code: totp(novo.data.totp.secret) })).error;
}

export async function entrarDemo(formData: FormData) {
  const perfil = perfilLiberado(String(formData.get("perfil")), process.env.FROTTA_DEMO);
  if (!perfil) redirect("/entrar");
  const supabase = await clienteSessao();
  const servico = clienteServico();
  if (!supabase || !servico) redirect("/demo?erro=1");

  // Só entra em conta da entidade de demonstração, mesmo que o código exista em outra.
  const { data: conta } = await servico.from("usuarios").select("id, entidade_id").eq("codigo_acesso", perfil.codigo).maybeSingle();
  if (!conta || conta.entidade_id !== DEMO_ENTIDADE) redirect("/demo?erro=1");
  const usuario = (await servico.auth.admin.getUserById(conta.id)).data.user;
  if (!usuario?.email) redirect("/demo?erro=1");
  const elo = await servico.auth.admin.generateLink({ type: "magiclink", email: usuario.email });
  if (elo.error) redirect("/demo?erro=1");
  const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: elo.data.properties.hashed_token });
  if (error) redirect("/demo?erro=1");
  if (perfil.fator && !(await passarFator(supabase, servico, conta.id, usuario.app_metadata.demo_totp))) redirect("/demo?erro=1");

  const h = await headers();
  await supabase.rpc("registrar_sessao", { p_acao: "sessao.entrada", p_ip: ipDaRequisicao(h), p_aparelho: h.get("user-agent")?.slice(0, 300) ?? null });
  (await cookies()).set(COOKIE_ATIVIDADE, String(Date.now()), opcoesCookie);
  redirect(perfil.inicio);
}
