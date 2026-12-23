import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { abrirProcesso } from "@/lib/ocorrencias/acoes";
import { MOTIVOS_LEILAO } from "@/lib/ocorrencias/ocorrencias";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { EscolhaVeiculo, type VeiculoDaLista } from "@/ui/EscolhaVeiculo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Baixa do patrimônio e leilão · FROTTA" };

export default async function Leilao() {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [processos, veiculos] = await Promise.all([
    supabase.from("processos_baixa").select("id, veiculo_id, motivo, avaliacao_valor, leilao_data").order("criado_em", { ascending: false }).limit(200),
    supabase.from("veiculos_situacao").select("id, placa, modelo, vinculacao").order("placa").limit(1000),
  ]);
  if (processos.error || veiculos.error) throw new Error("Não foi possível carregar os processos.");
  const lista = veiculos.data as (VeiculoDaLista & { vinculacao: string })[];
  const nome = new Map(lista.map((v) => [v.id, v.placa ?? v.modelo]));
  const comProcesso = new Set(processos.data.map((p) => p.veiculo_id));
  const feito = (ok: boolean, anterior: boolean) =>
    ok ? <Situacao nivel="ok" texto="Feito" /> : anterior ? <Situacao nivel="aviso" texto="A fazer" /> : <Situacao nivel="neutro" texto="Aguarda" />;

  return (
    <>
      <Cabecalho titulo="Baixa do patrimônio e leilão" texto="Do laudo ao leilão, com os anexos de cada etapa. Cada etapa só abre depois da anterior." />

      {pessoa.papeis.includes("gestor_geral") && (
        <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
          <h2 id="t-novo" className="text-lg">
            Abrir processo pelo laudo
          </h2>
          <Formulario acao={abrirProcesso} botao="Abrir processo" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-4">
              <EscolhaVeiculo veiculos={lista.filter((v) => v.vinculacao === "P" && !comProcesso.has(v.id))} />
              <Escolha rotulo="Motivo" name="motivo" required>
                <option value="">Escolha</option>
                {Object.entries(MOTIVOS_LEILAO).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Número do laudo" name="laudo" required maxLength={30} />
              <Campo rotulo="Data do laudo" name="data" type="date" max={hoje()} required />
            </div>
          </Formulario>
        </Painel>
      )}

      <Tabela
        titulo="Processos"
        colunas={["Veículo", "Motivo", "Laudo", "Avaliação", "Leilão"]}
        vazio="Nenhum processo aberto."
        linhas={processos.data.map((p) => ({
          id: p.id,
          celulas: [
            <Link key="v" href={`/leilao/${p.id}`} className="text-accent-text underline">
              {nome.get(p.veiculo_id) ?? "Veículo"}
            </Link>,
            MOTIVOS_LEILAO[p.motivo as keyof typeof MOTIVOS_LEILAO],
            feito(true, true),
            feito(!!p.avaliacao_valor, true),
            feito(!!p.leilao_data, !!p.avaliacao_valor),
          ],
        }))}
      />
    </>
  );
}
