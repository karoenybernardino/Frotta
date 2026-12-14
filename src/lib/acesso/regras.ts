// Regras puras do login (plano, 5.2). Sem banco e sem framework.
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";

// Uma só mensagem para toda falha: não diz se o código existe.
export const MENSAGEM_ERRO_LOGIN =
  "Não foi possível entrar. Confira o código e a senha. Depois de 5 tentativas erradas, espere 15 minutos.";
export const MENSAGEM_INDISPONIVEL = "O login está indisponível no momento. Avise o administrador do sistema.";

const codigo = z
  .string()
  .max(20)
  .transform((v) => v.trim().toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{3}-[0-9]{4}$/));

export const esquemaLogin = z.object({ codigo, senha: z.string().min(1).max(200) });

export const esquemaFator = z.object({ fator: z.guid(), numero: z.string().trim().regex(/^[0-9]{6}$/) });

export const esquemaNovaSenha = z
  .object({
    senha: z
      .string()
      .min(10, "A senha precisa ter pelo menos 10 caracteres.")
      .refine((s) => /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s), "Use letra maiúscula, letra minúscula e número.")
      // bcrypt usa só os primeiros 72 bytes (acento ocupa mais de um).
      .refine((s) => new TextEncoder().encode(s).length <= 72, "A senha pode ter no máximo 72 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, { message: "As duas senhas não são iguais.", path: ["confirmacao"] });

// O código nunca vai para tentativas_login: só o HMAC com o segredo do servidor.
export const hashCodigo = (valor: string, segredo: string) => createHmac("sha256", segredo).update(valor).digest("hex");

// Na Vercel, x-real-ip e x-forwarded-for são preenchidos pela plataforma.
export function ipDaRequisicao(cabecalhos: Headers): string | null {
  const bruto = (cabecalhos.get("x-real-ip") ?? cabecalhos.get("x-forwarded-for")?.split(",")[0])?.trim();
  return bruto && isIP(bruto) ? bruto : null;
}

// Ordem das telas depois da senha: segundo fator, senha provisória, sistema.
export function proximaTela(p: { exigeFator: boolean; aal2: boolean; troca: boolean }) {
  if (p.exigeFator && !p.aal2) return "/segundo-fator";
  return p.troca ? "/nova-senha" : "/inicio";
}
