import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { importarPlanilha } from "@/lib/frota/acoes-planilha";
import { COMBUSTIVEIS, FINALIDADES, FORMAS_COBRANCA, TIPOS_VEICULO, VINCULACOES } from "@/lib/sim/dominios";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Importar planilha · FROTTA" };

const CODIGOS = {
  combustivel: COMBUSTIVEIS,
  tipo_veiculo: TIPOS_VEICULO,
  vinculacao: VINCULACOES,
  finalidade: FINALIDADES,
  forma_cobranca: FORMAS_COBRANCA,
};

export default async function Importar() {
  await exigirPapel("gestor_geral");
  return (
    <>
      <Cabecalho titulo="Importar planilha" texto="Para entrar com a frota que o município já tem. Uma linha por veículo.">
        <a href="/veiculos/importar/modelo" download className={LINK_NORMAL}>
          Baixar modelo
        </a>
        <Link href="/veiculos" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>

      <Painel aria-label="Enviar planilha" className="max-w-[640px] p-5">
        <Formulario acao={importarPlanilha} botao="Enviar">
          <Campo rotulo="Planilha (.xlsx ou CSV)" name="arquivo" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required dica="Primeira aba, até 1.000 linhas. Deixe RENAVAM e CPF como texto." />
          <Escolha rotulo="O que fazer" name="modo" defaultValue="conferir">
            <option value="conferir">Só conferir</option>
            <option value="importar">Importar</option>
          </Escolha>
        </Formulario>
      </Painel>

      <Painel aria-labelledby="t-como" className="grid gap-3 p-5 text-[13px]">
        <h2 id="t-como" className="text-lg">Como preencher</h2>
        <ul className="grid gap-1">
          <li>Datas como 05/03/2026. Colunas de sim ou não: S ou N.</li>
          <li>ja_no_sim = S: o veículo já foi enviado ao TCE-CE e não vai de novo.</li>
          <li>orgao, unidade, data_inclusao e finalidade: a destinação atual. Sem exercicio, vale o ano corrente.</li>
          <li>Locado: colunas de contrato. Cedido: colunas de termo.</li>
          <li>Se uma linha tiver erro, nada é gravado.</li>
        </ul>
        {Object.entries(CODIGOS).map(([coluna, lista]) => (
          <p key={coluna}>
            <strong>{coluna}:</strong>{" "}
            {Object.entries(lista)
              .map(([codigo, nome]) => `${codigo} = ${nome}`)
              .join("; ")}
          </p>
        ))}
      </Painel>
    </>
  );
}
