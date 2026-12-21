import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { registrarMulta } from "@/lib/ocorrencias/acoes";
import { GRAVIDADES, SITUACOES_MULTA } from "@/lib/ocorrencias/ocorrencias";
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

export const metadata: Metadata = { title: "Multas · FROTTA" };

export default async function Multas() {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte", "administrador");
  const supabase = (await clienteSessao())!;
  const [multas, veiculos] = await Promise.all([
    supabase.from("multas").select("id, veiculo_id, auto, data, descricao, pontos, valor, situacao, indicar_ate, condutor_por, condutores(nome)").order("data", { ascending: false }).limit(200),
    supabase.from("veiculos_situacao").select("id, placa, modelo").order("placa").limit(1000),
  ]);
  if (multas.error || veiculos.error) throw new Error("Não foi possível carregar as multas.");
  const placa = new Map((veiculos.data as VeiculoDaLista[]).map((v) => [v.id, v.placa ?? v.modelo]));
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Multas" texto="O sistema aponta o condutor pelo registro de uso do veículo no dia e na hora da infração.">
        <Exportar consulta="rel=multas" />
      </Cabecalho>

      {pessoa.papeis.includes("gestor_geral") && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">
            Registrar multa
          </h2>
          <Formulario acao={registrarMulta} botao="Registrar multa" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Campo rotulo="Número do auto (AIT)" name="auto" required maxLength={20} />
              <EscolhaVeiculo veiculos={veiculos.data as VeiculoDaLista[]} />
              <Campo rotulo="Data da infração" name="data" type="date" max={dia} required />
              <Campo rotulo="Hora" name="hora" type="time" required />
              <Campo rotulo="Local" name="local" required maxLength={120} />
              <Campo rotulo="Código da infração" name="codigo" required maxLength={10} />
              <Campo rotulo="Descrição da infração" name="descricao" required maxLength={120} />
              <Escolha rotulo="Gravidade" name="gravidade" required>
                <option value="">Escolha</option>
                {Object.entries(GRAVIDADES).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Valor (R$)" name="valor" inputMode="decimal" required />
              <Campo rotulo="Órgão autuador" name="orgao" required maxLength={60} />
              <Campo rotulo="Notificação recebida em" name="recebida" type="date" max={dia} required dica="O prazo de 30 dias para indicar o condutor conta daqui." />
            </div>
          </Formulario>
        </Painel>
      )}

      <Tabela
        titulo="Multas registradas"
        colunas={["Auto", "Veículo e data", "Infração", "Valor", "Condutor", "Situação"]}
        vazio="Nenhuma multa registrada."
        linhas={multas.data.map((m) => ({
          id: m.id,
          celulas: [
            <Link key="a" href={`/multas/${m.id}`} className="text-accent-text underline">
              {m.auto}
            </Link>,
            `${placa.get(m.veiculo_id) ?? ""}, ${br(m.data)}`,
            `${m.descricao}, ${m.pontos} pontos`,
            `R$ ${decimal2(m.valor)}`,
            (m.condutores as unknown as { nome: string } | null)?.nome ?? "Sem registro de uso nesse horário",
            `${SITUACOES_MULTA[m.situacao as keyof typeof SITUACOES_MULTA]}${m.situacao === "indicar" ? ` até ${br(m.indicar_ate)}` : ""}`,
          ],
        }))}
      />
    </>
  );
}
