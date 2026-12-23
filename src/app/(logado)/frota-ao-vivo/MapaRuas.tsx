"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as Mapa, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { SERVIDOR_MAPA } from "@/lib/csp";
import type { Ponto, Veiculo } from "@/lib/frota/ao-vivo";

export type Posto = { id: string; nome: string } & Ponto;
type Props = { frota: (Veiculo & Ponto)[]; postos: Posto[]; trilha: Ponto[]; seguido?: Ponto };

// Sem nada para mostrar, o mapa abre no Ceará.
const CEARA: [number, number] = [-39.4, -5.2];
const COR = { andando: "var(--sucesso)", parado: "var(--info)", sem_sinal: "var(--erro)" } as const;
const SIMBOLO = { andando: "▲", parado: "●", sem_sinal: "✕" } as const;

const lngLat = (p: Ponto): [number, number] => [p.longitude, p.latitude];
const linha = (trilha: Ponto[]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: trilha.map(lngLat) } });

function marca(simbolo: string, rotulo: string, cor: string, giro = 0) {
  const el = document.createElement("div");
  el.className = "grid justify-items-center text-xs font-semibold";
  el.title = rotulo;
  const sinal = el.appendChild(document.createElement("span"));
  sinal.textContent = simbolo;
  sinal.style.cssText = `color:${cor};font-size:22px;line-height:1;transform:rotate(${giro}deg);text-shadow:0 0 3px #fff`;
  const nome = el.appendChild(document.createElement("span"));
  nome.textContent = rotulo;
  nome.className = "rounded bg-surface px-1 text-text";
  return el;
}

export function MapaRuas({ frota, postos, trilha, seguido }: Props) {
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
        const novo = new lib.Map({ container: caixa.current, style: `${SERVIDOR_MAPA}/styles/liberty`, center: CEARA, zoom: 6, cooperativeGestures: true });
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
      ...postos.map((p) => new lib.Marker({ element: marca("■", p.nome, "#4a5a6a") }).setLngLat(lngLat(p))),
      ...frota.map((v) => new lib.Marker({ element: marca(SIMBOLO[v.situacao], v.veiculo.split(",")[0]!, COR[v.situacao], v.situacao === "andando" ? (v.direcao ?? 0) : 0) }).setLngLat(lngLat(v))),
    ];
    for (const m of marcas) m.addTo(mapa);

    const fonte = mapa.getSource<GeoJSONSource>("trilha");
    if (fonte) fonte.setData(linha(trilha));
    else {
      mapa.addSource("trilha", { type: "geojson", data: linha(trilha) });
      mapa.addLayer({ id: "trilha", type: "line", source: "trilha", paint: { "line-color": "#b86e00", "line-width": 4 } });
    }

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
  }, [pronto, frota, postos, trilha, seguido]);

  return (
    <>
      <div ref={caixa} role="region" aria-label={`Mapa com ${frota.length} veículos em viagem`} className="h-[420px] w-full overflow-hidden rounded-[10px] border border-border bg-surface-2 text-[#1a1a1a]" />
      {erro && (
        <p role="alert" className="text-erro">
          O mapa não abriu neste aparelho. A lista ao lado continua atualizando.
        </p>
      )}
    </>
  );
}
