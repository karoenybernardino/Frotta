import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { lancarEstrada, recusarEstrada } from "@/lib/estrada/acoes";
import { FORMAS_ESTRADA } from "@/lib/estrada/estrada";
import { br, um } from "@/lib/frota/comum";
import { COMBUSTIVEIS_994 } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Abastecimentos na estrada · FROTTA" };

export default async function Estrada() {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const supabase = (await clienteSessao())!;
  const [pendentes, fornecedores] = await Promise.all([
    supabase
      .from("abastecimentos_estrada")
      .select("id, data, hora, odometro, combustivel, quantidade, preco_unitario, valor_total, tipo_pagamento, posto_nome, veiculos(placa, modelo), condutores(nome)")
      .eq("situacao", "pendente")
      .order("criado_em")
      .limit(100),
    supabase.from("fornecedores").select("id, nome, tipo").in("tipo", ["posto", "administradora"]).eq("ativo", true).order("nome"),
  ]);
  if (pendentes.error || fornecedores.error) throw new Error("Não foi possível carregar os registros.");
  const anexos = await supabase
    .from("anexos")
    .select("id, dono_id, nome_arquivo")
    .eq("dono_tipo", "abastecimento_estrada")
    .in("dono_id", pendentes.data.map((e) => e.id))
    .is("removido_em", null);
  if (anexos.error) throw new Error("Não foi possível carregar os comprovantes.");

  return (
    <>
      <Cabecalho titulo="Abastecimentos na estrada" texto="Registros dos motoristas. Confira o comprovante e lance, ou recuse com o motivo.">
        <Link href="/abastecimentos" className={LINK_NORMAL}>
          Ver lançamentos
        </Link>
      </Cabecalho>
      {pendentes.data.length === 0 && <p className="text-muted">Nada esperando conferência.</p>}
      {pendentes.data.map((e) => {
        const v = um(e.veiculos as unknown as { placa: string | null; modelo: string } | null);
        const motorista = um(e.condutores as unknown as { nome: string } | null);
        const provas = anexos.data.filter((a) => a.dono_id === e.id);
        // No cartão combustível o fornecedor é a administradora do cartão.
        const tipo = e.tipo_pagamento === "2" ? "administradora" : "posto";
        return (
          <Painel key={e.id} aria-label={`${v?.placa ?? v?.modelo}, ${br(e.data)}`} className="grid gap-3 p-5">
            <h2 className="text-lg">
              {v?.placa ?? v?.modelo} · {br(e.data)} às {e.hora.slice(0, 5)}
            </h2>
            <p className="text-[13px]">
              {motorista?.nome}. {e.posto_nome}. {Number(e.quantidade).toLocaleString("pt-BR")} L de {COMBUSTIVEIS_994[e.combustivel as keyof typeof COMBUSTIVEIS_994]} a{" "}
              {Number(e.preco_unitario).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}, total{" "}
              {Number(e.valor_total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}. Hodômetro {e.odometro.toLocaleString("pt-BR")} km.{" "}
              {FORMAS_ESTRADA[e.tipo_pagamento as keyof typeof FORMAS_ESTRADA]}.
            </p>
            <p className="flex flex-wrap gap-3 text-[13px]">
              {provas.length === 0 ? (
                <span className="font-semibold text-erro">Sem comprovante ainda.</span>
              ) : (
                provas.map((a) => (
                  <a key={a.id} href={`/anexos/${a.id}`} target="_blank" className="break-all underline">
                    {a.nome_arquivo}
                  </a>
                ))
              )}
            </p>
            {gestor && (
              <>
                <Formulario acao={lancarEstrada} botao="Conferido, lançar" linha>
                  <input type="hidden" name="id" value={e.id} />
                  <Escolha rotulo={tipo === "administradora" ? "Administradora do cartão" : "Posto cadastrado"} name="fornecedor" required>
                    <option value="">Escolha</option>
                    {fornecedores.data
                      .filter((f) => f.tipo === tipo)
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nome}
                        </option>
                      ))}
                  </Escolha>
                  <Campo rotulo="Empenho (opcional)" name="empenho" maxLength={20} />
                </Formulario>
                <details>
                  <summary className="cursor-pointer text-[13px] underline">Recusar</summary>
                  <Formulario acao={recusarEstrada} botao="Recusar" variante="normal" linha>
                    <input type="hidden" name="id" value={e.id} />
                    <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} />
                  </Formulario>
                </details>
              </>
            )}
          </Painel>
        );
      })}
    </>
  );
}
