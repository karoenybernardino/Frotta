import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { ALERTAS, type AlertaCodigo } from "@/lib/abastecimento/alertas";
import { cancelarAbastecimento } from "@/lib/abastecimento/acoes";
import { dataHora } from "@/lib/auditoria/auditoria";
import { br, um } from "@/lib/frota/comum";
import { COMBUSTIVEIS_994, PAGAMENTOS, UNIDADES_MEDIDA } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { SeloEvidencia } from "@/ui/SeloEvidencia";

export const metadata: Metadata = { title: "Abastecimento · FROTTA" };

const reais = (v: string) => `R$ ${v.replace(".", ",")}`;

export default async function Abastecimento({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = (await clienteSessao())!;
  const [lido, provas] = await Promise.all([
    supabase
      .from("abastecimentos")
      .select("*, quantidade::text, preco_unitario::text, valor_total::text, veiculos(placa, marca, modelo), fornecedores(nome)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("abastecimento_provas").select("provas").eq("id", id).maybeSingle(),
  ]);
  if (lido.error || provas.error) throw new Error("Não foi possível carregar o abastecimento.");
  const a = lido.data;
  if (!a) notFound();
  const v = a.veiculos as { placa: string | null; marca: string; modelo: string };
  const fornecedor = um(a.fornecedores as { nome: string } | { nome: string }[] | null);
  // Presenças no mesmo posto e dia (horário de Fortaleza). O RLS só entrega ao gestor e ao controle interno.
  const presencas = await supabase
    .from("presencas_posto")
    .select("id, situacao, distancia_m, registrada_em, condutores(nome)")
    .eq("fornecedor_id", a.fornecedor_id)
    .gte("registrada_em", `${a.data}T00:00:00-03:00`)
    .lte("registrada_em", `${a.data}T23:59:59-03:00`)
    .order("registrada_em");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const cancelado = a.cancelado_em !== null;
  const alertas = (a.alertas as string[]).map((c) => ALERTAS[c as AlertaCodigo] ?? c);

  return (
    <>
      <Cabecalho titulo={`Abastecimento de ${v.placa ?? v.modelo}`} texto={`${v.marca} ${v.modelo} · ${br(a.data)}`}>
        <Link href={`/abastecimentos?mes=${a.referencia}`} className={LINK_NORMAL}>
          Voltar
        </Link>
        <Link href={`/veiculos/${a.veiculo_id}`} className={LINK_NORMAL}>
          Ver veículo
        </Link>
      </Cabecalho>

      <Painel aria-label="Dados do abastecimento" className="grid gap-1 p-5">
        {cancelado && (
          <p role="status" className="font-semibold text-erro">
            Cancelado em {dataHora(a.cancelado_em)}: {a.motivo_cancelamento}
          </p>
        )}
        <p>
          {br(a.data)}
          {a.hora ? ` às ${String(a.hora).slice(0, 5)}` : ""}, hodômetro {a.odometro.toLocaleString("pt-BR")} km.
        </p>
        <p>
          {COMBUSTIVEIS_994[a.combustivel as keyof typeof COMBUSTIVEIS_994]}: {a.quantidade.replace(".", ",")} {UNIDADES_MEDIDA[a.unidade_medida as keyof typeof UNIDADES_MEDIDA]}, a {reais(a.preco_unitario)}.
          Total {reais(a.valor_total)}.
        </p>
        <p>
          {PAGAMENTOS[a.tipo_pagamento as keyof typeof PAGAMENTOS]}. Fornecedor: {fornecedor?.nome ?? "—"}.
          {a.empenho ? ` Empenho ${a.empenho}.` : ""}
        </p>
        <p>
          Servidor: {a.nome_responsavel}, CPF ***.{a.cpf_responsavel.slice(3, 6)}.***-**.
        </p>
        {alertas.length > 0 && <p className="text-accent-text">Alertas: {alertas.join("; ")}.</p>}
        <p className="pt-1">
          <SeloEvidencia categorias={provas.data?.provas ?? []} detalhado />
        </p>
      </Painel>

      {(presencas.data?.length ?? 0) > 0 && (
        <Painel aria-labelledby="t-presenca" className="grid gap-2 p-5">
          <h2 id="t-presenca" className="text-lg">
            Presença no posto neste dia
          </h2>
          <ul className="grid gap-1">
            {presencas.data!.map((p) => (
              <li key={p.id}>
                {dataHora(p.registrada_em)}, {um(p.condutores as { nome: string } | { nome: string }[] | null)?.nome ?? "Motorista"}:{" "}
                {p.situacao === "dentro" ? "no posto" : p.situacao === "fora" ? "longe do posto" : "sem posição"}
                {p.distancia_m === null ? "" : `, a ${p.distancia_m} m`}.
              </li>
            ))}
          </ul>
        </Painel>
      )}

      <Documentos dono="abastecimento" donoId={id} podeGerar={gestor && !cancelado} titulo="Comprovante em PDF" />
      <Anexos dono="abastecimento" donoId={id} podeEnviar={gestor && !cancelado} />

      {gestor && !cancelado && (
        <Painel aria-labelledby="t-cancelar" className="grid gap-3 p-5">
          <h2 id="t-cancelar" className="text-lg">
            Cancelar lançamento
          </h2>
          {a.ja_no_sim ? (
            <p className="text-muted">Este abastecimento já foi enviado ao SIM. A correção é por requerimento ao TCE.</p>
          ) : (
            <details>
              <summary className="cursor-pointer text-[13px] font-medium">Lançado errado? Cancele e lance de novo</summary>
              <div className="mt-3 max-w-[480px]">
                <Formulario acao={cancelarAbastecimento} botao="Cancelar este lançamento" variante="normal">
                  <input type="hidden" name="id" value={id} />
                  <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} autoComplete="off" dica="O lançamento sai das contas e fica no histórico." />
                </Formulario>
              </div>
            </details>
          )}
        </Painel>
      )}
      <Historico ids={[id]} />
    </>
  );
}
