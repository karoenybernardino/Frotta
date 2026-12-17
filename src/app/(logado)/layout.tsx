import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { sair } from "@/lib/acesso/acoes";
import { exigirSessao } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { MENU_EQUIPE, MENU_MOTORISTA } from "@/ui/menu";
import { Moldura } from "@/ui/Moldura";

export default async function LayoutLogado({ children }: { children: ReactNode }) {
  const pessoa = await exigirSessao();
  let entidade = "Equipe FROTTA";
  let brasao: string | undefined;
  let caixa = 0;
  if (pessoa.entidadeId) {
    const supabase = (await clienteSessao())!;
    const [{ data }, imagem, { data: pendentes }] = await Promise.all([
      supabase.from("entidades").select("nome").eq("id", pessoa.entidadeId).maybeSingle(),
      supabase.from("anexos").select("id").eq("categoria", "brasao").is("removido_em", null).order("criado_em", { ascending: false }).limit(1),
      supabase.rpc("contagem_caixa"),
    ]);
    caixa = typeof pendentes === "number" ? pendentes : 0;
    // Entidade suspensa não devolve a linha.
    if (!data) redirect("/entrar");
    entidade = data.nome;
    if (imagem.data?.[0]) brasao = `/anexos/${imagem.data[0].id}`;
  }
  return (
    <Moldura usuario={{ nome: pessoa.nome, cargo: pessoa.tabela === "equipe" ? "Equipe FROTTA" : "Gestão de frota" }} entidade={{ nome: entidade, brasao }} avisos={{ caixa }} ligacoes={pessoa.tabela === "usuarios" ? { caixa: "/caixa", suporte: "/suporte" } : {}} {...(pessoa.tabela === "equipe" && { menu: MENU_EQUIPE, inicio: "/equipe/clientes" })} {...(pessoa.tabela === "usuarios" && pessoa.papeis.length > 0 && pessoa.papeis.every((p) => p === "motorista") && { menu: MENU_MOTORISTA, inicio: "/m" })} administracao={pessoa.papeis.some((papel) => papel === "administrador" || papel === "controle_interno")} sair={sair}>
      {children}
    </Moldura>
  );
}
