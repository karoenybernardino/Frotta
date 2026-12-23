import type { Metadata } from "next";
import Link from "next/link";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { MODULOS, SITUACOES, esquemaBusca, pode, type Situacao } from "@/lib/equipe/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Clientes · FROTTA" };

const POR_PAGINA = 25;
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataCurta = (iso: string) => iso.split("-").reverse().join("/");
const semAcento = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export default async function Clientes({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const pessoa = await exigirEquipe();
  const { busca, situacao, pagina } = esquemaBusca.parse(await searchParams);
  const supabase = (await clienteSessao())!;
  // shortcut: traz todos e filtra aqui (no máximo 368 Prefeituras e Câmaras no Ceará).
  const [entidades, contratos, modulos, usuarios] = await Promise.all([
    supabase.from("entidades").select("id, nome, cnpj, situacao").order("nome"),
    supabase.from("entidade_contratos").select("entidade_id, fim, valor_mensal"),
    supabase.from("entidade_modulos").select("entidade_id").eq("ativo", true),
    supabase.rpc("usuarios_por_cliente"),
  ]);
  if (entidades.error || contratos.error || modulos.error || usuarios.error) throw new Error("Não foi possível carregar os clientes.");

  const contrato = new Map(contratos.data.map((c) => [c.entidade_id, c]));
  const totalUsuarios = new Map((usuarios.data as { entidade_id: string; total: number }[]).map((u) => [u.entidade_id, u.total]));
  const q = semAcento(busca);
  const numero = busca.replace(/[.\-/\s]/g, "");
  const achados = entidades.data.filter(
    (e) => (!situacao || e.situacao === situacao) && (!q || semAcento(e.nome).includes(q) || (/^\d+$/.test(numero) && e.cnpj.includes(numero))),
  );
  const paginas = Math.max(1, Math.ceil(achados.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas);
  const endereco = (p: number) => `/equipe/clientes?${new URLSearchParams({ ...(busca && { busca }), ...(situacao && { situacao }), pagina: String(p) })}`;

  const conta = (s: Situacao) => entidades.data.filter((e) => e.situacao === s).length;
  const receita = entidades.data.filter((e) => e.situacao === "ativa").reduce((t, e) => t + Number(contrato.get(e.id)?.valor_mensal ?? 0), 0);
  const numeros = [
    ["Ativos", conta("ativa")],
    ["Em implantação", conta("implantacao")],
    ["Acesso suspenso", conta("suspensa")],
    ["Receita por mês", reais.format(receita)],
  ];

  return (
    <>
      <Cabecalho titulo="Clientes" texto="Cada Prefeitura ou Câmara tem seus usuários e só enxerga os próprios dados.">
        {pode(pessoa.papelEquipe, "clientes") && (
          <Link href="/equipe/clientes/novo" className={LINK_PRINCIPAL}>
            Cadastrar cliente
          </Link>
        )}
      </Cabecalho>
      <dl className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        {numeros.map(([nome, valor]) => (
          <div key={nome} className="salta rounded-[14px] border border-border bg-surface px-5 py-3">
            <dt className="text-xs text-muted">{nome}</dt>
            <dd className="font-titulo text-2xl font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
      <Painel aria-label="Lista de clientes">
        <form action="/equipe/clientes" className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3.5">
          <Campo rotulo="Nome ou CNPJ" name="busca" type="search" maxLength={100} defaultValue={busca} />
          <Escolha rotulo="Situação" name="situacao" defaultValue={situacao ?? ""}>
            <option value="">Todas as situações</option>
            {Object.entries(SITUACOES).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </Escolha>
          <Botao type="submit" variante="principal">
            Filtrar
          </Botao>
        </form>
        {achados.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted">{entidades.data.length ? "Nenhum cliente com esse filtro." : "Nenhum cliente cadastrado ainda."}</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de clientes">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Entidade</th>
                  <th scope="col">Usuários</th>
                  <th scope="col">Módulos</th>
                  <th scope="col">Contrato até</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {achados.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA).map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/equipe/clientes/${e.id}`} className="font-medium underline underline-offset-4">
                        {e.nome}
                      </Link>
                      <span className="block text-xs text-muted tabular-nums">{e.cnpj}</span>
                    </td>
                    <td className="tabular-nums">{totalUsuarios.get(e.id) ?? 0}</td>
                    <td className="whitespace-nowrap">
                      {modulos.data.filter((m) => m.entidade_id === e.id).length} de {Object.keys(MODULOS).length}
                    </td>
                    <td className="tabular-nums">{contrato.has(e.id) ? dataCurta(contrato.get(e.id)!.fim) : "A definir"}</td>
                    <td>{SITUACOES[e.situacao as Situacao]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {paginas > 1 && (
          <nav aria-label="Páginas" className="flex items-center justify-between gap-3 px-5 py-3">
            {atual > 1 ? (
              <Link href={endereco(atual - 1)} className={LINK_NORMAL}>
                Anterior
              </Link>
            ) : (
              <span />
            )}
            <span className="text-xs text-muted">
              Página {atual} de {paginas}
            </span>
            {atual < paginas ? (
              <Link href={endereco(atual + 1)} className={LINK_NORMAL}>
                Próxima
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Painel>
    </>
  );
}
