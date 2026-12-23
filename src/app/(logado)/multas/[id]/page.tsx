import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { indicarCondutor, pagarMulta, recorrerMulta } from "@/lib/ocorrencias/acoes";
import { SITUACOES_MULTA } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Multa · FROTTA" };

export default async function Multa({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte", "administrador");
  const { id } = await params;
  const supabase = (await clienteSessao())!;
  const [multa, condutores] = await Promise.all([
    supabase.from("multas").select("*, condutores(nome), veiculos(placa, modelo)").eq("id", id).maybeSingle(),
    supabase.from("condutores").select("id, nome").eq("ativo", true).order("nome").limit(500),
  ]);
  if (multa.error || !multa.data) notFound();
  if (condutores.error) throw new Error("Não foi possível carregar os condutores.");
  const m = multa.data;
  const condutor = (m.condutores as unknown as { nome: string } | null)?.nome;
  const veiculo = m.veiculos as unknown as { placa: string | null; modelo: string } | null;
  const gestor = pessoa.papeis.includes("gestor_geral");
  const dia = hoje();
  const dados: [string, string][] = [
    ["Veículo", veiculo?.placa ?? veiculo?.modelo ?? ""],
    ["Quando", `${br(m.data)} às ${String(m.hora).slice(0, 5)}`],
    ["Local", m.local],
    ["Infração", `${m.codigo_infracao}, ${m.descricao}, ${m.pontos} pontos`],
    ["Valor", `R$ ${decimal2(m.valor)}`],
    ["Órgão autuador", m.orgao],
    ["Notificação", `Recebida em ${br(m.recebida_em)}, indicar até ${br(m.indicar_ate)}`],
    ["Condutor", condutor ? `${condutor} (${m.condutor_por === "uso" ? "pelo registro de uso" : "indicado à mão"})` : "A indicar"],
    ["Situação", SITUACOES_MULTA[m.situacao as keyof typeof SITUACOES_MULTA]],
    ["Recurso", m.motivo_recurso ?? "Sem recurso"],
    ["Pagamento", m.pago_em ? `${br(m.pago_em)}, comprovante ${m.comprovante}` : "Não paga"],
  ];

  return (
    <>
      <Cabecalho titulo={`Multa ${m.auto}`} texto="Indicação do condutor, recurso e pagamento.">
        <Link href="/multas" className={LINK_NORMAL}>
          Ver multas
        </Link>
      </Cabecalho>
      <Painel aria-label="Dados da multa" className="p-5">
        <dl className="grid gap-3 min-[700px]:grid-cols-2">
          {dados.map(([t, v]) => (
            <div key={t}>
              <dt className="text-xs font-semibold text-muted">{t}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Painel>

      {gestor && m.situacao === "indicar" && (
        <Painel aria-labelledby="t-indicar" className="grid gap-4 p-5">
          <h2 id="t-indicar" className="text-lg">
            Indicar condutor
          </h2>
          <Formulario acao={indicarCondutor} botao="Indicar">
            <input type="hidden" name="id" value={m.id} />
            <Escolha rotulo="Condutor" name="condutor" required>
              <option value="">Escolha</option>
              {condutores.data.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Escolha>
          </Formulario>
        </Painel>
      )}
      {gestor && ["indicar", "pagar"].includes(m.situacao) && (
        <Painel aria-labelledby="t-recurso" className="grid gap-4 p-5">
          <h2 id="t-recurso" className="text-lg">
            Registrar recurso
          </h2>
          <Formulario acao={recorrerMulta} botao="Registrar recurso" variante="normal">
            <input type="hidden" name="id" value={m.id} />
            <Campo rotulo="Motivo do recurso" name="motivo" required minLength={20} maxLength={500} />
          </Formulario>
        </Painel>
      )}
      {gestor && m.situacao !== "concluida" && (
        <Painel aria-labelledby="t-pagar" className="grid gap-4 p-5">
          <h2 id="t-pagar" className="text-lg">
            Registrar pagamento
          </h2>
          <Formulario acao={pagarMulta} botao="Registrar pagamento">
            <input type="hidden" name="id" value={m.id} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Campo rotulo="Data do pagamento" name="data" type="date" min={m.data} max={dia} required />
              <Campo rotulo="Comprovante" name="comprovante" required maxLength={60} />
            </div>
          </Formulario>
        </Painel>
      )}
      <Anexos dono="multa" donoId={m.id} podeEnviar={gestor} />
    </>
  );
}
