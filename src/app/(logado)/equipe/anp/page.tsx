import type { Metadata } from "next";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { carregarAnp } from "@/lib/anp/acoes";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Preços da ANP · FROTTA" };

export default async function Anp() {
  await exigirEquipe();
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase.from("precos_anp").select("data_inicial, data_final").eq("nivel", "estado").order("data_inicial", { ascending: false }).limit(100);
  if (error) throw new Error("Não foi possível carregar os preços.");
  const semanas = [...new Map(data.map((s) => [s.data_inicial, s.data_final])).entries()];

  return (
    <>
      <Cabecalho titulo="Preços da ANP" texto="Levantamento semanal usado na comparação de preço de todos os clientes." />
      <Painel aria-labelledby="t-carga" className="grid gap-4 p-5">
        <h2 id="t-carga" className="text-lg">
          Carregar a semana
        </h2>
        <Formulario acao={carregarAnp} botao="Carregar">
          <Campo rotulo="Arquivo CSV" name="arquivo" type="file" accept=".csv,text/csv" required dica="Mesmas colunas do extrato em docs/dados." />
        </Formulario>
      </Painel>
      <Tabela titulo="Semanas carregadas" colunas={["De", "Até"]} vazio="Nenhuma semana." linhas={semanas.map(([de, ate]) => ({ id: de, celulas: [br(de), br(ate)] }))} />
    </>
  );
}
