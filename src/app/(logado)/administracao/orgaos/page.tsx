import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { criarOrgao, criarUnidadeOrc, importarDoTce, vincularSecretaria } from "@/lib/frota/acoes-apoio";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Órgãos e unidades · FROTTA" };

type Orgao = {
  id: string;
  codigo: string;
  nome: string;
  origem: string;
  unidades_orcamentarias: { id: string; codigo: string; nome: string; origem: string; unidade_id: string | null }[];
};

export default async function Orgaos({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  await exigirPapel("administrador");
  const atual = Number(hoje().slice(0, 4));
  const pedido = Number((await searchParams).ano);
  const ano = pedido >= 2020 && pedido <= 2100 ? pedido : atual;
  const supabase = (await clienteSessao())!;
  const [orgaos, secretarias] = await Promise.all([
    supabase
      .from("orgaos")
      .select("id, codigo, nome, origem, unidades_orcamentarias(id, codigo, nome, origem, unidade_id)")
      .eq("exercicio", ano)
      .order("codigo")
      .order("codigo", { referencedTable: "unidades_orcamentarias" }),
    supabase.from("unidades").select("id, nome").eq("ativa", true).order("nome"),
  ]);
  if (orgaos.error || secretarias.error) throw new Error("Não foi possível carregar os órgãos.");
  const lista = orgaos.data as Orgao[];
  const nomeDaSecretaria = new Map(secretarias.data.map((s) => [s.id, s.nome]));
  const opcoes = (
    <>
      <option value="">Nenhuma</option>
      {secretarias.data.map((s) => (
        <option key={s.id} value={s.id}>
          {s.nome}
        </option>
      ))}
    </>
  );

  return (
    <>
      <Cabecalho titulo="Órgãos e unidades" texto="Secretarias e unidades orçamentárias, com os mesmos códigos do SIM.">
        <nav aria-label="Ano do orçamento" className="flex gap-2">
          {[atual - 1, atual, atual + 1].map((a) => (
            <Link key={a} href={`/administracao/orgaos?ano=${a}`} aria-current={a === ano ? "page" : undefined} className={`${LINK_NORMAL} aria-[current=page]:bg-surface-2`}>
              {a}
            </Link>
          ))}
        </nav>
      </Cabecalho>

      <Painel aria-labelledby="t-importar" className="grid max-w-[560px] gap-4 p-5">
        <h2 id="t-importar" className="text-lg">Importar do TCE-CE</h2>
        <p className="text-[13px] text-muted">Busca a lista oficial de {ano} na API pública do TCE-CE. Nada é apagado.</p>
        <Formulario acao={importarDoTce} botao={`Importar ${ano}`}>
          <input type="hidden" name="exercicio" value={ano} />
        </Formulario>
      </Painel>

      <Painel aria-labelledby="t-estrutura">
        <h2 id="t-estrutura" className="p-5 pb-2 text-lg">Estrutura de {ano}</h2>
        {lista.length === 0 ? (
          <p className="px-5 pb-5 text-muted">Nenhum órgão em {ano}. Importe do TCE-CE ou cadastre abaixo.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de órgãos e unidades">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Nome</th>
                  <th scope="col">Secretaria que acessa</th>
                  <th scope="col">Origem</th>
                </tr>
              </thead>
              <tbody>
                {lista.flatMap((o) => [
                  <tr key={o.id} className="bg-surface-2 font-medium">
                    <td>{o.codigo}</td>
                    <td>{o.nome}</td>
                    <td />
                    <td>{o.origem === "tce" ? "TCE-CE" : "Cadastrado aqui"}</td>
                  </tr>,
                  ...o.unidades_orcamentarias.map((u) => (
                    <tr key={u.id}>
                      <td>
                        {o.codigo}.{u.codigo}
                      </td>
                      <td>{u.nome}</td>
                      <td>
                        <details>
                          <summary className="cursor-pointer">
                            {nomeDaSecretaria.get(u.unidade_id ?? "") ?? "Nenhuma"}
                            <span className="sr-only">, trocar a secretaria de {u.nome}</span>
                          </summary>
                          <Formulario acao={vincularSecretaria} botao="Salvar secretaria" variante="normal">
                            <input type="hidden" name="id" value={u.id} />
                            <Escolha rotulo="Secretaria" name="unidade_id" defaultValue={u.unidade_id ?? ""}>
                              {opcoes}
                            </Escolha>
                          </Formulario>
                        </details>
                      </td>
                      <td>{u.origem === "tce" ? "TCE-CE" : "Cadastrada aqui"}</td>
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
        )}
      </Painel>

      <div className="grid gap-4 min-[900px]:grid-cols-2">
        <Painel aria-labelledby="t-orgao" className="grid content-start gap-4 p-5">
          <h2 id="t-orgao" className="text-lg">Novo órgão</h2>
          <Formulario acao={criarOrgao} botao="Salvar órgão" variante="normal" limpar>
            <input type="hidden" name="exercicio" value={ano} />
            <Campo rotulo="Código do órgão" name="codigo" required inputMode="numeric" maxLength={2} dica="Dois números." />
            <Campo rotulo="Nome do órgão" name="nome" required maxLength={120} />
          </Formulario>
        </Painel>
        <Painel aria-labelledby="t-unidade" className="grid content-start gap-4 p-5">
          <h2 id="t-unidade" className="text-lg">Nova unidade orçamentária</h2>
          <Formulario acao={criarUnidadeOrc} botao="Salvar unidade" variante="normal" limpar>
            <Escolha rotulo="Órgão" name="orgao_id" required defaultValue="">
              <option value="" disabled>
                Escolha
              </option>
              {lista.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.codigo} · {o.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Código da unidade" name="codigo" required inputMode="numeric" maxLength={4} dica="Até quatro números." />
            <Campo rotulo="Nome da unidade" name="nome" required maxLength={120} />
            <Escolha rotulo="Administração" name="tipo_adm" defaultValue="D">
              <option value="D">Direta</option>
              <option value="I">Indireta</option>
            </Escolha>
            <Escolha rotulo="Secretaria que acessa" name="unidade_id" defaultValue="">
              {opcoes}
            </Escolha>
          </Formulario>
        </Painel>
      </div>

      <Historico ids={lista.flatMap((o) => [o.id, ...o.unidades_orcamentarias.map((u) => u.id)])} />
    </>
  );
}
