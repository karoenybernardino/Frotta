"use client";

import { useState } from "react";
import { Botao } from "@/ui/Botao";

/** Preenche latitude e longitude com a posição do aparelho, estando no posto. Nada é enviado até o gestor salvar. */
export function UsarLocalizacao() {
  const [aviso, setAviso] = useState("");

  function ler() {
    if (!navigator.geolocation) return setAviso("Este aparelho não informa a localização. Digite as coordenadas.");
    setAviso("Lendo a localização.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const nativo = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        for (const [nome, valor] of [["latitude", p.coords.latitude], ["longitude", p.coords.longitude]] as const) {
          const campo = document.querySelector<HTMLInputElement>(`input[name="${nome}"]`);
          if (!campo) continue;
          nativo?.call(campo, valor.toFixed(6));
          campo.dispatchEvent(new Event("input", { bubbles: true }));
        }
        setAviso(`Localização lida, com precisão de uns ${Math.round(p.coords.accuracy)} m. Confira e salve.`);
      },
      () => setAviso("A localização não foi liberada. Libere nas permissões do navegador ou digite as coordenadas."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  return (
    <div className="grid gap-1">
      <Botao type="button" onClick={ler}>
        Usar minha localização
      </Botao>
      <p role="status" aria-live="polite" className="text-sm text-muted">
        {aviso}
      </p>
    </div>
  );
}
