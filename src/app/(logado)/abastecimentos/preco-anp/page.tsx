import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { somarDias } from "@/lib/alertas/alertas";
import { comparar, porcento, type LinhaPreco } from "@/lib/anp/anp";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { decimal2 } from "@/lib/painel/painel";
import { COMBUSTIVEIS } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Exportar } from "@/ui/Exportar";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Preço pago × ANP · FROTTA" };

export default async function PrecoAnp() {
  await exigirPapel("gestor_geral", "controle_interno", "fiscal_contrato");
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const { data, error } = await supabase.rpc("preco_anp", { p_de: somarDias(dia, -90), p_ate: dia });
  if (error) throw new Error("Não foi possível carregar os preços.");

  return (
    <>
      <Cabecalho titulo="Preço pago × ANP" texto="Preço médio por litro em cada posto, semana a semana, ao lado da ANP do município ou, sem ela, do estado. Margem: 10% no município e 15% no estado.">
        <Exportar consulta="rel=precos" />
      </Cabecalho>
      <Tabela
        titulo="Últimos 90 dias"
        colunas={["Semana de", "Posto", "Combustível", "Preço pago", "ANP", "Diferença", "Situação"]}
        vazio="Nenhum abastecimento nos últimos 90 dias."
        linhas={(data as LinhaPreco[]).map((l) => {
          const c = comparar(l);
          return {
            id: `${l.semana}:${l.fornecedor_id}:${l.combustivel}`,
            celulas: [
              br(l.semana),
              l.posto,
              COMBUSTIVEIS[l.combustivel as keyof typeof COMBUSTIVEIS] ?? l.combustivel,
              `R$ ${decimal2(l.preco)}`,
              l.anp === null ? "—" : `R$ ${decimal2(l.anp)} (${l.nivel === "municipio" ? "município" : "estado"})`,
              c.diferenca === null ? "—" : porcento(c.diferenca),
              <Situacao key="s" nivel={c.nivel} texto={c.texto} />,
            ],
          };
        })}
      />
    </>
  );
}
