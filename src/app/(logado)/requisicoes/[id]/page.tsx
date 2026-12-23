import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { um } from "@/lib/frota/comum";
import { cancelarRequisicao } from "@/lib/requisicoes/acoes";
import { COMBUSTIVEIS, SITUACAO_REQUISICAO } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Qr } from "./Qr";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Requisição · FROTTA" };

export default async function Requisicao({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador", "fiscal_contrato");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const { data: r, error } = await supabase
    .from("requisicoes")
    .select("*, fornecedores(nome)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar a requisição.");
  if (!r) notFound();
  const [nivel, rotulo] = SITUACAO_REQUISICAO[r.situacao as keyof typeof SITUACAO_REQUISICAO];
  const podeCancelar = r.situacao === "emitida" && pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");

  return (
    <>
      <Cabecalho titulo={r.codigo} texto="O motorista vê o QR no app quando o veículo está com ele; se precisar, entregue o código. O posto lê o QR com a câmera, ou digita o código, e confirma o abastecimento.">
        <Link href="/requisicoes" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-codigo" className="grid gap-3 p-5">
        <h2 id="t-codigo" className="text-lg">
          Código para o posto
        </h2>
        <p className="text-[40px] leading-none font-semibold tracking-wider tabular-nums">{r.codigo}</p>
        {r.situacao === "emitida" && <Qr codigo={r.codigo} />}
        <Situacao nivel={nivel} texto={rotulo} />
      </Painel>
      <Painel aria-labelledby="t-dados" className="p-5">
        <h2 id="t-dados" className="mb-3 text-lg">
          Dados
        </h2>
        <ul className="grid gap-2 text-[14px]">
          <li>Veículo: {r.veiculo_resumo}</li>
          <li>Posto: {um(r.fornecedores as { nome: string } | { nome: string }[] | null)?.nome}</li>
          <li>Combustível: {COMBUSTIVEIS[r.combustivel as keyof typeof COMBUSTIVEIS]}</li>
          <li>Limite: {r.litros_max} L</li>
          <li>Emitida em {dataHora(r.emitida_em)} · vale até {dataHora(r.valida_ate)}</li>
          {r.situacao === "confirmada" && (
            <li>
              Abastecido em {dataHora(r.confirmada_em)}: {r.litros_confirmados} L, R$ {r.valor_confirmado}
            </li>
          )}
          {r.situacao === "cancelada" && <li>Cancelada em {dataHora(r.cancelado_em)}: {r.motivo_cancelamento}</li>}
        </ul>
      </Painel>
      {podeCancelar && (
        <Painel aria-labelledby="t-cancelar" className="grid gap-4 p-5">
          <h2 id="t-cancelar" className="text-lg">
            Cancelar
          </h2>
          <Formulario acao={cancelarRequisicao} botao="Cancelar requisição" variante="normal">
            <input type="hidden" name="id" value={r.id} />
            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} />
          </Formulario>
        </Painel>
      )}
    </>
  );
}
