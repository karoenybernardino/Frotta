// Regras puras do cadastro de usuários e unidades (plano, 5.3). Sem banco.
import { randomInt } from "node:crypto";
import { z } from "zod";

export const PAPEIS = {
  gestor_geral: "Gestor geral da frota",
  responsavel_transporte: "Responsável pelo transporte",
  fiscal_contrato: "Fiscal do contrato",
  controle_interno: "Controle interno",
  administrador: "Administrador",
  solicitante: "Solicitante de veículo",
  motorista: "Motorista",
  guarda: "Guarda da garagem",
  posto: "Posto de combustível (acesso externo)",
  oficina: "Oficina (acesso externo)",
  prefeito: "Prefeito ou Presidente (só consulta)",
} as const;

export type Papel = keyof typeof PAPEIS;

// O fiscal escolhe: com unidade vê só a dela; sem unidade lê a entidade toda.
// Estes perfis valem para a entidade toda (posto e oficina são de fora e ligam a um fornecedor); os outros pedem uma unidade.
const PAPEIS_GERAIS: Papel[] = ["administrador", "gestor_geral", "controle_interno", "posto", "oficina", "prefeito"];

const nome = z.string().trim().min(2, "Digite o nome.").max(200, "O nome pode ter no máximo 200 caracteres.");

const perfil = {
  papel: z.enum(Object.keys(PAPEIS) as [Papel, ...Papel[]], "Escolha o perfil."),
  unidade: z.union([z.literal(""), z.guid()], "Escolha a unidade."),
};

type Perfil = { papel: Papel; unidade: string };
const comUnidade = (d: Perfil) => PAPEIS_GERAIS.includes(d.papel) || d.papel === "fiscal_contrato" || d.unidade !== "";
const FALTA_UNIDADE = { message: "Este perfil precisa de uma unidade.", path: ["unidade"] };
const ajustar = <T extends Perfil>(d: T) => ({ ...d, unidade: PAPEIS_GERAIS.includes(d.papel) ? null : d.unidade || null });

export const esquemaUsuario = z
  .object({
    nome,
    cpf: z
      .string()
      .transform((v) => v.replace(/[.\-\s]/g, ""))
      .pipe(z.string().regex(/^[0-9]{11}$/, "O CPF tem 11 números.")),
    ...perfil,
  })
  .refine(comUnidade, FALTA_UNIDADE)
  .transform(ajustar);

export const esquemaPerfil = z
  .object({ id: z.guid(), nome, ...perfil })
  .refine(comUnidade, FALTA_UNIDADE)
  .transform(ajustar);

export const esquemaUnidade = z.object({
  nome: z.string().trim().min(2, "Digite o nome da unidade.").max(120, "O nome pode ter no máximo 120 caracteres."),
});

export const esquemaId = z.object({ id: z.guid() });

export const esquemaSituacao = z.object({ id: z.guid(), ativo: z.enum(["sim", "nao"]).transform((v) => v === "sim") });

// Senha provisória: 12 caracteres, sem os que se confundem (0 O 1 l I).
const GRUPOS = ["ABCDEFGHJKMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789"];

export function gerarSenha() {
  const todos = GRUPOS.join("");
  for (;;) {
    const senha = Array.from({ length: 12 }, () => todos[randomInt(todos.length)]).join("");
    // Sorteia de novo se faltar maiúscula, minúscula ou número.
    if (GRUPOS.every((g) => [...senha].some((c) => g.includes(c)))) return senha;
  }
}
