import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { excluirProcesso } from "@/lib/acesso/excluir";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { avaliarProcesso, editarProcesso, leiloarProcesso } from "@/lib/ocorrencias/acoes";
import { MOTIVOS_LEILAO } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { CampoSenha } from "@/ui/CampoSenha";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Processo de baixa · FROTTA" };

export default async function Processo({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "administrador");
  const { id } = await params;
  const supabase = (await clienteSessao())!;
  const { data: p, error } = await supabase.from("processos_baixa").select("*, veiculos(placa, modelo)").eq("id", id).maybeSingle();
  if (error || !p) notFound();
  const veiculo = p.veiculos as unknown as { placa: string | null; modelo: string } | null;
  const gestor = pessoa.papeis.includes("gestor_geral");
  const dia = hoje();
  const dados: [string, string][] = [
    ["Laudo", `${p.laudo_numero}, de ${br(p.laudo_data)}. ${MOTIVOS_LEILAO[p.motivo as keyof typeof MOTIVOS_LEILAO]}.`],
    ["Avaliação", p.avaliacao_valor ? `R$ ${decimal2(p.avaliacao_valor)}, em ${br(p.avaliacao_data!)}` : "A fazer"],
    ["Leilão", p.leilao_data ? `Edital ${p.edital}, ${br(p.leilao_data)}. ${p.arrematante}, R$ ${decimal2(p.leilao_valor!)}` : "A fazer"],
  ];

  return (
    <>
      <Cabecalho titulo={`Baixa de ${veiculo?.placa ?? veiculo?.modelo ?? "veículo"}`} texto="Anexe o documento de cada etapa para liberar a seguinte.">
        <Link href="/leilao" className={LINK_NORMAL}>
          Ver processos
        </Link>
      </Cabecalho>
      <Painel aria-label="Etapas do processo" className="p-5">
        <dl className="grid gap-3">
          {dados.map(([t, v]) => (
            <div key={t}>
              <dt className="text-xs font-semibold text-muted">{t}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Painel>
      {gestor && !p.avaliacao_valor && (
        <Painel aria-labelledby="t-aval" className="grid gap-4 p-5">
          <h2 id="t-aval" className="text-lg">
            Avaliação
          </h2>
          <Formulario acao={avaliarProcesso} botao="Concluir avaliação">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Campo rotulo="Valor avaliado (R$)" name="valor" inputMode="decimal" required />
              <Campo rotulo="Data da avaliação" name="data" type="date" min={p.laudo_data} max={dia} required />
            </div>
          </Formulario>
        </Painel>
      )}
      {gestor && p.avaliacao_valor && !p.leilao_data && (
        <Painel aria-labelledby="t-leilao" className="grid gap-4 p-5">
          <h2 id="t-leilao" className="text-lg">
            Leilão
          </h2>
          <Formulario acao={leiloarProcesso} botao="Concluir leilão">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid gap-4 min-[700px]:grid-cols-4">
              <Campo rotulo="Edital" name="edital" required maxLength={30} />
              <Campo rotulo="Data do leilão" name="data" type="date" min={p.avaliacao_data!} max={dia} required />
              <Campo rotulo="Arrematante" name="arrematante" required maxLength={80} />
              <Campo rotulo="Valor arrematado (R$)" name="valor" inputMode="decimal" required />
            </div>
          </Formulario>
        </Painel>
      )}
      {p.leilao_data && (
        <p>
          Falta a baixa para o SIM (993, motivo alienação).{" "}
          <Link href={`/veiculos/${p.veiculo_id}/baixa`} className="text-accent-text underline">
            Dar baixa no veículo
          </Link>
        </p>
      )}
      <Anexos dono="processo_baixa" donoId={p.id} podeEnviar={gestor} />
      {gestor && !p.leilao_data && (
        <>
          <details>
            <summary className="cursor-pointer text-[13px] underline">Alterar o laudo</summary>
            <Painel aria-label="Alterar o laudo" className="mt-3 p-5">
              <Formulario acao={editarProcesso} botao="Salvar alteração">
                <input type="hidden" name="id" value={p.id} />
                <div className="grid gap-4 min-[700px]:grid-cols-3">
                  <Escolha rotulo="Motivo" name="motivo" required defaultValue={p.motivo}>
                    {Object.entries(MOTIVOS_LEILAO).map(([k, r]) => (
                      <option key={k} value={k}>
                        {r}
                      </option>
                    ))}
                  </Escolha>
                  <Campo rotulo="Número do laudo" name="laudo" required maxLength={30} defaultValue={p.laudo_numero} />
                  <Campo rotulo="Data do laudo" name="data" type="date" max={p.avaliacao_data ?? dia} required defaultValue={p.laudo_data} />
                </div>
              </Formulario>
            </Painel>
          </details>
          <details>
            <summary className="cursor-pointer text-[13px] underline">Excluir processo</summary>
            <Painel aria-label="Excluir processo" className="mt-3 p-5">
              <Formulario acao={excluirProcesso} botao="Excluir" variante="normal" linha>
                <input type="hidden" name="id" value={p.id} />
                <CampoSenha rotulo="Sua senha" name="senha" autoComplete="current-password" required />
              </Formulario>
            </Painel>
          </details>
        </>
      )}
    </>
  );
}
