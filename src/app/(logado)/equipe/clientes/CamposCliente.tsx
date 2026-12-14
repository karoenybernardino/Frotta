import { Campo } from "@/ui/Campo";

export type DadosCliente = Partial<
  Record<"nome" | "cnpj" | "endereco" | "telefone" | "gestor" | "habitantes" | "numero" | "processo" | "inicio" | "fim" | "valor_mensal" | "fiscal", string>
>;

export const GRADE = "grid gap-3 min-[700px]:grid-cols-2 min-[1000px]:grid-cols-3";
const LEGENDA = "mb-2 font-titulo text-lg font-semibold";

// Entidade e contrato: os mesmos campos no cadastro e na ficha.
export function CamposCliente({ d = {} }: { d?: DadosCliente }) {
  return (
    <>
      <fieldset className={GRADE}>
        <legend className={LEGENDA}>Entidade</legend>
        <Campo rotulo="Nome da entidade" name="nome" required maxLength={200} defaultValue={d.nome} />
        <Campo rotulo="CNPJ" name="cnpj" required inputMode="numeric" maxLength={18} defaultValue={d.cnpj} />
        <Campo rotulo="Habitantes" name="habitantes" inputMode="numeric" maxLength={11} defaultValue={d.habitantes} />
        <Campo rotulo="Endereço" name="endereco" required maxLength={300} defaultValue={d.endereco} />
        <Campo rotulo="Telefone" name="telefone" required type="tel" maxLength={20} defaultValue={d.telefone} />
        <Campo rotulo="Gestor (nome e cargo)" name="gestor" required maxLength={200} defaultValue={d.gestor} />
      </fieldset>
      <fieldset className={GRADE}>
        <legend className={LEGENDA}>Contrato</legend>
        <Campo rotulo="Número do contrato" name="numero" required maxLength={40} defaultValue={d.numero} />
        <Campo rotulo="Licitação ou dispensa" name="processo" required maxLength={80} defaultValue={d.processo} />
        <Campo rotulo="Valor por mês (R$)" name="valor_mensal" required inputMode="decimal" maxLength={15} defaultValue={d.valor_mensal} />
        <Campo rotulo="Início" name="inicio" required type="date" defaultValue={d.inicio} />
        <Campo rotulo="Fim" name="fim" required type="date" defaultValue={d.fim} />
        <Campo rotulo="Fiscal do contrato e portaria" name="fiscal" required maxLength={200} defaultValue={d.fiscal} />
      </fieldset>
    </>
  );
}

export function CamposModulos({ modulos, ligados = [] }: { modulos: Record<string, string>; ligados?: string[] }) {
  return (
    <fieldset className="grid gap-x-4 min-[700px]:grid-cols-2">
      <legend className="mb-1 font-titulo text-lg font-semibold">Módulos contratados</legend>
      {Object.entries(modulos).map(([valor, nome]) => (
        <label key={valor} className="flex min-h-11 items-center gap-2 text-[13px]">
          <input type="checkbox" name="modulos" value={valor} defaultChecked={ligados.includes(valor)} className="size-4" />
          {nome}
        </label>
      ))}
    </fieldset>
  );
}
