import { LINK_NORMAL } from "./Cabecalho";
import { Imprimir } from "./Imprimir";

// Todo relatório sai em PDF, Excel, CSV e impressão. <a> simples: é download, o Link do Next não serve.
export function Exportar({ consulta }: { consulta: string }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      {([["pdf", "PDF"], ["xlsx", "Excel"], ["csv", "CSV"]] as const).map(([formato, rotulo]) => (
        <a key={formato} href={`/relatorios/baixar?${consulta}&formato=${formato}`} className={LINK_NORMAL} download>
          {rotulo}
        </a>
      ))}
      <Imprimir />
    </div>
  );
}
