import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { frotaParaSim } from "@/lib/frota/dados-sim";
import { dadosDoSim } from "@/lib/frota/situacao-sim";
import { MEDIDORES } from "@/lib/frota/veiculo";
import { FINALIDADES, SITUACOES, VINCULACOES } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Veículos · FROTTA" };

const POR_PAGINA = 50;
type Filtros = { busca?: string; vinculo?: string; situacao?: string; secretaria?: string; pagina?: string };

export default async function Veiculos({ searchParams }: { searchParams: Promise<Filtros> }) {
  const pessoa = await exigirSessao();
  const f = await searchParams;
  const pagina = Math.max(1, Number(f.pagina) || 1);
  const supabase = (await clienteSessao())!;

  let consulta = supabase
    .from("veiculos_situacao")
    .select("*", { count: "exact" })
    .order("placa")
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  // Só letras, números e espaço entram no filtro do banco.
  const busca = (f.busca ?? "").replace(/[^\p{L}\p{N} ]/gu, "").trim();
  if (busca) consulta = consulta.or(`placa.ilike.%${busca.replace(/ /g, "")}%,modelo.ilike.%${busca}%,marca.ilike.%${busca}%`);
  if (f.vinculo && Object.hasOwn(VINCULACOES, f.vinculo)) consulta = consulta.eq("vinculacao", f.vinculo);
  if (f.situacao && Object.hasOwn(SITUACOES, f.situacao)) consulta = consulta.eq("situacao", f.situacao);
  if (f.secretaria && /^[0-9a-f-]{36}$/.test(f.secretaria)) consulta = consulta.eq("unidade_id", f.secretaria);

  const [lista, secretarias, frota] = await Promise.all([
    consulta,
    supabase.from("unidades").select("id, nome").order("nome"),
    frotaParaSim(supabase),
  ]);
  if (lista.error || secretarias.error || !frota) throw new Error("Não foi possível carregar os veículos.");
  const sim = dadosDoSim(frota, lista.data.map((v) => v.id));
  const paginas = Math.max(1, Math.ceil((lista.count ?? 0) / POR_PAGINA));
  const endereco = (p: number) => `/veiculos?${new URLSearchParams({ ...f, pagina: String(p) })}`;

  return (
    <>
      <Cabecalho titulo="Veículos" texto={`${lista.count ?? 0} na lista. Os dados de cada um são os do CRLV.`}>
        {pessoa.papeis.includes("gestor_geral") && (
          <>
            <Link href="/veiculos/importar" className={LINK_NORMAL}>
              Importar planilha
            </Link>
            <Link href="/veiculos/novo" className={LINK_PRINCIPAL}>
              Novo veículo
            </Link>
          </>
        )}
      </Cabecalho>

      <Painel aria-label="Filtros" className="p-4">
        <form method="get" className="grid items-end gap-3 min-[700px]:grid-cols-5">
          <Campo rotulo="Placa ou modelo" name="busca" defaultValue={f.busca} />
          <Escolha rotulo="Vínculo" name="vinculo" defaultValue={f.vinculo ?? ""}>
            <option value="">Todos</option>
            {Object.entries(VINCULACOES).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </Escolha>
          <Escolha rotulo="Situação" name="situacao" defaultValue={f.situacao ?? ""}>
            <option value="">Todas</option>
            {Object.entries(SITUACOES).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </Escolha>
          <Escolha rotulo="Secretaria" name="secretaria" defaultValue={f.secretaria ?? ""}>
            <option value="">Todas</option>
            {secretarias.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </Escolha>
          <Botao type="submit" variante="normal">
            Filtrar
          </Botao>
        </form>
      </Painel>

      <Painel aria-label="Lista de veículos">
        {lista.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum veículo encontrado.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de veículos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Placa</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Secretaria e finalidade</th>
                  <th scope="col">Vínculo</th>
                  <th scope="col">Medidor</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Dados do SIM</th>
                </tr>
              </thead>
              <tbody>
                {lista.data.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <Link href={`/veiculos/${v.id}`} className="font-medium underline underline-offset-4">
                        {v.placa ?? "Sem placa"}
                      </Link>
                    </td>
                    <td>
                      {v.marca} {v.modelo}
                    </td>
                    <td>
                      {v.uo_nome ?? "Sem destinação"}
                      {v.finalidade && (
                        <>
                          <br />
                          <span className="text-xs text-muted">{FINALIDADES[v.finalidade as keyof typeof FINALIDADES]}</span>
                        </>
                      )}
                    </td>
                    <td>{VINCULACOES[v.vinculacao as keyof typeof VINCULACOES]}</td>
                    <td>
                      {MEDIDORES[v.medidor as keyof typeof MEDIDORES]}
                      <br />
                      <span className="text-xs text-muted tabular-nums">{v.ultima_leitura.toLocaleString("pt-BR")} km</span>
                    </td>
                    <td>{v.situacao ? SITUACOES[v.situacao as keyof typeof SITUACOES] : "Sem destinação"}</td>
                    <td>
                      <Situacao {...sim.get(v.id)!} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>

      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex items-center gap-3 text-[13px]">
          {pagina > 1 && (
            <Link href={endereco(pagina - 1)} className={LINK_NORMAL}>
              Anterior
            </Link>
          )}
          <span>
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas && (
            <Link href={endereco(pagina + 1)} className={LINK_NORMAL}>
              Próxima
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
