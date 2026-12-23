import Link from "next/link";

/** Símbolo de acessibilidade em destaque nas páginas públicas (Lei 13.146, art. 63). */
export function LinkAcessibilidade({ cnpj }: { cnpj?: string }) {
  return (
    <Link href={cnpj ? `/acessibilidade?cnpj=${cnpj}` : "/acessibilidade"} className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[10px] border border-border-forte px-3 text-[13px] font-semibold hover:bg-surface-2 print:hidden">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="11" />
        <circle cx="12" cy="6.5" r="1.3" fill="currentColor" />
        <path d="M6.5 9.5l5.500 1 5.500-1M12 10.5v3.5l-2.500 5M12 14l2.500 5" />
      </svg>
      Acessibilidade
    </Link>
  );
}
