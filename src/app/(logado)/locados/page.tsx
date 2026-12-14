import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { situacaoVigencia } from "@/lib/frota/apoio";
import { br } from "@/lib/frota/comum";
import { franquia, kmNoMes, type Leitura } from "@/lib/frota/contratos";
import { veiculosDoVinculo } from "@/lib/frota/veiculos-por-vinculo";
import { FORMAS_COBRANCA } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { SemContrato } from "@/ui/SemContrato";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Veículos locados · FROTTA" };

type Linha = {
  id: string;
  veiculo_id: string;
  numero: string;
  nome_locador: string;
  custo_unitario: number;
  forma_cobranca: string;
  franquia_km: number | null;
  fim: string | null;
  inclui_manutencao: boolean;
  inclui_motorista: boolean;
  inclui_combustivel: boolean;
  veiculos: { placa: string | null; odometro: number; leituras: Leitura[] };
};

export default async function Locados() {
  const pessoa = await exigirSessao();
  const supabase = (await clienteSessao())!;
  const [contratos, veiculos] = await Promise.all([
    supabase
      .from("locacoes")
      .select("id, veiculo_id, numero, nome_locador, custo_unitario, forma_cobranca, franquia_km, fim, inclui_manutencao, inclui_motorista, inclui_combustivel, veiculos(placa, odometro, leituras(data, odometro))")
      .order("data_contrato", { ascending: false }),
    veiculosDoVinculo(supabase, "L"),
  ]);
  if (contratos.error) throw new Error("Não foi possível carregar os contratos.");
  const dia = hoje();
  const mes = dia.slice(0, 7).replace("-", "");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const linhas = (contratos.data as unknown as Linha[]).map((c) => ({
    ...c,
    uso: franquia(kmNoMes(c.veiculos.leituras, mes, c.veiculos.odometro), c.franquia_km),
    ativo: !c.fim || c.fim >= dia,
  }));
  const acima = linhas.filter((c) => c.ativo && c.uso.nivel === "erro");

  return (
    <>
      <Cabecalho titulo="Veículos locados" texto="Contratos de locação (SIM 990) e km do mês contra a franquia, para conferir a fatura.">
        {gestor && (
          <Link href="/locados/novo" className={LINK_PRINCIPAL}>
            Novo contrato
          </Link>
        )}
      </Cabecalho>

      {acima.length > 0 && (
        <Painel role="status" className="grid gap-1 p-4 text-[13px]">
          <strong>Franquia estourada neste mês</strong>
          {acima.map((c) => (
            <span key={c.id}>
              {c.veiculos.placa}: {c.uso.texto}. Confira a fatura de {c.nome_locador} antes de pagar.
            </span>
          ))}
        </Painel>
      )}
      <SemContrato titulo="Veículo locado sem contrato" rota="/locados" pode={gestor} veiculos={veiculos.filter((v) => v.semContrato)} />

      <Painel aria-label="Contratos">
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nenhum contrato de locação.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de contratos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Placa</th>
                  <th scope="col">Contrato</th>
                  <th scope="col">Locador</th>
                  <th scope="col">Custo</th>
                  <th scope="col">Inclui</th>
                  <th scope="col">Km no mês</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((c) => (
                  <tr key={c.id}>
                    <td>{c.veiculos.placa ?? "Sem placa"}</td>
                    <td>
                      <Link href={`/locados/${c.id}`} className="font-medium underline underline-offset-4">
                        {c.numero}
                      </Link>
                      {c.fim && (
                        <>
                          <br />
                          <span className="text-xs text-muted">até {br(c.fim)} </span>
                          <Situacao {...situacaoVigencia(c.fim, dia)} />
                        </>
                      )}
                    </td>
                    <td>{c.nome_locador}</td>
                    <td>
                      {Number(c.custo_unitario).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}{" "}
                      {FORMAS_COBRANCA[c.forma_cobranca as keyof typeof FORMAS_COBRANCA]}
                    </td>
                    <td>
                      {[c.inclui_manutencao && "manutenção", c.inclui_motorista && "motorista", c.inclui_combustivel && "combustível"].filter(Boolean).join(", ") || "Só o veículo"}
                    </td>
                    <td>
                      <Situacao {...c.uso} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}
