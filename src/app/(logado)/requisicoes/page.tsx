import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { um } from "@/lib/frota/comum";
import { definirRegra } from "@/lib/requisicoes/acoes";
import { COMBUSTIVEIS, SITUACAO_REQUISICAO } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Requisições · FROTTA" };

export default async function Requisicoes() {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "administrador", "fiscal_contrato");
  const supabase = (await clienteSessao())!;
  const [lista, regra] = await Promise.all([
    supabase
      .from("requisicoes")
      .select("id, codigo, veiculo_resumo, combustivel, litros_max, valida_ate, situacao, emitida_em, fornecedores(nome)")
      .order("emitida_em", { ascending: false })
      .limit(200),
    supabase.from("entidade_regras").select("exigir_autorizacao, validade_horas").maybeSingle(),
  ]);
  if (lista.error || regra.error) throw new Error("Não foi possível carregar as requisições.");
  const podeMudar = pessoa.papeis.some((p) => p === "gestor_geral" || p === "administrador");
  const podeEmitir = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");
  const exige = regra.data?.exigir_autorizacao ?? false;

  return (
    <>
      <Cabecalho titulo="Requisições de abastecimento" texto="A requisição autoriza o veículo a abastecer num posto, com limite de litros e prazo. O posto confirma pelo código.">
        {podeEmitir && (
          <Link href="/requisicoes/nova" className={LINK_PRINCIPAL}>
            Nova requisição
          </Link>
        )}
      </Cabecalho>

      <Painel aria-labelledby="t-regra" className="grid gap-4 p-5">
        <h2 id="t-regra" className="text-lg">
          Regra da entidade
        </h2>
        <p className="text-[13px] text-muted">
          {exige
            ? `Ligada: o gestor só lança abastecimento com requisição válida (${regra.data?.validade_horas} horas). Importação do cartão não é barrada.`
            : "Desligada: o gestor ainda lança sem requisição. O sistema só registra quem autorizou."}
        </p>
        {podeMudar && (
          <Formulario acao={definirRegra} botao="Salvar regra" variante="normal">
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Escolha rotulo="Exigir requisição antes de abastecer" name="exigir" defaultValue={exige ? "sim" : "nao"}>
                <option value="nao">Não exigir</option>
                <option value="sim">Exigir</option>
              </Escolha>
              <Campo rotulo="Validade (horas)" name="horas" inputMode="numeric" defaultValue={regra.data?.validade_horas ?? 24} required />
            </div>
          </Formulario>
        )}
      </Painel>

      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Requisições
        </h2>
        {lista.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma requisição ainda.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de requisições">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Posto</th>
                  <th scope="col">Combustível</th>
                  <th scope="col">Litros</th>
                  <th scope="col">Vale até</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {lista.data.map((r) => {
                  const vencida = r.situacao === "emitida" && new Date(r.valida_ate) <= new Date();
                  const [nivel, rotulo] = vencida ? (["erro", "Vencida"] as const) : SITUACAO_REQUISICAO[r.situacao as keyof typeof SITUACAO_REQUISICAO];
                  return (
                    <tr key={r.id}>
                      <td className="tabular-nums">
                        <Link href={`/requisicoes/${r.id}`} className="underline">
                          {r.codigo}
                        </Link>
                      </td>
                      <td>{r.veiculo_resumo}</td>
                      <td>{um(r.fornecedores as { nome: string } | { nome: string }[] | null)?.nome}</td>
                      <td>{COMBUSTIVEIS[r.combustivel as keyof typeof COMBUSTIVEIS]}</td>
                      <td className="tabular-nums">{r.litros_max}</td>
                      <td className="tabular-nums">{dataHora(r.valida_ate)}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
      <p className="text-xs text-muted">O motorista vê o QR na tela Hoje quando o veículo está com ele. O posto lê o QR com a câmera ou digita o código.</p>
    </>
  );
}
