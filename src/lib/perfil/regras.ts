// Regras puras de "Meu perfil". Sem banco e sem framework.
import { z } from "zod";
import { esquemaNovaSenha } from "@/lib/acesso/regras";

const DIGITE_ATUAL = "Digite a senha que você usa hoje.";

// A senha nova segue a mesma regra do primeiro acesso.
export const esquemaTrocaSenha = z
  .object({
    atual: z.string().min(1, DIGITE_ATUAL).max(200, DIGITE_ATUAL),
    senha: z.string(),
    confirmacao: z.string(),
  })
  .superRefine((d, ctx) => {
    const erro = esquemaNovaSenha.safeParse(d).error?.issues[0]?.message;
    if (erro) ctx.addIssue({ code: "custom", message: erro });
    else if (d.senha === d.atual) ctx.addIssue({ code: "custom", message: "A nova senha precisa ser diferente da atual." });
  });

const PAPEIS: Record<string, string> = {
  administrador: "Administrador",
  gestor_geral: "Gestor geral da frota",
  responsavel_transporte: "Responsável pelo transporte",
  fiscal_contrato: "Fiscal do contrato",
  controle_interno: "Controle interno",
};

export function rotuloPerfil(tabela: "usuarios" | "equipe", papeis: string[]) {
  if (tabela === "equipe") return "Equipe FROTTA";
  // Um vínculo por unidade: o mesmo papel pode vir repetido.
  return [...new Set(papeis)].map((p) => PAPEIS[p] ?? p).join(", ") || "Sem perfil definido";
}

export function situacaoFator(ligado: boolean, obrigatorio: boolean) {
  return {
    ligado,
    texto: obrigatorio
      ? "O segundo fator é obrigatório para o seu perfil e não pode ser desligado."
      : "O segundo fator não é obrigatório para o seu perfil.",
  };
}
