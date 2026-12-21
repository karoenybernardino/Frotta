import { hoje } from "@/lib/entidade/regras";
import { MEDIDORES } from "@/lib/frota/veiculo";
import { COMBUSTIVEIS, TIPOS_DOC, TIPOS_VEICULO, VINCULACOES } from "@/lib/sim/dominios";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";

type Valores = Record<string, string | number | boolean | null>;

const opcoes = (lista: Record<string, string>) =>
  Object.entries(lista).map(([v, nome]) => (
    <option key={v} value={v}>
      {nome}
    </option>
  ));

// Passos do quadro T12: CRLV, proprietário, vínculo, patrimônio e medidor.
export function CamposVeiculo({ v = {} }: { v?: Valores }) {
  const t = (campo: string) => ({ name: campo, defaultValue: v[campo] == null ? "" : String(v[campo]) });
  const lista = (campo: string, padrao: string) => ({ name: campo, defaultValue: String(v[campo] ?? padrao) });
  // Depois de enviado, mudar estes campos exige requerimento ao TCE-CE.
  const cadeado = v.ja_no_sim ? "Já enviado ao TCE-CE: mudar exige requerimento." : undefined;
  const passo = (n: number, titulo: string, campos: React.ReactNode) => (
    <Painel aria-labelledby={`passo-${n}`} className="grid gap-4 p-5">
      <h2 id={`passo-${n}`} className="text-lg">
        {n}. {titulo}
      </h2>
      <div className="grid gap-4 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">{campos}</div>
    </Painel>
  );

  return (
    <>
      {passo(
        1,
        "Dados do CRLV",
        <>
          <Campo rotulo="RENAVAM" inputMode="numeric" maxLength={11} dica="11 números. Máquina sem RENAVAM: deixe em branco." {...t("renavam")} />
          <Campo rotulo="Placa" maxLength={8} dica={cadeado} {...t("placa")} />
          <Campo rotulo="Chassi" maxLength={17} {...t("chassi")} />
          <Campo rotulo="Marca" required maxLength={20} {...t("marca")} />
          <Campo rotulo="Modelo e versão" required maxLength={30} {...t("modelo")} />
          <Campo rotulo="Cor" maxLength={15} dica={cadeado} {...t("cor")} />
          <Campo rotulo="Ano de fabricação" required inputMode="numeric" maxLength={4} {...t("ano_fabricacao")} />
          <Campo rotulo="Ano do modelo" required inputMode="numeric" maxLength={4} {...t("ano_modelo")} />
          <Escolha rotulo="Combustível" {...lista("combustivel", "F")}>
            {opcoes(COMBUSTIVEIS)}
          </Escolha>
          <Escolha rotulo="Tipo de veículo" {...lista("tipo_veiculo", "A")}>
            {opcoes(TIPOS_VEICULO)}
          </Escolha>
        </>,
      )}
      {passo(
        2,
        "Proprietário e emplacamento",
        <>
          <Escolha rotulo="Documento do proprietário" {...lista("tipo_doc_proprietario", "1")}>
            {opcoes(TIPOS_DOC)}
          </Escolha>
          <Campo rotulo="Número do documento" inputMode="numeric" maxLength={18} dica={cadeado} {...t("doc_proprietario")} />
          <Campo rotulo="Nome do proprietário" maxLength={60} dica={cadeado} {...t("nome_proprietario")} />
          <Campo rotulo="Cidade de emplacamento" maxLength={20} dica={cadeado} {...t("cidade_emplacamento")} />
          <Campo rotulo="UF" maxLength={2} dica={cadeado} {...t("uf_emplacamento")} />
        </>,
      )}
      {passo(
        3,
        "Vínculo",
        <>
          <Escolha rotulo="Vínculo com a entidade" {...lista("vinculacao", "P")}>
            {opcoes(VINCULACOES)}
          </Escolha>
          <Campo rotulo="Entrou na frota em" type="date" required max={hoje()} dica="O veículo vai no arquivo do SIM desse mês." {...t("data_entrada")} />
          <Escolha rotulo="Já foi enviado ao TCE-CE?" {...lista("ja_no_sim", "false")}>
            <option value="false">Não, é a primeira vez</option>
            <option value="true">Sim, já consta no SIM</option>
          </Escolha>
        </>,
      )}
      {passo(
        4,
        "Patrimônio",
        <>
          <Campo rotulo="Tombo" maxLength={20} dica="Só para veículo próprio." {...t("tombo")} />
          <Escolha rotulo="Adesivado com o brasão?" {...lista("adesivado", "false")}>
            <option value="false">Não</option>
            <option value="true">Sim</option>
          </Escolha>
          <Campo rotulo="Forma de aquisição" maxLength={60} dica="Compra, doação, convênio…" {...t("forma_aquisicao")} />
          <Campo rotulo="Data de aquisição" type="date" {...t("data_aquisicao")} />
          <Campo rotulo="Nota fiscal" maxLength={30} {...t("nota_fiscal")} />
          <Campo rotulo="Valor de aquisição (R$)" inputMode="decimal" {...t("valor_aquisicao")} />
          <Campo rotulo="Valor de mercado hoje (R$)" inputMode="decimal" dica="Base do alerta de veículo antieconômico." {...t("valor_mercado")} />
        </>,
      )}
      {passo(
        5,
        "Medidor",
        <>
          <Escolha rotulo="O veículo mede" {...lista("medidor", "km")}>
            {opcoes(MEDIDORES)}
          </Escolha>
          <Campo rotulo="Hodômetro no cadastro (km)" required inputMode="numeric" maxLength={6} {...t("odometro")} />
          <Campo rotulo="Horímetro no cadastro" inputMode="numeric" maxLength={6} {...t("horimetro")} />
          <Campo rotulo="Capacidade do tanque (litros)" inputMode="numeric" maxLength={4} {...t("capacidade_tanque")} />
          <Campo rotulo="Lugares (passageiros)" inputMode="numeric" maxLength={3} dica="Usado no transporte escolar." {...t("lugares")} />
        </>,
      )}
    </>
  );
}
