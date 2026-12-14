import Link from "next/link";
import { Painel } from "./Painel";

// Aviso de veículo locado sem contrato ou cedido sem termo.
export function SemContrato({ titulo, rota, veiculos, pode }: { titulo: string; rota: string; veiculos: { id: string; nome: string }[]; pode: boolean }) {
  if (!veiculos.length) return null;
  return (
    <Painel role="status" className="grid gap-1 p-4 text-[13px]">
      <strong>{titulo}</strong>
      <ul className="grid gap-1">
        {veiculos.map((v) => (
          <li key={v.id}>
            {pode ? (
              <Link href={`${rota}/novo?veiculo=${v.id}`} className="underline underline-offset-4">
                {v.nome}
              </Link>
            ) : (
              v.nome
            )}
          </li>
        ))}
      </ul>
    </Painel>
  );
}
