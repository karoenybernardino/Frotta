"use server";

import { headers } from "next/headers";
import { hashCodigo, ipDaRequisicao, MENSAGEM_INDISPONIVEL } from "@/lib/acesso/regras";
import { primeiroErro } from "@/lib/frota/comum";
import { clienteServico } from "@/lib/supabase/servidor";
import type { Estado } from "@/lib/uso/rpc";
import { esquemaPedidoCidadao } from "./regras";

// Pedido de acesso à informação sem login. Nada do que o cidadão escreveu vai para log ou erro.
export async function pedirInformacao(_: Estado, f: FormData): Promise<Estado> {
  const d = esquemaPedidoCidadao.safeParse(Object.fromEntries(f));
  if (!d.success) return primeiroErro(d.error);
  const segredo = process.env.LOGIN_HASH_SEGREDO;
  const servico = clienteServico();
  if (!segredo || segredo.length < 32 || !servico) return { erro: MENSAGEM_INDISPONIVEL };

  // Mesma contagem do login, com chave própria: 5 pedidos por IP a cada 15 minutos.
  // shortcut: sem CAPTCHA; pôr se aparecer spam de muitos endereços.
  const ip = ipDaRequisicao(await headers()) ?? "sem-ip";
  const limite = await servico.rpc("iniciar_tentativa_login", { p_codigo_hash: hashCodigo(`lai:${ip}`, segredo), p_ip: null });
  if (limite.error) return { erro: MENSAGEM_INDISPONIVEL };
  if (limite.data === null) return { erro: "Muitos pedidos deste endereço. Espere 15 minutos e tente de novo." };

  const { cnpj, nome, documento, email, assunto, descricao } = d.data;
  const { data, error } = await servico.rpc("pedir_informacao", {
    p_cnpj: cnpj, p_nome: nome, p_documento: documento, p_email: email, p_assunto: assunto, p_descricao: descricao,
  });
  if (error) return { erro: error.code === "P0001" ? error.message : "Não foi possível registrar o pedido. Tente de novo." };
  return { ok: `Pedido registrado: protocolo ${data}. A resposta sai em até 20 dias, prorrogáveis por mais 10. Guarde o protocolo.` };
}
