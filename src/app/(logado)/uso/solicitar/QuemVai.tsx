"use client";

import Link from "next/link";
import { useState } from "react";
import { TIPOS_PEDIDO } from "@/lib/uso/uso";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";

/** Tipo de veículo e quem vai. Paciente ou acompanhante: sem nomes (ambulância já vem "sim"). */
export function QuemVai({ tfd }: { tfd: "link" | "texto" | null }) {
  const [paciente, setPaciente] = useState("");
  return (
    <>
      <div className="grid gap-4 min-[700px]:grid-cols-2">
        <Escolha rotulo="Tipo de veículo" name="tipo" required onChange={(e) => e.target.value === "ambulancia" && setPaciente("sim")}>
          <option value="">Escolha</option>
          {Object.entries(TIPOS_PEDIDO).map(([k, r]) => (
            <option key={k} value={k}>
              {r}
            </option>
          ))}
        </Escolha>
        <Escolha rotulo="É viagem de paciente ou acompanhante?" name="paciente" required value={paciente} onChange={(e) => setPaciente(e.target.value)}>
          <option value="">Escolha</option>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Escolha>
      </div>
      {paciente === "sim" ? (
        <p role="status" className="text-[13px] text-muted">
          Não informe nomes: basta a quantidade em Passageiros.{" "}
          {tfd === "link" && (
            <Link href="/escolar/tfd" className="underline">
              Registre os códigos dos pacientes na agenda TFD.
            </Link>
          )}
          {tfd === "texto" && "A Secretaria registra os códigos dos pacientes na agenda TFD."}
        </p>
      ) : (
        <Campo rotulo="Nomes de quem vai" name="nomes" required minLength={5} maxLength={600} dica="Os nomes ficam só nesta tela e não vão para a trilha nem para o PDF." />
      )}
    </>
  );
}
