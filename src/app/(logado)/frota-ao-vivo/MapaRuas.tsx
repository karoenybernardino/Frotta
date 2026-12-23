"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as Mapa, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { SERVIDOR_MAPA } from "@/lib/csp";
import type { Ponto, Veiculo } from "@/lib/frota/ao-vivo";

export type Posto = { id: string; nome: string } & Ponto;
type Props = { frota: (Veiculo & Ponto)[]; postos: Posto[]; seguido?: Ponto };

// Sem nada para mostrar, o mapa abre no Ceará.
const CEARA: [number, number] = [-39.4, -5.2];
// Carro visto de cima, apontando para o norte: gira conforme a direção. A cor diz a situação (a lista ao lado repete em texto).
const COR = { andando: "#22e0f0", parado: "#ffc53d", sem_sinal: "#9aa7b5" } as const;
const CARRO = (cor: string) =>
  `<svg viewBox="0 0 24 44" width="22" height="40" aria-hidden="true"><rect x="2" y="1" width="20" height="42" rx="9" fill="${cor}" stroke="#04182e" stroke-width="2"/><path d="M5 13q7-5 14 0l-2 6H7z" fill="#04182e"/><path d="M7 31h10l2 6q-7 3-14 0z" fill="#04182e"/></svg>`;
const POSTO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#04182e" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#04182e"/></svg>';

const lngLat = (p: Ponto): [number, number] => [p.longitude, p.latitude];

function marca(desenho: string, rotulo: string, giro = 0) {
  const el = document.createElement("div");
  el.className = "grid justify-items-center gap-0.5 text-[11px] font-semibold";
  el.title = rotulo;
  const sinal = el.appendChild(document.createElement("span"));
  // Só o desenho fixo daqui entra como HTML; nome de veículo e de posto vão como texto.
  sinal.innerHTML = desenho;
  sinal.style.cssText = `display:block;line-height:0;transform:rotate(${giro}deg);filter:drop-shadow(0 3px 6px rgba(0,0,0,.5))`;
  const nome = el.appendChild(document.createElement("span"));
  nome.textContent = rotulo;
  nome.className = "rounded-md bg-[#04182e]/85 px-1.5 text-white";
  return el;
}

export function MapaRuas({ frota, postos, seguido }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState<{ mapa: Mapa; lib: typeof import("maplibre-gl") } | null>(null);
  const [erro, setErro] = useState(false);
  const enquadrou = useRef(false);

  useEffect(() => {
    let mapa: Mapa | undefined;
    let saiu = false;
    void import("maplibre-gl")
      .then((lib) => {
        if (saiu || !caixa.current) return;
        lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        const novo = new lib.Map({ container: caixa.current, style: `${SERVIDOR_MAPA}/styles/fiord`, center: CEARA, zoom: 6, cooperativeGestures: true });
        mapa = novo;
        novo.addControl(new lib.NavigationControl({ showCompass: false }));
        novo.on("load", () => setPronto({ mapa: novo, lib }));
      })
      .catch(() => setErro(true)); // sem WebGL ou sem o pacote
    return () => {
      saiu = true;
      mapa?.remove();
    };
  }, []);

  useEffect(() => {
    if (!pronto) return;
    const { mapa, lib } = pronto;
    const marcas: Marker[] = [
      ...postos.map((p) => new lib.Marker({ element: marca(POSTO, p.nome) }).setLngLat(lngLat(p))),
      ...frota.map((v) => new lib.Marker({ element: marca(CARRO(COR[v.situacao]), v.veiculo.split(",")[0]!, v.direcao ?? 0) }).setLngLat(lngLat(v))),
    ];
    for (const m of marcas) m.addTo(mapa);

    if (seguido) mapa.easeTo({ center: lngLat(seguido), zoom: 16 });
    // Enquadra uma vez, quando há o que mostrar; depois o zoom é de quem está olhando.
    else if (!enquadrou.current && frota.length + postos.length > 0) {
      const area = new lib.LngLatBounds();
      for (const p of [...frota, ...postos]) area.extend(lngLat(p));
      mapa.fitBounds(area, { padding: 60, maxZoom: 15, animate: false });
      enquadrou.current = true;
    }
    return () => {
      for (const m of marcas) m.remove();
    };
  }, [pronto, frota, postos, seguido]);

  return (
    <>
      <div ref={caixa} role="region" aria-label={`Mapa com ${frota.length} veículos em viagem`} className="h-[480px] w-full overflow-hidden rounded-[10px] border border-border bg-surface-2 text-[#1a1a1a]" />
      {erro && (
        <p role="alert" className="text-erro">
          O mapa não abriu neste aparelho. A lista ao lado continua atualizando.
        </p>
      )}
    </>
  );
}
