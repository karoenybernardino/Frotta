import { FORMAS_COBRANCA, TIPOS_DOC } from "@/lib/sim/dominios";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";

type Valores = Record<string, string | number | boolean | null>;

export function CamposLocacao({ l = {} }: { l?: Valores }) {
  const t = (campo: string) => ({ name: campo, defaultValue: l[campo] == null ? "" : String(l[campo]) });
  const simNao = (campo: string, rotulo: string) => (
    <Escolha rotulo={rotulo} name={campo} defaultValue={String(l[campo] ?? false)}>
      <option value="false">Não</option>
      <option value="true">Sim</option>
    </Escolha>
  );
  return (
    <div className="grid gap-4 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
      <Campo rotulo="Número do contrato" required maxLength={15} dica="Igual ao da contabilidade." {...t("numero")} />
      <Campo rotulo="Data do contrato" type="date" required {...t("data_contrato")} />
      <Campo rotulo="Vale até" type="date" dica="Para o aviso de vencimento." {...t("fim")} />
      <Campo rotulo="CPF do gestor que assinou" required inputMode="numeric" maxLength={14} {...t("cpf_gestor")} />
      <Escolha rotulo="Documento do locador" name="tipo_doc_locador" defaultValue={String(l.tipo_doc_locador ?? "1")}>
        {Object.entries(TIPOS_DOC).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </Escolha>
      <Campo rotulo="Número do documento" required inputMode="numeric" maxLength={18} {...t("doc_locador")} />
      <Campo rotulo="Nome do locador" required maxLength={60} {...t("nome_locador")} />
      <Escolha rotulo="Cobrança" name="forma_cobranca" defaultValue={String(l.forma_cobranca ?? "2")}>
        {Object.entries(FORMAS_COBRANCA).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </Escolha>
      <Campo rotulo="Custo unitário (R$)" required inputMode="decimal" {...t("custo_unitario")} />
      <Campo rotulo="Franquia de km por mês" inputMode="numeric" maxLength={6} dica="Vazio se não houver." {...t("franquia_km")} />
      {simNao("inclui_manutencao", "Inclui manutenção?")}
      {simNao("inclui_motorista", "Inclui motorista?")}
      {simNao("inclui_combustivel", "Inclui combustível?")}
      {simNao("ja_no_sim", "Contrato já enviado ao TCE-CE?")}
    </div>
  );
}
