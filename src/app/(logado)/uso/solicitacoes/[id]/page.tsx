import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { situacaoCnh } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { aprovarPedido, autorizarPedido, cancelarPedido, recusarPedido } from "@/lib/uso/acoes";
import { opcoes } from "@/lib/uso/dados";
import { diaHoraLocal, ESPECIAIS, SITUACOES_PEDIDO, TIPOS_PEDIDO } from "@/lib/uso/uso";
import { Anexos } from "@/ui/Anexos";
import { SEM_PACIENTE } from "@/lib/uso/aviso";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Solicitação de veículo · FROTTA" };

export default async function Pedido({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral", "controle_interno");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const { data: s, error } = await supabase.from("solicitacoes").select("*, unidades(nome)").eq("id", id).maybeSingle();
  if (error) throw new Error("Não foi possível carregar o pedido.");
  if (!s) notFound();

  const decide = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");
  // Ninguém decide o próprio pedido; o banco confere de novo.
  const posso = decide && s.solicitante_id !== pessoa.id;
  const meu = s.solicitante_id === pessoa.id;
  const [nivel, rotulo] = SITUACOES_PEDIDO[s.situacao as keyof typeof SITUACOES_PEDIDO];
  const { veiculos, condutores } = posso && s.situacao === "aguardando" ? await opcoes() : { veiculos: [], condutores: [] };
  const dia = hoje();
  const { data: reserva } = await supabase.from("agendamentos").select("id, veiculo_id, condutor_id, veiculos(placa, modelo)").eq("solicitacao_id", id).eq("situacao", "ativa").maybeSingle();

  return (
    <>
      <Cabecalho titulo={`Pedido ${String(s.numero).padStart(4, "0")}`} texto={`${um(s.unidades as { nome: string } | { nome: string }[] | null)?.nome}: ${s.finalidade}.`}>
        <Link href="/uso/solicitacoes" className={LINK_NORMAL}>
          Todos os pedidos
        </Link>
      </Cabecalho>

      <Painel aria-labelledby="t-pedido" className="grid gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="t-pedido" className="text-lg">
            O pedido
          </h2>
          <Situacao nivel={nivel} texto={rotulo} />
        </div>
        <dl className="grid gap-3 text-[13px] min-[700px]:grid-cols-3">
          <div>
            <dt className="text-muted">Saída</dt>
            <dd className="tabular-nums">{diaHoraLocal(s.saida_em)}</dd>
          </div>
          <div>
            <dt className="text-muted">Volta</dt>
            <dd className="tabular-nums">{diaHoraLocal(s.volta_em)}</dd>
          </div>
          <div>
            <dt className="text-muted">Veículo pedido</dt>
            <dd>
              {TIPOS_PEDIDO[s.tipo_veiculo as keyof typeof TIPOS_PEDIDO]}
              {s.acessibilidade ? ", com acessibilidade" : ""}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Origem</dt>
            <dd>{s.origem}</dd>
          </div>
          <div>
            <dt className="text-muted">Percurso</dt>
            <dd>
              {s.percurso}, cerca de {s.km_estimado} km
            </dd>
          </div>
          <div>
            <dt className="text-muted">Passageiros</dt>
            <dd>{s.passageiros}</dd>
          </div>
          <div>
            <dt className="text-muted">Quem recebe no destino</dt>
            <dd>{s.responsavel_destino}</dd>
          </div>
          <div>
            <dt className="text-muted">Carga</dt>
            <dd>{s.carga || "Nenhuma"}</dd>
          </div>
          <div>
            <dt className="text-muted">Motorista</dt>
            <dd>{s.precisa_motorista ? "Precisa de motorista" : "Vai com servidor habilitado"}</dd>
          </div>
        </dl>
        <p className="text-[13px]">
          <span className="font-semibold">Nomes de quem vai:</span> {s.paciente ? "não registrados (viagem de paciente ou acompanhante)." : s.nomes}
        </p>
        <p className="text-[13px]">
          <span className="font-semibold">Justificativa:</span> {s.justificativa}
        </p>
        {s.especial.length > 0 && (
          <p className="text-[13px]">
            <span className="font-semibold">Autorização especial:</span> {s.especial.map((k: string) => ESPECIAIS[k as keyof typeof ESPECIAIS]).join("; ")}.{" "}
            {s.autorizada === null ? "Aguardando." : `${s.autorizada ? "Concedida" : "Negada"}: ${s.autorizacao_obs}`}
          </p>
        )}
        {s.recusa_motivo && s.situacao === "recusada" && <p className="text-[13px]">Motivo da recusa: {s.recusa_motivo}</p>}
        {s.cancelado_motivo && <p className="text-[13px]">Motivo do cancelamento: {s.cancelado_motivo}</p>}
        {reserva && (
          <p className="text-[13px]">
            <span className="font-semibold">Reservado:</span> {um(reserva.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[] | null)?.placa ?? "veículo"}.{" "}
            <Link href="/uso/escala" className="underline">
              Ver na escala
            </Link>
          </p>
        )}
      </Painel>

      {posso && s.situacao === "em_autorizacao" && (
        <Painel aria-labelledby="t-autorizar" className="grid gap-3 p-5">
          <h2 id="t-autorizar" className="text-lg">
            Autorização especial
          </h2>
          <Formulario acao={autorizarPedido} botao="Registrar decisão" variante="destaque">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Escolha rotulo="Autoriza?" name="decisao" required>
                <option value="">Escolha</option>
                <option value="sim">Sim, autorizo</option>
                <option value="nao">Não autorizo</option>
              </Escolha>
              <Campo rotulo="Justificativa" name="obs" required minLength={15} maxLength={300} dica={`Fica na trilha. Mínimo de 15 letras. ${SEM_PACIENTE}`} />
            </div>
          </Formulario>
        </Painel>
      )}

      {posso && s.situacao === "aguardando" && (
        <Painel aria-labelledby="t-aprovar" className="grid gap-3 p-5">
          <h2 id="t-aprovar" className="text-lg">
            Aprovar e reservar
          </h2>
          <Formulario acao={aprovarPedido} botao="Aprovar pedido" variante="destaque">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Escolha rotulo="Veículo" name="veiculo" required>
                <option value="">Escolha</option>
                {veiculos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Motorista" name="condutor" required dica="CNH vencida não pode ser escolhida.">
                <option value="">Escolha</option>
                {condutores.map((c) => (
                  <option key={c.id} value={c.id} disabled={situacaoCnh(c.cnh_validade, dia).vencida}>
                    {c.nome}, categoria {c.cnh_categoria}
                    {situacaoCnh(c.cnh_validade, dia).vencida ? " (CNH vencida)" : ""}
                  </option>
                ))}
              </Escolha>
            </div>
          </Formulario>
          <Formulario acao={recusarPedido} botao="Recusar pedido" variante="normal">
            <input type="hidden" name="id" value={id} />
            <Campo rotulo="Motivo da recusa" name="motivo" required minLength={10} maxLength={300} dica={`Mínimo de 10 letras. ${SEM_PACIENTE}`} />
          </Formulario>
        </Painel>
      )}

      {(meu || decide) && ["em_autorizacao", "aguardando", "aprovada"].includes(s.situacao) && (
        <Painel aria-labelledby="t-cancelar" className="grid gap-3 p-5">
          <h2 id="t-cancelar" className="text-lg">
            Cancelar o pedido
          </h2>
          <p className="text-[13px] text-muted">Se já estava aprovado, a reserva do veículo e do motorista é desfeita. Depois que o veículo sai, não dá mais para cancelar.</p>
          <Formulario acao={cancelarPedido} botao="Cancelar pedido" variante="normal">
            <input type="hidden" name="id" value={id} />
            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} dica={`Mínimo de 10 letras. ${SEM_PACIENTE}`} />
          </Formulario>
        </Painel>
      )}

      <Documentos dono="solicitacao" donoId={id} podeGerar={s.situacao !== "cancelada"} titulo="Pedido em PDF" />
      <Anexos dono="solicitacao" donoId={id} podeEnviar={s.situacao !== "cancelada" && (meu || decide)} />
      <Historico ids={[id]} />
    </>
  );
}
