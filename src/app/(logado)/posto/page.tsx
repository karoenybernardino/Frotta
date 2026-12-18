import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { confirmarRequisicao, consultarRequisicao } from "@/lib/requisicoes/acoes";
import { COMBUSTIVEIS, esquemaCodigo } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { LeitorQr } from "./LeitorQr";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Posto · FROTTA" };

type Requisicao = { codigo: string; veiculo_resumo: string; combustivel: string; litros_max: number; valida_ate: string };

export default async function Posto({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  await exigirPapel("posto");
  const { codigo } = await searchParams;
  const valido = esquemaCodigo.safeParse({ codigo: codigo ?? "" });
  let achada: Requisicao | null = null;
  let aviso = "";
  if (valido.success) {
    const { data, error } = await (await clienteSessao())!.rpc("consultar_requisicao", { p_codigo: valido.data.codigo });
    // P0001 traz a frase pronta para a tela: código não achado, já usado, cancelado ou vencido.
    if (error) aviso = error.code === "P0001" ? error.message : "Não foi possível conferir o código. Tente de novo.";
    else achada = (data as Requisicao[])[0] ?? null;
  }

  return (
    <>
      <Cabecalho titulo="Abastecimento por requisição" texto="Digite o código que o motorista trouxe. Confira o veículo e o limite e registre o que abasteceu.">
        <Link href="/posto/historico" className={LINK_NORMAL}>
          Histórico do posto
        </Link>
      </Cabecalho>

      {!achada && (
        <Painel aria-labelledby="t-codigo" className="grid gap-4 p-5">
          <h2 id="t-codigo" className="text-lg">
            Código da requisição
          </h2>
          {aviso && (
            <p role="alert" className="text-erro">
              {aviso}
            </p>
          )}
          <LeitorQr />
          <Formulario acao={consultarRequisicao} botao="Conferir código" variante="destaque">
            <Campo rotulo="Código" name="codigo" required placeholder="REQ-2026-0001" autoComplete="off" />
          </Formulario>
        </Painel>
      )}

      {achada && (
        <>
          <Painel aria-labelledby="t-req" className="grid gap-2 p-5">
            <h2 id="t-req" className="text-lg">
              {achada.codigo}
            </h2>
            <ul className="grid gap-1 text-[14px]">
              <li>Veículo: {achada.veiculo_resumo}</li>
              <li>Combustível: {COMBUSTIVEIS[achada.combustivel as keyof typeof COMBUSTIVEIS]}</li>
              <li>Limite: {achada.litros_max} L</li>
              <li>Vale até {dataHora(achada.valida_ate)}</li>
            </ul>
          </Painel>
          <Painel aria-labelledby="t-conf" className="grid gap-4 p-5">
            <h2 id="t-conf" className="text-lg">
              O que foi abastecido
            </h2>
            <Formulario acao={confirmarRequisicao} botao="Confirmar abastecimento" variante="destaque">
              <input type="hidden" name="codigo" value={achada.codigo} />
              <div className="grid gap-4 min-[700px]:grid-cols-3">
                <Campo rotulo="Hodômetro (km)" name="odometro" inputMode="numeric" required />
                <Campo rotulo="Litros" name="litros" inputMode="decimal" required />
                <Campo rotulo="Preço por litro (R$)" name="preco" inputMode="decimal" required dica="O total é calculado: litros × preço." />
                <Campo rotulo="CPF de quem recebeu" name="cpf" inputMode="numeric" required autoComplete="off" />
                <Campo rotulo="Nome de quem recebeu" name="nome" required maxLength={60} autoComplete="off" />
              </div>
            </Formulario>
            <Link href="/posto" className={LINK_NORMAL}>
              Outro código
            </Link>
          </Painel>
        </>
      )}
    </>
  );
}
