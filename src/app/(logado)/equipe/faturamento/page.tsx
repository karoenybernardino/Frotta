import type { Metadata } from "next";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { MESES } from "@/lib/fechamento/fechamento";
import { br, um } from "@/lib/frota/comum";
import { cancelarFatura, emitirFatura, registrarRecebimento } from "@/lib/suporte/acoes";
import { situacaoFatura, type FaturaSituacao } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Faturamento · FROTTA" };

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const ROTULOS: Record<FaturaSituacao, readonly ["ok" | "aviso" | "erro" | "neutro", string]> = {
  a_vencer: ["neutro", "A vencer"], em_atraso: ["erro", "Em atraso"], paga: ["ok", "Paga"], cancelada: ["neutro", "Cancelada"],
};
const competencia = (n: number) => `${MESES[(n % 100) - 1]} de ${Math.floor(n / 100)}`;

export default async function Faturamento({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  await exigirEquipe("faturamento");
  const dia = hoje();
  const filtro = (await searchParams).situacao ?? "";
  const supabase = (await clienteSessao())!;
  const [faturas, entidades] = await Promise.all([
    supabase.from("faturas").select("id, competencia, nota_fiscal, valor, vencimento, situacao, recebido_em, entidades(nome)").order("vencimento", { ascending: false }).limit(200),
    supabase.from("entidades").select("id, nome").order("nome"),
  ]);
  if (faturas.error || entidades.error) throw new Error("Não foi possível carregar o faturamento.");
  const linhas = faturas.data.map((f) => ({ ...f, estado: situacaoFatura(f, dia) })).filter((f) => !filtro || f.estado === filtro);
  const soma = (e: FaturaSituacao) => faturas.data.filter((f) => situacaoFatura(f, dia) === e).reduce((t, f) => t + Number(f.valor), 0);

  return (
    <>
      <Cabecalho titulo="Faturamento" texto="Notas emitidas para os clientes e o que já foi recebido." />
      <ul className="grid grid-cols-3 gap-3">
        {(["a_vencer", "em_atraso", "paga"] as const).map((e) => (
          <li key={e} className="salta min-w-0 rounded-[14px] border border-border bg-surface p-4">
            <span className="block text-xs text-muted">{ROTULOS[e][1]}</span>
            <span className="block font-titulo text-xl tabular-nums">{reais.format(soma(e))}</span>
          </li>
        ))}
      </ul>
      <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
        <h2 id="t-nova" className="text-lg">
          Registrar nota emitida
        </h2>
        <Formulario acao={emitirFatura} botao="Registrar" variante="destaque" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Cliente" name="entidade" required>
              <option value="">Escolha</option>
              {entidades.data.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Competência" name="competencia" type="month" required />
            <Campo rotulo="Nota fiscal" name="nota" required maxLength={40} />
            <Campo rotulo="Valor (R$)" name="valor" required inputMode="decimal" />
            <Campo rotulo="Vencimento" name="vencimento" type="date" required />
          </div>
        </Formulario>
      </Painel>
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Notas
        </h2>
        <form className="flex flex-wrap items-end gap-3 p-4" role="search">
          <Escolha rotulo="Situação" name="situacao" defaultValue={filtro}>
            <option value="">Todas as situações</option>
            <option value="a_vencer">A vencer</option>
            <option value="em_atraso">Em atraso</option>
            <option value="paga">Paga</option>
            <option value="cancelada">Cancelada</option>
          </Escolha>
          <button type="submit" className="min-h-10 rounded-[10px] border border-border-forte px-4 text-[13px] font-medium">
            Filtrar
          </button>
        </form>
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de notas">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col">Competência</th>
                  <th scope="col">Nota fiscal</th>
                  <th scope="col">Valor</th>
                  <th scope="col">Vencimento</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((f) => {
                  const [nivel, rotulo] = ROTULOS[f.estado];
                  return (
                    <tr key={f.id}>
                      <td>{um(f.entidades as { nome: string } | { nome: string }[] | null)?.nome}</td>
                      <td>{competencia(f.competencia)}</td>
                      <td>{f.nota_fiscal}</td>
                      <td className="tabular-nums">{reais.format(Number(f.valor))}</td>
                      <td className="tabular-nums">{br(f.vencimento)}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                        {f.recebido_em && <span className="block text-xs text-muted">em {br(f.recebido_em)}</span>}
                      </td>
                      <td>
                        {f.estado === "a_vencer" || f.estado === "em_atraso" ? (
                          <div className="grid gap-2">
                            <Formulario acao={registrarRecebimento} botao={`Registrar recebimento da nota ${f.nota_fiscal}`} variante="normal">
                              <input type="hidden" name="id" value={f.id} />
                              <Campo rotulo="Data do recebimento" name="data" type="date" required max={dia} />
                            </Formulario>
                            <Formulario acao={cancelarFatura} botao={`Cancelar a nota ${f.nota_fiscal}`} variante="normal">
                              <input type="hidden" name="id" value={f.id} />
                              <Campo rotulo="Motivo do cancelamento" name="motivo" required minLength={10} maxLength={300} />
                            </Formulario>
                          </div>
                        ) : (
                          "-"
                        )}
                      </td>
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
