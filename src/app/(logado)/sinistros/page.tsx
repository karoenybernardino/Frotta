import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { registrarSinistro } from "@/lib/ocorrencias/acoes";
import { codigoSinistro, TIPOS_SINISTRO } from "@/lib/ocorrencias/ocorrencias";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { EscolhaVeiculo, type VeiculoDaLista } from "@/ui/EscolhaVeiculo";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Sinistros · FROTTA" };

export default async function Sinistros() {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte", "administrador");
  const supabase = (await clienteSessao())!;
  const [sinistros, veiculos, condutores] = await Promise.all([
    supabase.from("sinistros").select("id, ano, numero, veiculo_id, data, boletim, seguro_acionado, encerrado_em, sinistro_orcamentos(id)").order("data", { ascending: false }).limit(200),
    supabase.from("veiculos_situacao").select("id, placa, modelo").order("placa").limit(1000),
    supabase.from("condutores").select("id, nome").eq("ativo", true).order("nome").limit(500),
  ]);
  if (sinistros.error || veiculos.error || condutores.error) throw new Error("Não foi possível carregar os sinistros.");
  const placa = new Map((veiculos.data as VeiculoDaLista[]).map((v) => [v.id, v.placa ?? v.modelo]));
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Sinistros" texto="Boletim de ocorrência, fotos, três orçamentos e seguro. O reparo só começa com os três orçamentos.">
        <Exportar consulta="rel=sinistros" />
      </Cabecalho>

      {pessoa.papeis.includes("gestor_geral") && (
        <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
          <h2 id="t-novo" className="text-lg">
            Registrar sinistro
          </h2>
          <Formulario acao={registrarSinistro} botao="Registrar sinistro" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <EscolhaVeiculo veiculos={veiculos.data as VeiculoDaLista[]} />
              <Escolha rotulo="O que foi" name="tipo" required>
                <option value="">Escolha</option>
                {Object.entries(TIPOS_SINISTRO).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Data" name="data" type="date" max={dia} required />
              <Campo rotulo="Local" name="local" required maxLength={120} />
              <Escolha rotulo="Condutor (se havia)" name="condutor">
                <option value="">Sem condutor</option>
                {condutores.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Testemunhas (opcional)" name="testemunhas" maxLength={300} />
              <Campo rotulo="Boletim de ocorrência" name="boletim" required maxLength={40} />
              <Escolha rotulo="Seguradora acionada" name="seguro" required>
                <option value="">Escolha</option>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </Escolha>
              <Campo rotulo="O que aconteceu" name="descricao" required minLength={20} maxLength={1000} />
            </div>
          </Formulario>
        </Painel>
      )}

      <Tabela
        titulo="Sinistros registrados"
        colunas={["Código", "Veículo", "Data", "BO", "Orçamentos", "Seguro", "Situação"]}
        vazio="Nenhum sinistro registrado."
        linhas={sinistros.data.map((s) => {
          const orcamentos = (s.sinistro_orcamentos as unknown[]).length;
          return {
            id: s.id,
            celulas: [
              <Link key="c" href={`/sinistros/${s.id}`} className="text-accent-text underline">
                {codigoSinistro(s)}
              </Link>,
              placa.get(s.veiculo_id) ?? "",
              br(s.data),
              s.boletim,
              `${orcamentos} de 3`,
              s.seguro_acionado ? "Sim" : "Não",
              s.encerrado_em ? "Reparo liberado" : orcamentos < 3 ? "Aguardando orçamentos" : "Pronto para reparo",
            ],
          };
        })}
      />
    </>
  );
}
