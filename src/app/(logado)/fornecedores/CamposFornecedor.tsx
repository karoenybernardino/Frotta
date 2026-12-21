import { TIPOS_FORNECEDOR } from "@/lib/frota/apoio";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";

type Fornecedor = Partial<Record<"tipo" | "tipo_doc" | "documento" | "nome" | "contato" | "telefone" | "email" | "observacao" | "endereco", string>>;

export function CamposFornecedor({ f = {} }: { f?: Fornecedor }) {
  return (
    <div className="grid gap-4 min-[700px]:grid-cols-2">
      <Escolha rotulo="Tipo" name="tipo" defaultValue={f.tipo ?? "posto"}>
        {Object.entries(TIPOS_FORNECEDOR).map(([v, nome]) => (
          <option key={v} value={v}>
            {nome}
          </option>
        ))}
      </Escolha>
      <Campo rotulo="Nome" name="nome" required maxLength={60} defaultValue={f.nome} />
      <Escolha rotulo="Documento" name="tipo_doc" defaultValue={f.tipo_doc ?? "1"}>
        <option value="1">CNPJ</option>
        <option value="2">CPF</option>
      </Escolha>
      <Campo rotulo="Número do documento" name="documento" required inputMode="numeric" defaultValue={f.documento} />
      <Campo rotulo="Contato na empresa" name="contato" maxLength={50} defaultValue={f.contato} />
      <Campo rotulo="Telefone" name="telefone" maxLength={15} inputMode="tel" defaultValue={f.telefone} />
      <Campo rotulo="E-mail" name="email" type="email" maxLength={60} defaultValue={f.email} />
      <Campo rotulo="Endereço" name="endereco" maxLength={120} defaultValue={f.endereco} dica="Sai no Portal da Transparência. O de pessoa física não é publicado." />
      <Campo rotulo="Observações" name="observacao" maxLength={200} defaultValue={f.observacao} />
    </div>
  );
}
