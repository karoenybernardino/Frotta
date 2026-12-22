import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { definirFimAnoLetivo, incluirAluno, retirarAluno } from "@/lib/escolar/acoes";
import { fimAnoLetivo, moduloEscolar } from "@/lib/escolar/dados";
import { PAPEIS_ALUNOS, SERIES, TURNOS, avisoAnoLetivo } from "@/lib/escolar/regras";
import { hoje } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Alunos por rota · FROTTA" };

// T71: nome, série e parada. Nada além disso (LGPD).
export default async function Alunos({ searchParams }: { searchParams: Promise<{ rota?: string }> }) {
  const pessoa = await exigirPapel(...PAPEIS_ALUNOS);
  const supabase = (await clienteSessao())!;
  const { rota: pedida } = await searchParams;
  const [ligado, rotas] = await Promise.all([
    moduloEscolar(supabase, pessoa.entidadeId!),
    supabase.from("rotas_escolares").select("id, nome, turno, paradas, veiculo_id").eq("ativa", true).order("nome"),
  ]);
  const fim = await fimAnoLetivo(supabase);
  const aviso = ligado ? avisoAnoLetivo(fim, hoje()) : null;
  if (rotas.error) throw new Error("Não foi possível carregar as rotas.");
  const rota = rotas.data.find((r) => r.id === pedida) ?? rotas.data[0];
  const [alunos, veiculo] = rota
    ? await Promise.all([
        supabase.from("alunos_rota").select("id, nome, serie, parada").eq("rota_id", rota.id).order("nome"),
        supabase.from("veiculos").select("lugares").eq("id", rota.veiculo_id).maybeSingle(),
      ])
    : [null, null];
  if (alunos?.error) throw new Error("Não foi possível carregar os alunos.");

  return (
    <>
      <Cabecalho titulo="Alunos por rota" texto="Só o dado necessário: nome, série e parada. Sem CPF, endereço completo ou dado de saúde (LGPD)." />
      {!ligado && <p role="status" className="font-semibold">O módulo Escolar e pacientes está desligado para a sua entidade.</p>}
      {aviso && <p role="status" className="font-semibold">{aviso}</p>}
      {ligado && pessoa.papeis.includes("gestor_geral") && (
        <Painel aria-label="Ano letivo" className="p-4">
          <Formulario key={fim ?? ""} acao={definirFimAnoLetivo} botao="Salvar data" variante="normal">
            <Campo rotulo="Fim do ano letivo" name="fim" type="date" required min={hoje()} defaultValue={fim ?? ""} dica="Depois desse dia, os nomes dos alunos são apagados." />
          </Formulario>
        </Painel>
      )}
      {ligado && (
        <details className="text-[13px]">
          <summary className="cursor-pointer underline">Aviso para as famílias, na matrícula do transporte</summary>
          <p className="pt-2">
            Para organizar a rota, a Secretaria registra o nome, a série e a parada do aluno. Esses dados não são publicados e saem do sistema quando ele deixa a rota ou acaba o ano letivo.
          </p>
        </details>
      )}
      {!rota ? (
        <p className="text-muted">Cadastre uma rota primeiro.</p>
      ) : (
        <>
          <Painel aria-label="Rota" className="p-4">
            <form className="flex flex-wrap items-end gap-3" role="search">
              <Escolha rotulo="Rota" name="rota" defaultValue={rota.id}>
                {rotas.data.map((r) => (
                  <option key={r.id} value={r.id}>
                    {`${r.nome}, ${TURNOS[r.turno as keyof typeof TURNOS]}`}
                  </option>
                ))}
              </Escolha>
              <Botao type="submit" className="min-h-[42px]">
                Ver rota
              </Botao>
              <p className="text-xs text-muted">
                {alunos!.data!.length} de {veiculo?.data?.lugares ?? "?"} lugares
              </p>
            </form>
          </Painel>
          <Tabela
            titulo={rota.nome}
            colunas={["Aluno", "Série", "Parada", "Ação"]}
            vazio="Nenhum aluno nesta rota."
            linhas={alunos!.data!.map((a) => ({
              id: a.id,
              celulas: [
                a.nome, a.serie, a.parada,
                <Formulario key="r" acao={retirarAluno} botao="Retirar" variante="normal">
                  <input type="hidden" name="id" value={a.id} />
                </Formulario>,
              ],
            }))}
          />
          <Painel aria-labelledby="t-incluir" className="grid gap-4 p-5">
            <h2 id="t-incluir" className="text-lg">
              Incluir aluno
            </h2>
            <Formulario key={rota.id} acao={incluirAluno} botao="Incluir" limpar>
              <input type="hidden" name="rota_id" value={rota.id} />
              <div className="grid gap-4 min-[700px]:grid-cols-3">
                <Campo rotulo="Nome do aluno" name="nome" required maxLength={60} autoComplete="off" />
                <Escolha rotulo="Série" name="serie">
                  {SERIES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </Escolha>
                <Escolha rotulo="Parada" name="parada" required>
                  {rota.paradas.map((p: string) => (
                    <option key={p}>{p}</option>
                  ))}
                </Escolha>
              </div>
            </Formulario>
          </Painel>
        </>
      )}
    </>
  );
}
