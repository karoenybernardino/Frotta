import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";

type Valores = Record<string, string | number | boolean | null>;

export function CamposCessao({ c = {} }: { c?: Valores }) {
  const t = (campo: string) => ({ name: campo, defaultValue: c[campo] == null ? "" : String(c[campo]) });
  const aviso = c.ja_no_sim ? "Já enviado ao TCE-CE: mudar exige requerimento." : undefined;
  return (
    <div className="grid gap-4 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
      <Campo rotulo="Número do termo" required maxLength={15} {...t("numero")} />
      <Campo rotulo="Data do termo" type="date" required {...t("data_termo")} />
      <Campo rotulo="Quem cedeu" required maxLength={60} {...t("quem_cedeu")} />
      <Campo rotulo="Município cedente (código)" inputMode="numeric" maxLength={3} dica="Só se for município do Ceará." {...t("municipio_cedente")} />
      <Campo rotulo="Início da vigência" type="date" required {...t("inicio")} />
      <Campo rotulo="Fim previsto" type="date" required dica={aviso} {...t("fim_previsto")} />
      <Campo rotulo="CPF do responsável" required inputMode="numeric" maxLength={14} {...t("cpf_cessionario")} />
      <Campo rotulo="Nome do responsável" required maxLength={60} {...t("nome_cessionario")} />
      <Campo rotulo="Objeto da cessão" required maxLength={255} {...t("objeto")} />
      <Escolha rotulo="Termo já enviado ao TCE-CE?" name="ja_no_sim" defaultValue={String(c.ja_no_sim ?? false)}>
        <option value="false">Não</option>
        <option value="true">Sim</option>
      </Escolha>
    </div>
  );
}
