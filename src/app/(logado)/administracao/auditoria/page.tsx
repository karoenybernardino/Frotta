import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import {
  ACOES,
  autor,
  dataHora,
  diferenca,
  esquemaFiltros,
  idsParaNomes,
  item,
  padraoAcao,
  padraoNome,
  rotuloAcao,
  type Registro,
} from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Trilha de auditoria · FROTTA" };

const POR_PAGINA = 25;
type Filtros = ReturnType<typeof esquemaFiltros.parse>;

async function buscar({ acao, nome, pagina }: Filtros) {
  const supabase = await clienteSessao();
  if (!supabase) return null;

  let consulta = supabase
    .from("auditoria")
    .select("id, usuario_id, acao, alvo_tabela, alvo_id, antes, depois, ip, criado_em", { count: "exact" });
  if (acao) consulta = consulta.like("acao", padraoAcao(acao));
  if (nome) {
    // shortcut: até 200 pessoas com o mesmo trecho no nome; acima disso, juntar no banco (view).
    const { data, error } = await supabase.from("usuarios").select("id").ilike("nome", padraoNome(nome)).limit(200);
    if (error) return null;
    consulta = consulta.in("usuario_id", data.map((u) => u.id));
  }
  const inicio = (pagina - 1) * POR_PAGINA;
  const { data, count, error } = await consulta
    .order("criado_em", { ascending: false })
    .order("id", { ascending: false })
    .range(inicio, inicio + POR_PAGINA - 1);
  // PGRST103: a página pedida passou do fim.
  if (error) return error.code === "PGRST103" ? "fora" : null;
  const registros = data as Registro[];

  const ids = idsParaNomes(registros);
  const [usuarios, unidades] = await Promise.all([
    supabase.from("usuarios").select("id, nome").in("id", ids.usuarios),
    supabase.from("unidades").select("id, nome").in("id", ids.unidades),
  ]);
  if (usuarios.error || unidades.error) return null;
  const nomes = new Map<string, string>([...usuarios.data, ...unidades.data].map((l) => [l.id, l.nome]));
  return { registros, nomes, total: count ?? 0 };
}

const endereco = ({ acao, nome }: Filtros, pagina: number) => {
  const q = new URLSearchParams({ ...(acao && { acao }), ...(nome && { nome }), ...(pagina > 1 && { pagina: String(pagina) }) });
  return `/administracao/auditoria${q.size ? `?${q}` : ""}`;
};

const LINK = "inline-flex min-h-10 items-center rounded-[10px] border border-border-forte px-4 text-[13px] font-medium hover:bg-surface-2";

export default async function Auditoria({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  await exigirPapel("administrador", "controle_interno");
  const filtros = esquemaFiltros.parse(await searchParams);
  const resultado = await buscar(filtros);
  if (resultado === "fora") redirect(endereco(filtros, 1));
  const paginas = resultado ? Math.max(1, Math.ceil(resultado.total / POR_PAGINA)) : 1;

  return (
    <>
      <div>
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Trilha de auditoria</h1>
        <p className="text-muted">Quem fez o quê, quando e de onde. Só leitura: ninguém, nem o administrador, edita ou apaga um registro.</p>
      </div>
      <Painel>
        <header className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
          <h2 className="text-lg">Registros</h2>
          {resultado && (
            <p className="text-xs text-muted">{resultado.total === 1 ? "1 registro" : `${resultado.total} registros`}</p>
          )}
        </header>
        <form action="/administracao/auditoria" className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3.5">
          <Escolha rotulo="Ação" name="acao" defaultValue={filtros.acao ?? ""}>
            <option value="">Todas as ações</option>
            {Object.entries(ACOES).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </Escolha>
          <Campo rotulo="Nome do usuário" name="nome" type="search" maxLength={100} defaultValue={filtros.nome} />
          <Botao type="submit" variante="principal">
            Filtrar
          </Botao>
          {(filtros.acao || filtros.nome) && (
            <Link href="/administracao/auditoria" className={LINK}>
              Limpar
            </Link>
          )}
        </form>

        {!resultado ? (
          <p role="alert" className="px-5 py-8 font-semibold text-erro">
            Não foi possível carregar a trilha. Atualize a página para tentar de novo.
          </p>
        ) : resultado.registros.length === 0 ? (
          <div className="grid justify-items-center gap-2 px-5 py-12 text-center">
            <b>Nenhum registro com esse filtro</b>
            <span className="text-muted">Mude a ação ou limpe o nome.</span>
          </div>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Registros de auditoria">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Data e hora</th>
                  <th>Usuário</th>
                  <th>Ação</th>
                  <th>Item</th>
                  <th>Endereço IP</th>
                  <th>
                    <span className="sr-only">Detalhe</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultado.registros.map((r) => (
                  <Linha key={r.id} registro={r} nomes={resultado.nomes} />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {paginas > 1 && (
          <nav aria-label="Páginas" className="flex items-center justify-between gap-3 px-5 py-3">
            {filtros.pagina > 1 ? (
              <Link href={endereco(filtros, filtros.pagina - 1)} className={LINK}>
                Anterior
              </Link>
            ) : (
              <span />
            )}
            <span className="text-xs text-muted">
              Página {filtros.pagina} de {paginas}
            </span>
            {filtros.pagina < paginas ? (
              <Link href={endereco(filtros, filtros.pagina + 1)} className={LINK}>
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

// "Ver mudança" usa o popover nativo: Esc e clique fora fecham, sem JavaScript.
function Linha({ registro: r, nomes }: { registro: Registro; nomes: Map<string, string> }) {
  const quem = autor(r, nomes);
  const quando = dataHora(r.criado_em);
  const oQue = item(r, nomes);
  const mudancas = diferenca(r, nomes);
  const id = `mudanca-${r.id}`;
  return (
    <tr>
      <td className="whitespace-nowrap tabular-nums">{quando}</td>
      <td>{quem}</td>
      <td>{rotuloAcao(r.acao)}</td>
      <td>{oQue}</td>
      <td className="tabular-nums">{r.ip ?? "—"}</td>
      <td>
        {mudancas.length > 0 && (
          <>
            <Botao popoverTarget={id} aria-label={`Ver mudança: ${oQue}, ${quando}`}>
              Ver mudança
            </Botao>
            <dialog
              id={id}
              popover="auto"
              aria-labelledby={`${id}-titulo`}
              className="m-auto max-h-[85vh] w-[min(640px,calc(100vw-32px))] overflow-auto rounded-[14px] border border-border bg-surface p-5 text-text backdrop:bg-[var(--veu)]"
            >
              <h2 id={`${id}-titulo`} className="text-lg">
                O que mudou
              </h2>
              <p className="pb-3 text-xs text-muted">
                {quem} em {quando}, {oQue}.
              </p>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Antes e depois">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Campo</th>
                      <th>Antes</th>
                      <th>Depois</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mudancas.map((m) => (
                      <tr key={m.campo}>
                        <td>{m.campo}</td>
                        <td className="break-all text-erro">{m.antes}</td>
                        <td className="break-all text-sucesso">{m.depois}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end pt-4">
                <Botao popoverTarget={id} popoverTargetAction="hide">
                  Fechar
                </Botao>
              </div>
            </dialog>
          </>
        )}
      </td>
    </tr>
  );
}
