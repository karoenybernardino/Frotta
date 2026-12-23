import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { sair } from "@/lib/acesso/acoes";
import { empresa, secoes, versaoPolitica, versaoTermos } from "@/lib/privacidade/politica";
import { politicaDaEntidade } from "@/lib/privacidade/dados";
import { termos } from "../termos/texto";
import { Ciencia } from "./Ciencia";
import { exigirSessao } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { MENU, menuPara, MENU_EQUIPE, MENU_GUARDA, MENU_MOTORISTA, MENU_OFICINA, MENU_POSTO, MENU_PREFEITO } from "@/ui/menu";
import { Moldura } from "@/ui/Moldura";

export default async function LayoutLogado({ children }: { children: ReactNode }) {
  const pessoa = await exigirSessao();
  let entidade = "Equipe FROTTA";
  let brasao: string | undefined;
  let caixa = 0;
  let privacidade = "/privacidade";
  if (pessoa.entidadeId) {
    const supabase = (await clienteSessao())!;
    const [{ data }, imagem, { data: pendentes }] = await Promise.all([
      supabase.from("entidades").select("nome, cnpj").eq("id", pessoa.entidadeId).maybeSingle(),
      supabase.from("anexos").select("id").eq("categoria", "brasao").is("removido_em", null).order("criado_em", { ascending: false }).limit(1),
      supabase.rpc("contagem_caixa"),
    ]);
    caixa = typeof pendentes === "number" ? pendentes : 0;
    // Entidade suspensa não devolve a linha.
    if (!data) redirect("/entrar");
    entidade = data.nome;
    privacidade = `/privacidade/${data.cnpj}`;
    // Primeiro acesso e cada versão nova dos termos ou da política: a pessoa confirma que leu.
    if (pessoa.tabela === "usuarios") {
      const [dono, cientes] = await Promise.all([
        supabase.from("encarregados").select("id").maybeSingle(),
        supabase.from("ciencias").select("tipo, versao").eq("usuario_id", pessoa.id),
      ]);
      if (dono.error || cientes.error) throw new Error("Não foi possível carregar a política de privacidade.");
      const leu = (tipo: string, versao: string) => cientes.data.some((c) => c.tipo === tipo && c.versao === versao);
      if (!leu("termos", versaoTermos(empresa())) || !leu("politica", versaoPolitica(empresa(), !!dono.data))) {
        const texto = secoes(empresa(), await politicaDaEntidade(data.cnpj));
        return (
          <Ciencia
            href={privacidade}
            sair={sair}
            termos={termos(empresa()).map(([titulo, textos]) => ({ titulo, textos }))}
            // A tabela vira uma linha por item: cabe na caixa de leitura, também no celular.
            politica={texto.map((s) => ({ titulo: s.titulo, textos: [...(s.paragrafos ?? []), ...(s.lista ?? []), ...(s.tabela?.linhas.map((l) => l.join(" · ")) ?? [])] }))}
          />
        );
      }
    }
    if (imagem.data?.[0]) brasao = `/anexos/${imagem.data[0].id}`;
  }
  // Posto e oficina são de fora: menu próprio, sem caixa nem suporte.
  const posto = pessoa.papeis.includes("posto");
  const oficina = pessoa.papeis.includes("oficina");
  // Quem só motora ou só guarda recebe o menu curto, como no celular.
  const soPapel = (papel: string) => pessoa.tabela === "usuarios" && pessoa.papeis.length > 0 && pessoa.papeis.every((p) => p === papel);
  const portal = posto ? { menu: MENU_POSTO, inicio: "/posto" } : oficina ? { menu: MENU_OFICINA, inicio: "/oficina" } : null;
  return (
    <Moldura usuario={{ nome: pessoa.nome, cargo: pessoa.tabela === "equipe" ? "Equipe FROTTA" : "Gestão de frota" }} entidade={{ nome: entidade, brasao }} avisos={{ caixa }} ligacoes={pessoa.tabela === "usuarios" && !portal ? { caixa: "/caixa", suporte: "/suporte", ...(pessoa.papeis.some((p) => p === "gestor_geral" || p === "controle_interno") && { alertas: "/alertas" }) } : {}} {...(pessoa.tabela === "usuarios" && { menu: menuPara(MENU, pessoa.papeis) })} {...(pessoa.tabela === "equipe" && { menu: MENU_EQUIPE, inicio: "/equipe/clientes" })} {...(portal ?? {})} {...(soPapel("motorista") && { menu: MENU_MOTORISTA, inicio: "/m" })} {...(soPapel("guarda") && { menu: MENU_GUARDA, inicio: "/uso/garagem" })} {...(soPapel("prefeito") && { menu: MENU_PREFEITO, inicio: "/prefeito" })} administracao={pessoa.papeis.some((papel) => papel === "administrador" || papel === "controle_interno")} sair={sair} privacidade={privacidade}>
      {children}
    </Moldura>
  );
}
