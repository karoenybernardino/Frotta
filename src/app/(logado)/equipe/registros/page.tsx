import type { Metadata } from "next";
import Link from "next/link";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { TIPOS_REGISTRO, esquemaFiltrosRegistros } from "@/lib/equipe/regras";
import { buscarRegistros, type Filtros } from "@/lib/equipe/registros";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Registros · FROTTA" };

const POR_PAGINA = 25;
const consulta = ({ tipo, cliente }: Filtros, pagina = 1) =>
  new URLSearchParams({ ...(tipo && { tipo }), ...(cliente && { cliente }), ...(pagina > 1 && { pagina: String(pagina) }) }).toString();

export default async function Registros({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  await exigirEquipe();
  const filtros = esquemaFiltrosRegistros.parse(await searchParams);
  const inicio = (filtros.pagina - 1) * POR_PAGINA;
  const resultado = await buscarRegistros(filtros, inicio, inicio + POR_PAGINA - 1);
  if (!resultado) throw new Error("Não foi possível carregar os registros.");
  const paginas = Math.max(1, Math.ceil(resultado.total / POR_PAGINA));

  return (
    <>
      <Cabecalho titulo="Registros" texto="Tudo o que a equipe fez, quando e em qual cliente. Ninguém apaga nem altera.">
        {/* Rota de arquivo: link comum, sem pré-carregar. */}
        <a href={`/equipe/registros/csv?${consulta(filtros)}`} className={LINK_NORMAL}>
          Baixar CSV
        </a>
      </Cabecalho>
      <Painel aria-label="Linha do tempo">
        <form action="/equipe/registros" className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3.5">
          <Escolha rotulo="Cliente" name="cliente" defaultValue={filtros.cliente ?? ""}>
            <option value="">Todos os clientes</option>
            {resultado.entidades.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </Escolha>
          <Escolha rotulo="Tipo" name="tipo" defaultValue={filtros.tipo ?? ""}>
            <option value="">Todos os tipos</option>
            {Object.entries(TIPOS_REGISTRO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </Escolha>
          <Botao type="submit" variante="principal">
            Filtrar
          </Botao>
        </form>
        {resultado.linhas.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted">Nada com esse filtro.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Registros">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Quando</th>
                  <th scope="col">Quem</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">O que foi feito</th>
                </tr>
              </thead>
              <tbody>
                {resultado.linhas.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap tabular-nums">{l.quando}</td>
                    <td>{l.quem}</td>
                    <td>{l.cliente}</td>
                    <td>{l.tipo}</td>
                    <td>{l.oQue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(paginas > 1 || filtros.pagina > 1) && (
          <nav aria-label="Páginas" className="flex items-center justify-between gap-3 px-5 py-3">
            {filtros.pagina > 1 ? (
              <Link href={`/equipe/registros?${consulta(filtros, filtros.pagina - 1)}`} className={LINK_NORMAL}>
                Anterior
              </Link>
            ) : (
              <span />
            )}
            <span className="text-xs text-muted">
              Página {filtros.pagina} de {paginas}
            </span>
            {filtros.pagina < paginas ? (
              <Link href={`/equipe/registros?${consulta(filtros, filtros.pagina + 1)}`} className={LINK_NORMAL}>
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
