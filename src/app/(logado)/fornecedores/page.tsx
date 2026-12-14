import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { precosEmTexto, situacaoVigencia, TIPOS_FORNECEDOR } from "@/lib/frota/apoio";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Fornecedores e contratos · FROTTA" };

type Linha = {
  id: string;
  nome: string;
  tipo: keyof typeof TIPOS_FORNECEDOR;
  contato: string;
  ativo: boolean;
  contratos: { numero: string; inicio: string; fim: string; precos: Record<string, string> }[];
};

export default async function Fornecedores({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const pessoa = await exigirPapel("administrador", "gestor_geral", "controle_interno", "fiscal_contrato");
  const tipo = (await searchParams).tipo ?? "";
  let consulta = (await clienteSessao())!
    .from("fornecedores")
    .select("id, nome, tipo, contato, ativo, contratos(numero, inicio, fim, precos)")
    .order("nome")
    .order("fim", { referencedTable: "contratos", ascending: false })
    // shortcut: até 500 fornecedores; paginar quando passar.
    .limit(500);
  if (Object.hasOwn(TIPOS_FORNECEDOR, tipo)) consulta = consulta.eq("tipo", tipo);
  const { data, error } = await consulta;
  if (error) throw new Error("Não foi possível carregar os fornecedores.");
  const lista = data as Linha[];
  const dia = hoje();
  // O contrato que vale é o de maior fim de vigência.
  const niveis = lista.filter((f) => f.ativo && f.contratos[0]).map((f) => situacaoVigencia(f.contratos[0]!.fim, dia).nivel);
  const vencidos = niveis.filter((n) => n === "erro").length;
  const vencendo = niveis.filter((n) => n === "aviso").length;

  return (
    <>
      <Cabecalho titulo="Fornecedores e contratos" texto="Postos, oficinas e locadoras, com a vigência e o preço contratado.">
        {pessoa.papeis.includes("gestor_geral") && (
          <Link href="/fornecedores/novo" className={LINK_PRINCIPAL}>
            Novo fornecedor
          </Link>
        )}
      </Cabecalho>

      {(vencidos > 0 || vencendo > 0) && (
        <Painel role="status" className="grid gap-1 p-4">
          <strong>
            {[vencidos && `${vencidos} contrato(s) vencido(s)`, vencendo && `${vencendo} vencendo em até 60 dias`].filter(Boolean).join(" e ")}
          </strong>
          <span className="text-[13px] text-muted">
            Abastecimento e serviço em contrato vencido precisam de aditivo antes do pagamento (Lei 14.133).
          </span>
        </Painel>
      )}

      <nav aria-label="Tipo de fornecedor" className="flex flex-wrap gap-2">
        {[["", "Todos"], ...Object.entries(TIPOS_FORNECEDOR).map(([v, n]) => [v, `${n}s`])].map(([v, nome]) => (
          <Link key={v} href={v ? `/fornecedores?tipo=${v}` : "/fornecedores"} aria-current={v === tipo ? "page" : undefined} className={`${LINK_NORMAL} aria-[current=page]:bg-surface-2`}>
            {nome}
          </Link>
        ))}
      </nav>

      <Painel aria-label="Lista de fornecedores">
        {lista.length === 0 ? (
          <p className="p-5 text-muted">Nenhum fornecedor cadastrado.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de fornecedores">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Fornecedor</th>
                  <th scope="col">Contrato</th>
                  <th scope="col">Vigência</th>
                  <th scope="col">Preço contratado</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((f) => {
                  const c = f.contratos[0];
                  return (
                    <tr key={f.id}>
                      <td>
                        <Link href={`/fornecedores/${f.id}`} className="font-medium underline underline-offset-4">
                          {f.nome}
                        </Link>
                        <br />
                        <span className="text-xs text-muted">
                          {TIPOS_FORNECEDOR[f.tipo]}
                          {f.contato && `, ${f.contato}`}
                          {!f.ativo && ", desativado"}
                        </span>
                      </td>
                      <td>{c?.numero ?? "Sem contrato"}</td>
                      <td>
                        {c && (
                          <>
                            {br(c.inicio)} a {br(c.fim)}
                            <br />
                            <Situacao {...situacaoVigencia(c.fim, dia)} />
                          </>
                        )}
                      </td>
                      <td>{c && precosEmTexto(c.precos)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}
