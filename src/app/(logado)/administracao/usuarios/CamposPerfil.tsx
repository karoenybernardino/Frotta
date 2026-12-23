import { PAPEIS } from "@/lib/cadastro/regras";
import { Escolha } from "@/ui/Escolha";

export function CamposPerfil({ unidades, papel, unidade }: { unidades: { id: string; nome: string }[]; papel?: string; unidade?: string }) {
  return (
    <>
      <Escolha rotulo="Perfil" name="papel" required defaultValue={papel ?? ""} key={`papel-${papel}`}>
        <option value="" disabled>
          Escolha
        </option>
        {Object.entries(PAPEIS).map(([valor, nome]) => (
          <option key={valor} value={valor}>
            {nome}
          </option>
        ))}
      </Escolha>
      <Escolha
        rotulo="Unidade"
        name="unidade"
        dica="Administrador, gestor geral, controle interno, prefeito, posto e oficina valem para todas. Fiscal sem unidade lê os lançamentos de todas."
        defaultValue={unidade ?? ""}
        key={`unidade-${unidade}`}
      >
        <option value="">Todas</option>
        {unidades.map((u) => (
          <option key={u.id} value={u.id}>
            {u.nome}
          </option>
        ))}
      </Escolha>
    </>
  );
}
