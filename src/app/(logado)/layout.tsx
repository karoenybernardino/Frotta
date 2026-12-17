import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { sair } from "@/lib/acesso/acoes";
import { exigirSessao } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { MENU_EQUIPE } from "@/ui/menu";
import { Moldura } from "@/ui/Moldura";

export default async function LayoutLogado({ children }: { children: ReactNode }) {
  const pessoa = await exigirSessao();
  let entidade = "Equipe FROTTA";
  let brasao: string | undefined;
  if (pessoa.entidadeId) {
    const supabase = (await clienteSessao())!;
    const [{ data }, imagem] = await Promise.all([
      supabase.from("entidades").select("nome").eq("id", pessoa.entidadeId).maybeSingle(),
      supabase.from("anexos").select("id").eq("categoria", "brasao").is("removido_em", null).order("criado_em", { ascending: false }).limit(1),
    ]);
    // Entidade suspensa não devolve a linha.
    if (!data) redirect("/entrar");
    entidade = data.nome;
    if (imagem.data?.[0]) brasao = `/anexos/${imagem.data[0].id}`;
  }
  return (
    <Moldura usuario={{ nome: pessoa.nome, cargo: pessoa.tabela === "equipe" ? "Equipe FROTTA" : "Gestão de frota" }} entidade={{ nome: entidade, brasao }} ligacoes={pessoa.tabela === "usuarios" ? { suporte: "/suporte" } : {}} {...(pessoa.tabela === "equipe" && { menu: MENU_EQUIPE, inicio: "/equipe/clientes" })} administracao={pessoa.papeis.some((papel) => papel === "administrador" || papel === "controle_interno")} sair={sair}>
      {children}
    </Moldura>
  );
}
