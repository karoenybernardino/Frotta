"use client";

import { useEffect, useRef, useState } from "react";
import { enviarPosicao, type PosicaoViagem } from "@/lib/movel/acoes";
import { chaveDaFila, limparFilas } from "@/lib/movel/posicoes";

const INTERVALO_MS = 20_000;
const MAX_PENDENTES = 100;

const ler = (chave: string): PosicaoViagem[] => {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? "[]") as PosicaoViagem[];
  } catch {
    return [];
  }
};

/** Enquanto há viagem em curso e esta tela está aberta, envia a posição à prefeitura e avisa o motorista. Fora da viagem não monta. */
export function Rastreio({ pessoa, saidaEm, politica }: { pessoa: string; saidaEm: string; politica: string }) {
  const [estado, setEstado] = useState<"enviando" | "negada" | "sem-suporte" | "acabou">("enviando");
  const ultimo = useRef(0);

  useEffect(() => {
    const chave = chaveDaFila(pessoa, saidaEm);
    limparFilas(localStorage, chave); // fila de outra pessoa ou de viagem anterior não é enviada
    let montado = true;
    if (!navigator.geolocation) {
      void Promise.resolve().then(() => setEstado("sem-suporte"));
      return;
    }
    let trava: WakeLockSentinel | null = null;
    const segurar = () => void navigator.wakeLock?.request("screen").then((t) => (trava = t)).catch(() => {});
    segurar();
    const aoVoltar = () => document.visibilityState === "visible" && segurar();
    document.addEventListener("visibilitychange", aoVoltar);

    const id = navigator.geolocation.watchPosition(
      async (p) => {
        if (Date.now() - ultimo.current < INTERVALO_MS) return;
        ultimo.current = Date.now();
        const nova: PosicaoViagem = {
          chave: crypto.randomUUID(),
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          precisao: p.coords.accuracy,
          velocidade: p.coords.speed === null ? null : Math.max(0, p.coords.speed * 3.6),
          direcao: p.coords.heading === null || Number.isNaN(p.coords.heading) ? null : p.coords.heading,
          registrada_em: new Date(p.timestamp).toISOString(),
        };
        const fila = [...ler(chave), nova].slice(-MAX_PENDENTES);
        const sobra: PosicaoViagem[] = [];
        for (const item of fila) {
          try {
            const r = await enviarPosicao(item);
            if (!r.ok && r.definitivo) {
              if (r.erro === "Não há viagem sua em curso.") {
                setEstado("acabou");
                montado = false;
                limparFilas(localStorage);
              }
              continue; // o servidor entendeu e recusou: descarta
            }
            if (!r.ok) sobra.push(item);
          } catch {
            sobra.push(item); // sem internet: tenta de novo na próxima leitura
          }
        }
        if (montado) localStorage.setItem(chave, JSON.stringify(sobra));
      },
      (e) => e.code === e.PERMISSION_DENIED && setEstado("negada"),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30_000 },
    );
    return () => {
      montado = false;
      navigator.geolocation.clearWatch(id);
      document.removeEventListener("visibilitychange", aoVoltar);
      void trava?.release();
    };
  }, [pessoa, saidaEm]);

  if (estado === "acabou") return null;
  return (
    <p role="status" className="sticky top-0 z-10 rounded-[10px] border border-border-forte bg-surface-2 p-3 text-sm font-semibold">
      {estado === "enviando" && "Viagem em andamento: sua localização está sendo enviada à prefeitura. Mantenha esta tela aberta."}
      {estado === "negada" && "A localização está bloqueada, então a prefeitura não vê a viagem. Libere a localização nas permissões do navegador."}
      {estado === "sem-suporte" && "Este aparelho não informa a localização. Avise o gestor."}{" "}
      <a href={politica} className="underline">
        Política de privacidade
      </a>
    </p>
  );
}
