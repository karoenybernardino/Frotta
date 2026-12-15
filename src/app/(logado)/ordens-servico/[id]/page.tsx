import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { br, um } from "@/lib/frota/comum";
import { frotaParaSim } from "@/lib/frota/dados-sim";
import { adicionarVeiculo, cancelarOrdem, concluirOrdem, retirarVeiculo } from "@/lib/manutencao/acoes";
import { SITUACOES_OS, somarValores } from "@/lib/manutencao/ordem";
import { TIPOS_DOC } from "@/lib/sim/dominios";
import { conferirFrota } from "@/lib/sim/frota";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Ordem de serviço · FROTTA" };

const reais = (v: string) => `R$ ${v.replace(".", ",")}`;

type Linha = {
  id: string; veiculo_id: string; odometro: number; valor_total: string; descricao: string; ja_no_sim: boolean; cancelado_em: string | null;
  motivo_cancelamento: string | null; veiculos: { placa: string | null; marca: string; modelo: string } | { placa: string | null; marca: string; modelo: string }[];
};

export default async function Ordem({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = (await clienteSessao())!;
  const [lida, linhasLidas] = await Promise.all([
    supabase.from("ordens_servico").select("*, fornecedores(nome, tipo_doc, documento)").eq("id", id).maybeSingle(),
    supabase
      .from("os_veiculos")
      .select("id, veiculo_id, odometro, valor_total::text, descricao, ja_no_sim, cancelado_em, motivo_cancelamento, veiculos(placa, marca, modelo)")
      .eq("os_id", id)
      .order("criado_em"),
  ]);
  if (lida.error || linhasLidas.error) throw new Error("Não foi possível carregar a ordem de serviço.");
  const o = lida.data;
  if (!o) notFound();
  const oficina = um(o.fornecedores as { nome: string; tipo_doc: string; documento: string } | { nome: string; tipo_doc: string; documento: string }[] | null);
  const todas = linhasLidas.data as unknown as Linha[];
  const ativas = todas.filter((l) => l.cancelado_em === null);
  const retiradas = todas.filter((l) => l.cancelado_em !== null && o.situacao !== "cancelada");

  const gestor = pessoa.papeis.includes("gestor_geral");
  const aberta = o.situacao === "aberta";
  const noSim = ativas.some((l) => l.ja_no_sim);

  // Conferência do SIM sobre o mês da ordem, por veículo.
  const mes = o.data_os.slice(0, 7).replace("-", "");
  const [frota, entidade, candidatos] = await Promise.all([
    o.situacao === "cancelada" ? null : frotaParaSim(supabase, mes),
    supabase.from("entidades").select("tipo").single(),
    gestor && aberta && !noSim
      ? supabase.from("veiculos_situacao").select("id, placa, marca, modelo").not("uo_nome", "is", null).order("placa").limit(1000)
      : null,
  ]);
  const erros = frota && !entidade.error ? conferirFrota(frota, mes, entidade.data.tipo as "P" | "C").errosPorOrdem : new Map();
  const jaNaOrdem = new Set(ativas.map((l) => l.veiculo_id));

  return (
    <>
      <Cabecalho titulo={`Ordem de serviço ${o.numero}`} texto={`${br(o.data_os)} · ${oficina?.nome ?? "Oficina do cadastro"} · ${SITUACOES_OS[o.situacao as keyof typeof SITUACOES_OS]}`}>
        <Link href={`/ordens-servico?mes=${mes}`} className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>

      <Painel aria-label="Dados da ordem" className="grid gap-1 p-5">
        {o.situacao === "cancelada" && (
          <p role="status" className="font-semibold text-erro">
            Cancelada em {dataHora(o.cancelado_em)}: {o.motivo_cancelamento}
          </p>
        )}
        {o.situacao === "concluida" && <p className="font-semibold text-sucesso">Concluída em {br(o.data_conclusao)}.</p>}
        <p>
          Oficina: {oficina ? `${oficina.nome}, ${TIPOS_DOC[oficina.tipo_doc as "1" | "2"]} ${oficina.documento}` : "não visível para o seu perfil"}.
        </p>
        <p>
          Nota de empenho {o.empenho_numero}, de {br(o.empenho_data)}.
        </p>
        <p>
          Responsável: {o.nome_responsavel}, CPF ***.{o.cpf_responsavel.slice(3, 6)}.***-**.
        </p>
        {noSim && <p className="text-muted">Já enviada ao SIM. A correção é por requerimento ao TCE.</p>}
      </Painel>

      <Painel aria-labelledby="t-veiculos" className="grid gap-3 p-5">
        <h2 id="t-veiculos" className="text-lg">
          Veículos da ordem
        </h2>
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Veículos da ordem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Veículo</th>
                <th scope="col">Hodômetro</th>
                <th scope="col">Serviço</th>
                <th scope="col">Valor (R$)</th>
                <th scope="col">Conferência</th>
                {gestor && aberta && !noSim && ativas.length > 1 && <th scope="col">Retirar</th>}
              </tr>
            </thead>
            <tbody>
              {ativas.map((l) => {
                const v = um(l.veiculos)!;
                const e = erros.get(l.id);
                return (
                  <tr key={l.id}>
                    <td>
                      <Link href={`/veiculos/${l.veiculo_id}`} className="underline">
                        {v.placa ?? v.modelo}
                      </Link>{" "}
                      {v.marca} {v.modelo}
                    </td>
                    <td className="tabular-nums">{l.odometro.toLocaleString("pt-BR")} km</td>
                    <td>{l.descricao}</td>
                    <td className="tabular-nums">{l.valor_total.replace(".", ",")}</td>
                    <td>
                      {e?.length ? (
                        <Situacao nivel="erro" texto={e[0]!.mensagem.replace(/^Tabela \d+, linha \d+: /, "")} />
                      ) : o.situacao === "cancelada" ? (
                        <Situacao nivel="neutro" texto="Cancelada" />
                      ) : (
                        <Situacao nivel="ok" texto="Conferida" />
                      )}
                    </td>
                    {gestor && aberta && !noSim && ativas.length > 1 && (
                      <td>
                        <details>
                          <summary className="cursor-pointer text-[13px] font-medium">
                            Retirar<span className="sr-only"> {v.placa ?? v.modelo} da ordem</span>
                          </summary>
                          <div className="mt-2 min-w-[260px]">
                            <Formulario acao={retirarVeiculo} botao="Tirar da ordem" variante="normal">
                              <input type="hidden" name="os_id" value={id} />
                              <input type="hidden" name="linha" value={l.id} />
                              <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} autoComplete="off" />
                            </Formulario>
                          </div>
                        </details>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[13px] font-semibold">Total da ordem: {reais(somarValores(ativas.map((l) => l.valor_total)))}</p>
        {retiradas.length > 0 && (
          <ul className="text-[13px] text-muted">
            {retiradas.map((l) => (
              <li key={l.id}>
                Retirado: {um(l.veiculos)!.placa ?? um(l.veiculos)!.modelo}. {l.motivo_cancelamento}
              </li>
            ))}
          </ul>
        )}
      </Painel>

      {gestor && aberta && !noSim && candidatos?.data && (
        <Painel aria-labelledby="t-acrescentar" className="grid gap-3 p-5">
          <h2 id="t-acrescentar" className="text-lg">
            Acrescentar veículo
          </h2>
          <p className="text-[13px] text-muted">O empenho e a oficina valem para todos. Cada veículo vira um registro da 995.</p>
          <Formulario acao={adicionarVeiculo} botao="Acrescentar à ordem" variante="normal" limpar>
            <input type="hidden" name="os_id" value={id} />
            <div className="grid gap-4 min-[700px]:grid-cols-4">
              <Escolha rotulo="Veículo a acrescentar" name="veiculo_id" required>
                <option value="">Escolha</option>
                {candidatos.data.filter((v) => !jaNaOrdem.has(v.id)).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Hodômetro (km)" name="odometro" required inputMode="numeric" maxLength={6} />
              <Campo rotulo="Valor deste veículo (R$)" name="valor_total" required inputMode="decimal" />
              <Campo rotulo="Serviço neste veículo" name="descricao" required maxLength={255} />
            </div>
          </Formulario>
        </Painel>
      )}

      {gestor && aberta && !noSim && (
        <Painel aria-labelledby="t-concluir" className="grid gap-3 p-5">
          <h2 id="t-concluir" className="text-lg">
            Concluir a ordem
          </h2>
          <p className="text-[13px] text-muted">Enquanto a ordem está aberta, o veículo não abastece. Concluir libera o abastecimento a partir da data informada.</p>
          <Formulario acao={concluirOrdem} botao="Concluir ordem" variante="normal">
            <input type="hidden" name="id" value={id} />
            <div className="max-w-[240px]">
              <Campo rotulo="Data da conclusão" name="data" type="date" required defaultValue={hoje()} min={o.data_os} />
            </div>
          </Formulario>
        </Painel>
      )}

      <Documentos dono="ordem_servico" donoId={id} podeGerar={gestor && o.situacao !== "cancelada"} titulo="Ordem em PDF" />
      <Anexos dono="ordem_servico" donoId={id} podeEnviar={gestor && o.situacao !== "cancelada"} />

      {gestor && o.situacao !== "cancelada" && !noSim && (
        <Painel aria-labelledby="t-cancelar" className="grid gap-3 p-5">
          <h2 id="t-cancelar" className="text-lg">
            Cancelar a ordem
          </h2>
          <details>
            <summary className="cursor-pointer text-[13px] font-medium">Lançada errada? Cancele e lance de novo</summary>
            <div className="mt-3 max-w-[480px]">
              <Formulario acao={cancelarOrdem} botao="Cancelar esta ordem" variante="normal">
                <input type="hidden" name="id" value={id} />
                <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} autoComplete="off" dica="A ordem sai das contas e fica no histórico." />
              </Formulario>
            </div>
          </details>
        </Painel>
      )}
      <Historico ids={[id, ...todas.map((l) => l.id)]} />
    </>
  );
}
