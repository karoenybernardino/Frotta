import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { salvarRota } from "@/lib/escolar/acoes";
import { moduloEscolar } from "@/lib/escolar/dados";
import { FONTES, PAPEIS_ALUNOS, PAPEIS_ESCOLAR, TURNOS } from "@/lib/escolar/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Rotas escolares · FROTTA" };

// T70: paradas, turno, escola e km de cada rota.
export default async function Rotas({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const pessoa = await exigirPapel(...PAPEIS_ESCOLAR);
  const supabase = (await clienteSessao())!;
  const { editar } = await searchParams;
  const [ligado, rotas, veiculos, condutores, unidades, alunos] = await Promise.all([
    moduloEscolar(supabase, pessoa.entidadeId!),
    supabase.from("rotas_escolares").select("*").order("nome").limit(500),
    supabase.from("veiculos").select("id, placa, modelo, lugares").order("placa").limit(1000),
    supabase.from("condutores").select("id, nome").eq("ativo", true).contains("cursos", ["escolar"]).gte("cnh_validade", hoje()).order("nome"),
    supabase.from("unidades").select("id, nome").eq("ativa", true).order("nome"),
    supabase.from("alunos_rota").select("rota_id").limit(10000),
  ]);
  if (rotas.error || veiculos.error || condutores.error || unidades.error || alunos.error) throw new Error("Não foi possível carregar as rotas.");
  const escreve = pessoa.papeis.some((p) => PAPEIS_ALUNOS.includes(p));
  const placa = new Map(veiculos.data.map((v) => [v.id, v.placa ?? v.modelo]));
  const atual = rotas.data.find((r) => r.id === editar);
  const contagem = Map.groupBy(alunos.data, (a) => a.rota_id);

  return (
    <>
      <Cabecalho titulo="Rotas escolares" texto="Paradas, turno, escola e km de cada rota. O veículo precisa ter lugares para os alunos da rota." />
      {!ligado && <p role="status" className="font-semibold">O módulo Escolar e pacientes está desligado para a sua entidade.</p>}
      <Tabela
        titulo="Rotas"
        colunas={["Rota", "Escola", "Turno", "Veículo", "Km por dia", "Paradas", "Alunos", "Ação"]}
        vazio="Nenhuma rota cadastrada."
        linhas={rotas.data.map((r) => ({
          id: r.id,
          celulas: [
            r.ativa ? r.nome : `${r.nome} (desativada)`, r.escola, TURNOS[r.turno as keyof typeof TURNOS], placa.get(r.veiculo_id) ?? "", r.km_dia, r.paradas.length,
            escreve ? (contagem.get(r.id)?.length ?? 0) : "restrito",
            escreve ? (
              <Link key="e" href={`/escolar/rotas?editar=${r.id}`} className="underline" aria-label={`Editar a rota ${r.nome}`}>
                Editar
              </Link>
            ) : null,
          ],
        }))}
      />
      {ligado && escreve && (
        <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
          <h2 id="t-form" className="text-lg">
            {atual ? `Editar a rota ${atual.nome}` : "Nova rota"}
          </h2>
          <Formulario key={atual?.id ?? "nova"} acao={salvarRota} botao={atual ? "Salvar rota" : "Criar rota"} limpar={!atual}>
            <input type="hidden" name="id" value={atual?.id ?? ""} />
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Campo rotulo="Nome da rota" name="nome" required minLength={3} maxLength={40} defaultValue={atual?.nome} />
              <Campo rotulo="Escola" name="escola" required minLength={3} maxLength={80} list="escolas" defaultValue={atual?.escola} />
              <Escolha rotulo="Secretaria" name="unidade_id" required defaultValue={atual?.unidade_id}>
                {unidades.data.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Turno" name="turno" defaultValue={atual?.turno}>
                {Object.entries(TURNOS).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Veículo" name="veiculo_id" required defaultValue={atual?.veiculo_id}>
                {veiculos.data.map((v) => (
                  <option key={v.id} value={v.id}>
                    {`${v.placa ?? "Sem placa"}, ${v.modelo}${v.lugares ? ` (${v.lugares} lugares)` : " (lugares não informados)"}`}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Condutor" name="condutor_id" required defaultValue={atual?.condutor_id} dica="Só aparece quem tem o curso de transporte escolar e a CNH em dia.">
                {condutores.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Km por dia" name="km_dia" required inputMode="numeric" maxLength={3} defaultValue={atual?.km_dia} />
              <Escolha rotulo="Fonte do recurso" name="fonte" defaultValue={atual?.fonte}>
                {Object.entries(FONTES).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              {atual && (
                <Escolha rotulo="Situação" name="ativa" defaultValue={atual.ativa ? "sim" : "nao"}>
                  <option value="sim">Ativa</option>
                  <option value="nao">Desativada</option>
                </Escolha>
              )}
            </div>
            <label className="grid gap-1.5 text-xs font-semibold">
              Paradas (uma por linha)
              <textarea name="paradas" rows={4} required maxLength={2000} defaultValue={atual?.paradas.join("\n")} className="rounded-[10px] border border-border-forte bg-surface p-3 text-sm font-normal text-text" />
            </label>
            <datalist id="escolas">
              {[...new Set(rotas.data.map((r) => r.escola))].map((e) => (
                <option key={e} value={e} />
              ))}
            </datalist>
          </Formulario>
        </Painel>
      )}
    </>
  );
}
