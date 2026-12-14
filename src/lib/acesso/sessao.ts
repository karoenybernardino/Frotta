import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { pode, veClientes, type Acao, type PapelEquipe } from "@/lib/equipe/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { proximaTela } from "./regras";

// Camada de acesso: toda tela e ação confere a sessão aqui, no servidor.
const PAPEIS_COM_FATOR = ["administrador", "gestor_geral", "controle_interno"];

export type Pessoa = {
  id: string;
  tabela: "usuarios" | "equipe";
  nome: string;
  entidadeId: string | null;
  exigeFator: boolean;
  aal2: boolean;
  troca: boolean;
  papeis: string[];
  papelEquipe?: PapelEquipe;
  veClientes?: boolean;
};

// A linha só volta se a pessoa está ativa e a sessão ainda existe no banco (RLS).
export const pessoaAtual = cache(async (): Promise<Pessoa | null> => {
  const supabase = await clienteSessao();
  if (!supabase) return null;
  const { data: token } = await supabase.auth.getClaims();
  const id = token?.claims.sub;
  if (!id) return null;
  const aal2 = token.claims.aal === "aal2";

  const { data: u } = await supabase
    .from("usuarios")
    .select("nome, entidade_id, troca_senha_obrigatoria")
    .eq("id", id)
    .maybeSingle();
  if (u) {
    const { data: vinculos } = await supabase.from("vinculos").select("papel").eq("usuario_id", id).eq("ativo", true);
    return {
      id,
      tabela: "usuarios",
      nome: u.nome,
      entidadeId: u.entidade_id,
      // Sem a lista de papéis, exige o segundo fator (falha fechada).
      exigeFator: !vinculos || vinculos.some((v) => PAPEIS_COM_FATOR.includes(v.papel)),
      aal2,
      troca: u.troca_senha_obrigatoria,
      papeis: vinculos?.map((v) => v.papel) ?? [],
    };
  }
  const { data: e } = await supabase
    .from("equipe")
    .select("nome, papel, ve_clientes, ativo, troca_senha_obrigatoria")
    .eq("usuario_id", id)
    .maybeSingle();
  if (!e?.ativo) return null;
  return { id, tabela: "equipe", nome: e.nome, entidadeId: null, exigeFator: true, aal2, troca: e.troca_senha_obrigatoria, papeis: [], papelEquipe: e.papel as PapelEquipe, veClientes: veClientes(e.papel as PapelEquipe, e.ve_clientes) };
});

export async function exigirPessoa() {
  return (await pessoaAtual()) ?? redirect("/entrar");
}

// Telas do sistema: segundo fator e senha própria já resolvidos.
export async function exigirSessao() {
  const pessoa = await exigirPessoa();
  const tela = proximaTela(pessoa);
  if (tela !== "/inicio") redirect(tela);
  return pessoa;
}

// Telas e ações restritas a perfis da entidade. O RLS confere de novo no banco.
export async function exigirPapel(...papeis: string[]) {
  const pessoa = await exigirSessao();
  if (!pessoa.entidadeId || !pessoa.papeis.some((p) => papeis.includes(p))) redirect("/inicio");
  return pessoa;
}

// Área da equipe FROTTA. Sem ação informada, vale qualquer papel. O banco confere de novo.
export async function exigirEquipe(acao?: Acao) {
  const pessoa = await exigirSessao();
  const papel = pessoa.papelEquipe;
  if (!papel || (acao && !pode(papel, acao))) redirect("/inicio");
  return { ...pessoa, papelEquipe: papel, veClientes: !!pessoa.veClientes };
}
