import { CATEGORIAS_CNH, CURSOS, VINCULOS } from "@/lib/condutores/condutores";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";

type Valores = Partial<Record<"id" | "unidade" | "nome" | "matricula" | "vinculo" | "cpf" | "rg" | "cnh" | "categoria" | "primeira" | "validade" | "usuario" | "ativo", string>> & { cursos?: string[] };

export function CamposCondutor({ v = {}, unidades, usuarios }: { v?: Valores; unidades: { id: string; nome: string }[]; usuarios: { id: string; nome: string }[] }) {
  return (
    <>
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="grid gap-4 min-[700px]:grid-cols-3">
        <Campo rotulo="Nome completo" name="nome" required maxLength={60} defaultValue={v.nome} />
        <Campo rotulo="Matrícula" name="matricula" required inputMode="numeric" maxLength={10} defaultValue={v.matricula} />
        <Escolha rotulo="Vínculo" name="vinculo" required defaultValue={v.vinculo ?? ""}>
          <option value="">Escolha</option>
          {Object.entries(VINCULOS).map(([k, r]) => (
            <option key={k} value={k}>
              {r}
            </option>
          ))}
        </Escolha>
        <Escolha rotulo="Secretaria" name="unidade" required defaultValue={v.unidade ?? ""}>
          <option value="">Escolha</option>
          {unidades.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </Escolha>
        <Campo rotulo="CPF" name="cpf" required inputMode="numeric" maxLength={14} defaultValue={v.cpf} />
        <Campo rotulo="RG" name="rg" required maxLength={15} defaultValue={v.rg} />
        <Campo rotulo="Número da CNH" name="cnh" required inputMode="numeric" maxLength={11} defaultValue={v.cnh} />
        <Escolha rotulo="Categoria da CNH" name="categoria" required defaultValue={v.categoria ?? ""}>
          <option value="">Escolha</option>
          {CATEGORIAS_CNH.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Escolha>
        <Campo rotulo="Primeira habilitação" name="primeira" type="date" required defaultValue={v.primeira} />
        <Campo rotulo="Validade da CNH" name="validade" type="date" required defaultValue={v.validade} />
        <Escolha rotulo="Login do motorista (opcional)" name="usuario" defaultValue={v.usuario ?? ""} dica="Para o motorista usar o aplicativo.">
          <option value="">Sem login</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </Escolha>
        <Escolha rotulo="Situação" name="ativo" defaultValue={v.ativo ?? "sim"}>
          <option value="sim">Ativo</option>
          <option value="nao">Desativado</option>
        </Escolha>
      </div>
      <fieldset className="grid gap-2">
        <legend className="text-xs font-semibold">Cursos especiais</legend>
        <div className="flex flex-wrap gap-4">
          {Object.entries(CURSOS).map(([k, r]) => (
            <label key={k} className="inline-flex items-center gap-2 text-[13px]">
              <input type="checkbox" name="cursos" value={k} defaultChecked={v.cursos?.includes(k)} />
              {r}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
