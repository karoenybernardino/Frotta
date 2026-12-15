import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { desistirCorrecao, protocolarCorrecao, responderCorrecao } from "@/lib/correcao/acoes";
import { CAMPOS, cpfMascarado, SITUACOES_CORRECAO, type Campo as CampoCorrecao, type TabelaCorrigivel } from "@/lib/correcao/correcao";
import { hoje } from "@/lib/entidade/regras";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br, um } from "@/lib/frota/comum";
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

export const metadata: Metadata = { title: "Requerimento de correção · FROTTA" };

const mostra = (c: CampoCorrecao, v: unknown) => {
  const t = String(v ?? "");
  return c.tipo === "cpf" ? cpfMascarado(t) : c.tipo === "data" ? br(t) : t.replace(".", ",");
};

export default async function Requerimento({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: c, error } = await (await clienteSessao())!.from("correcoes_sim").select("*, veiculos(placa, modelo)").eq("id", id).maybeSingle();
  if (error) throw new Error("Não foi possível carregar o requerimento.");
  if (!c) notFound();

  const tabela = c.tabela as TabelaCorrigivel;
  const antes = c.antes as Record<string, unknown>;
  const depois = c.depois as Record<string, unknown>;
  const v = um(c.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[]);
  const [nivel, rotulo] = SITUACOES_CORRECAO[c.situacao as keyof typeof SITUACOES_CORRECAO];
  const aberta = c.situacao === "registrada" || c.situacao === "protocolada";

  return (
    <>
      <Cabecalho titulo={`Correção da tabela ${c.tabela}`} texto={`${v?.placa ?? v?.modelo ?? "Veículo"}, remessa de ${nomeMes(String(c.referencia))}. Registrado em ${dataHora(c.criado_em)}.`}>
        <Link href="/fechamento/correcao" className={LINK_NORMAL}>
          Todos os requerimentos
        </Link>
      </Cabecalho>

      <Painel aria-labelledby="t-quadro" className="grid gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="t-quadro" className="text-lg">
            O que muda
          </h2>
          <Situacao nivel={nivel} texto={rotulo} />
        </div>
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Quadro do antes e do depois">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Campo</th>
                <th scope="col">Original enviado</th>
                <th scope="col">Correto</th>
              </tr>
            </thead>
            <tbody>
              {CAMPOS[tabela].map((k) => {
                const mudou = String(antes[k.nome]) !== String(depois[k.nome]);
                return (
                  <tr key={k.nome}>
                    <td>{k.rotulo}</td>
                    <td className="tabular-nums">{mostra(k, antes[k.nome])}</td>
                    <td className={`tabular-nums ${mudou ? "font-semibold" : "text-muted"}`}>
                      {mostra(k, depois[k.nome])}
                      {mudou && <span className="sr-only"> (mudou)</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[13px]">
          <span className="font-semibold">Motivo:</span> {c.motivo}
        </p>
        {c.protocolo_tce && (
          <p className="text-[13px]">
            <span className="font-semibold">Protocolo no TCE:</span> {c.protocolo_tce}, em {br(c.protocolo_data)}.
          </p>
        )}
        {c.decisao_obs && (
          <p className="text-[13px]">
            <span className="font-semibold">{c.situacao === "retirada" ? "Motivo da retirada:" : "Resposta do TCE:"}</span> {c.decisao_obs}
          </p>
        )}
        <p className="text-xs text-muted">O original continua como foi enviado. Como a correção entra na remessa está em aberto com o TCE.</p>
      </Painel>

      <Documentos dono="correcao" donoId={id} podeGerar={gestor && c.situacao !== "retirada"} titulo="Requerimento em PDF" />

      {gestor && c.situacao === "registrada" && (
        <Painel aria-labelledby="t-protocolo" className="grid gap-3 p-5">
          <h2 id="t-protocolo" className="text-lg">
            Protocolo no TCE
          </h2>
          <p className="text-[13px] text-muted">Depois de assinar e entregar o requerimento ao tribunal, registre o número do protocolo.</p>
          <Formulario acao={protocolarCorrecao} botao="Registrar protocolo" variante="normal">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Campo rotulo="Número do protocolo" name="protocolo" required maxLength={40} />
              <Campo rotulo="Data do protocolo" name="data" type="date" required defaultValue={hoje()} max={hoje()} />
            </div>
          </Formulario>
        </Painel>
      )}

      {gestor && c.situacao === "protocolada" && (
        <Painel aria-labelledby="t-resposta" className="grid gap-3 p-5">
          <h2 id="t-resposta" className="text-lg">
            Resposta do TCE
          </h2>
          <Formulario acao={responderCorrecao} botao="Registrar resposta" variante="normal">
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Escolha rotulo="O TCE aceitou?" name="aceita" required>
                <option value="">Escolha</option>
                <option value="sim">Sim, aceitou</option>
                <option value="nao">Não, recusou</option>
              </Escolha>
              <Campo rotulo="Resumo da resposta" name="obs" required minLength={10} maxLength={500} />
            </div>
          </Formulario>
        </Painel>
      )}

      {gestor && aberta && (
        <Painel aria-labelledby="t-retirar" className="grid gap-3 p-5">
          <h2 id="t-retirar" className="text-lg">
            Retirar o requerimento
          </h2>
          <p className="text-[13px] text-muted">Feito por engano? Retire e registre outro. O motivo fica na trilha.</p>
          <Formulario acao={desistirCorrecao} botao="Retirar requerimento" variante="normal">
            <input type="hidden" name="id" value={id} />
            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} dica="Mínimo de 10 letras." />
          </Formulario>
        </Painel>
      )}

      <Anexos dono="correcao" donoId={id} podeEnviar={gestor && c.situacao !== "retirada"} />
      <Historico ids={[id]} />
    </>
  );
}
