import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { diasEntre } from "@/lib/alertas/alertas";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { registrarVencimento } from "@/lib/ocorrencias/acoes";
import { situacaoPrazo, TIPOS_VENCIMENTO } from "@/lib/ocorrencias/ocorrencias";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { EscolhaVeiculo, type VeiculoDaLista } from "@/ui/EscolhaVeiculo";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Licenciamento e seguro · FROTTA" };

export default async function Licenciamento({ searchParams }: { searchParams: Promise<{ anexos?: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte", "administrador");
  const supabase = (await clienteSessao())!;
  const [vencimentos, veiculos] = await Promise.all([
    supabase.from("vencimentos").select("id, veiculo_id, tipo, vence_em, comprovante").eq("ativo", true).order("vence_em").limit(1000),
    supabase.from("veiculos_situacao").select("id, placa, modelo").order("placa").limit(1000),
  ]);
  if (vencimentos.error || veiculos.error) throw new Error("Não foi possível carregar os vencimentos.");
  const placa = new Map((veiculos.data as VeiculoDaLista[]).map((v) => [v.id, v.placa ?? v.modelo]));
  const dia = hoje();
  const { anexos } = await searchParams;
  const escolhido = vencimentos.data.find((v) => v.id === anexos);

  return (
    <>
      <Cabecalho titulo="Licenciamento e seguro" texto="Vencimentos de cada veículo. O alerta aparece 30 dias antes e fica grave na última semana.">
        <Exportar consulta="rel=vencimentos" />
      </Cabecalho>

      {pessoa.papeis.includes("gestor_geral") && (
        <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
          <h2 id="t-novo" className="text-lg">
            Registrar ou renovar
          </h2>
          <Formulario acao={registrarVencimento} botao="Registrar vencimento" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <EscolhaVeiculo veiculos={veiculos.data as VeiculoDaLista[]} />
              <Escolha rotulo="Documento" name="tipo" required>
                <option value="">Escolha</option>
                {Object.entries(TIPOS_VENCIMENTO).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Vence em" name="vence" type="date" required />
              <Campo rotulo="Comprovante" name="comprovante" required maxLength={60} />
            </div>
          </Formulario>
        </Painel>
      )}

      <Tabela
        titulo="Vencimentos"
        colunas={["Veículo", "Documento", "Vence em", "Situação", "Comprovante", "Anexos"]}
        vazio="Nenhum vencimento registrado."
        linhas={vencimentos.data.map((v) => {
          const s = situacaoPrazo(diasEntre(dia, v.vence_em));
          return {
            id: v.id,
            celulas: [placa.get(v.veiculo_id) ?? "", TIPOS_VENCIMENTO[v.tipo as keyof typeof TIPOS_VENCIMENTO], br(v.vence_em), <Situacao key="s" nivel={s.nivel} texto={s.rotulo} />, v.comprovante, <Link key="a" href={`/licenciamento?anexos=${v.id}`} className="underline">Anexar ou ver<span className="sr-only">: {placa.get(v.veiculo_id)}, {TIPOS_VENCIMENTO[v.tipo as keyof typeof TIPOS_VENCIMENTO]}</span></Link>],
          };
        })}
      />
      {escolhido && (
        <>
          <p className="font-semibold">
            {placa.get(escolhido.veiculo_id)}, {TIPOS_VENCIMENTO[escolhido.tipo as keyof typeof TIPOS_VENCIMENTO]}
          </p>
          <Anexos dono="vencimento" donoId={escolhido.id} podeEnviar={pessoa.papeis.includes("gestor_geral")} />
        </>
      )}
    </>
  );
}
