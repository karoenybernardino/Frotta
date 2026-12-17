"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Conversa "ao vivo" sem dependência nova: a página se recarrega sozinha a cada 15 segundos, só com a aba aberta.
export function Atualizar({ segundos = 15 }: { segundos?: number }) {
  const { refresh } = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), segundos * 1000);
    return () => clearInterval(t);
  }, [refresh, segundos]);
  return null;
}
