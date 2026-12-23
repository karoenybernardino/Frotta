import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { cancelarDespesa, lancarDespesa } from "@/lib/ocorrencias/acoes";
import { TIPOS_DESPESA } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { EscolhaVeiculo, type VeiculoDaLista } from "@/ui/EscolhaVeiculo";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Outras despesas · FROTTA" };

export default async function Despesas() {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte", "administrador");
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const [despesas, veiculos] = await Promise.all([
    supabase.from("despesas").select("id, veiculo_id, tipo, data, valor, comprovante").is("cancelado_em", null).gte("data", `${dia.slice(0, 7)}-01`).order("data", { ascending: false }).limit(500),
    supabase.from("veiculos_situacao").select("id, placa, modelo").order("placa").limit(1000),
  ]);
  if (despesas.error || veiculos.error) throw new Error("Não foi possível carregar as despesas.");
  const placa = new Map((veiculos.data as VeiculoDaLista[]).map((v) => [v.id, v.placa ?? v.modelo]));
  const gestor = pessoa.papeis.includes("gestor_geral");
  const total = despesas.data.reduce((s, d) => s + Math.round(Number(d.valor) * 100), 0) / 100;

  return (
    <>
      <Cabecalho titulo="Outras despesas" texto="Pedágio, estacionamento, lavagem e outras despesas que não são combustível nem manutenção.">
        <Exportar consulta="rel=despesas" />
      </Cabecalho>

      {gestor && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">
            Nova despesa
          </h2>
          <Formulario acao={lancarDespesa} botao="Lançar" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <EscolhaVeiculo veiculos={veiculos.data as VeiculoDaLista[]} />
              <Escolha rotulo="Tipo" name="tipo" required>
                <option value="">Escolha</option>
                {Object.entries(TIPOS_DESPESA).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Data" name="data" type="date" max={dia} defaultValue={dia} required />
              <Campo rotulo="Valor (R$)" name="valor" inputMode="decimal" required />
              <Campo rotulo="Fornecedor (opcional)" name="fornecedor" maxLength={60} />
              <Campo rotulo="Comprovante" name="comprovante" required maxLength={60} />
            </div>
          </Formulario>
        </Painel>
      )}

      <p>
        No mês: <strong className="tabular-nums">R$ {decimal2(total)}</strong> em {despesas.data.length} {despesas.data.length === 1 ? "lançamento" : "lançamentos"}.
      </p>
      <Tabela
        titulo="Despesas do mês"
        colunas={gestor ? ["Dia", "Veículo", "Tipo", "Valor", "Comprovante", "Ação"] : ["Dia", "Veículo", "Tipo", "Valor", "Comprovante"]}
        vazio="Nenhuma despesa neste mês."
        linhas={despesas.data.map((d) => ({
          id: d.id,
          celulas: [
            br(d.data),
            placa.get(d.veiculo_id) ?? "",
            TIPOS_DESPESA[d.tipo as keyof typeof TIPOS_DESPESA],
            `R$ ${decimal2(d.valor)}`,
            d.comprovante,
            ...(gestor
              ? [
                  <details key="x">
                    <summary className="cursor-pointer" aria-label={`Cancelar ${d.comprovante}`}>
                      Cancelar
                    </summary>
                    <Formulario acao={cancelarDespesa} botao="Confirmar cancelamento" variante="normal">
                      <input type="hidden" name="id" value={d.id} />
                      <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} />
                    </Formulario>
                  </details>,
                ]
              : []),
          ],
        }))}
      />
    </>
  );
}
