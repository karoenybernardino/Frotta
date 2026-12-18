"use client";

import { useState } from "react";
import { registrarPresenca, type PresencaResultado } from "@/lib/movel/acoes";
import { Botao } from "@/ui/Botao";
import { Escolha } from "@/ui/Escolha";

const TEXTO: Record<"dentro" | "fora" | "sem_posicao", string> = {
  dentro: "Presença registrada: você está no posto.",
  fora: "Presença registrada, mas o aparelho indica que você está longe do posto. O controle interno vai conferir.",
  sem_posicao: "Registrado sem posição. O controle interno vai ver que a localização não foi informada.",
};

/** Lê a posição UMA vez, no toque. O servidor guarda só a distância e o resultado, não a latitude nem a longitude. */
export function Presenca({ postos }: { postos: { id: string; nome: string }[] }) {
  const [posto, setPosto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  async function enviar(posicao: { latitude: number; longitude: number; precisao: number } | null) {
    const r: PresencaResultado = await registrarPresenca({ posto, posicao });
    setAviso(r.ok ? TEXTO[r.situacao] : r.erro);
    setOcupado(false);
  }

  function ler() {
    if (!posto) return setAviso("Escolha o posto antes.");
    setOcupado(true);
    setAviso("Lendo a localização.");
    if (!navigator.geolocation) return void enviar(null);
    navigator.geolocation.getCurrentPosition(
      (p) => void enviar({ latitude: p.coords.latitude, longitude: p.coords.longitude, precisao: p.coords.accuracy }),
      () => void enviar(null),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  return (
    <div className="grid gap-3 p-5">
      <Escolha rotulo="Posto" value={posto} onChange={(e) => setPosto(e.target.value)}>
        <option value="">Escolha o posto</option>
        {postos.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </Escolha>
      <p className="text-sm text-muted">A localização é lida só agora, neste toque. O sistema guarda a distância até o posto, não a sua posição.</p>
      <Botao type="button" onClick={ler} disabled={ocupado}>
        Estou no posto
      </Botao>
      <p role="status" aria-live="polite">
        {aviso}
      </p>
    </div>
  );
}
