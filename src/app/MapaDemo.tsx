"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as Mapa, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { SERVIDOR_MAPA } from "@/lib/csp";
import { carro, COR_CARRO, recolherCredito } from "@/ui/carro-mapa";

// Demonstração do site: veículos inventados andando nas ruas do mapa. Nenhum dado de ninguém.
const CENTRO: [number, number] = [-39.3153, -7.213];
const FROTA = [
  ["Ambulância", "andando"],
  ["Van escolar", "andando"],
  ["Caminhonete", "andando"],
  ["Carro da Saúde", "parado"],
  ["Caminhão-pipa", "andando"],
] as const;

type No = [number, number];

// Quantos veículos de cada secretaria há em cada canto da cidade, e onde ficam os postos. Tudo inventado.
const BOLHAS: [string, number, No][] = [["Saúde", 12, [-39.3195, -7.2105]], ["Educação", 9, [-39.3112, -7.2108]], ["Obras", 6, [-39.3135, -7.2162]]];
const POSTOS: No[] = [[-39.3178, -7.2148], [-39.3108, -7.2138]];

// Posição e rumo depois de andar "d" graus pela rua, indo e voltando.
function naRua(rua: No[], d: number) {
  const trechos = rua.slice(1).map((b, i) => Math.hypot(b[0] - rua[i]![0], b[1] - rua[i]![1]));
  const total = trechos.reduce((s, t) => s + t, 0);
  const volta = d % (2 * total) > total;
  let resto = volta ? 2 * total - (d % (2 * total)) : d % (2 * total);
  let i = 0;
  while (i < trechos.length - 1 && resto > trechos[i]!) resto -= trechos[i++]!;
  const a = rua[i]!;
  const b = rua[i + 1]!;
  const f = trechos[i] ? Math.min(resto / trechos[i]!, 1) : 0;
  const rumo = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
  return { onde: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as No, rumo: volta ? rumo + 180 : rumo };
}

// As ruas mais compridas que o mapa desenhou na tela: assim os carros não passam por cima das casas.
function ruas(mapa: Mapa): No[][] {
  const linhas: No[][] = [];
  const tela = mapa.getBounds(); // o desenho do mapa passa da borda; fica só o que se vê
  for (const f of mapa.queryRenderedFeatures()) {
    if (f.sourceLayer !== "transportation" || !["primary", "secondary", "tertiary", "minor"].includes(f.properties.class)) continue;
    if (f.geometry.type === "LineString") linhas.push((f.geometry.coordinates as No[]).filter((p) => tela.contains(p)));
  }
  const tamanho = (l: No[]) => l.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - l[i]![0], b[1] - l[i]![1]), 0);
  return linhas.sort((a, b) => tamanho(b) - tamanho(a)).filter((l, i, t) => l.length > 1 && t.findIndex((o) => o[0]?.[0] === l[0]![0]) === i);
}

export function MapaDemo() {
  const caixa = useRef<HTMLDivElement>(null);
  const parado = useRef(false);
  const [pausado, setPausado] = useState(false);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let mapa: Mapa | undefined;
    let quadro = 0;
    let saiu = false;
    if (typeof IntersectionObserver === "undefined") return;
    // O mapa só é baixado quando a pessoa chega perto dele.
    const perto = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        perto.disconnect();
        // Quem pede menos movimento vê os carros parados até apertar o botão.
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          parado.current = true;
          setPausado(true);
        }
        void import("maplibre-gl")
          .then((lib) => {
            if (saiu || !caixa.current) return;
            lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
            const novo = new lib.Map({ container: caixa.current, style: `${SERVIDOR_MAPA}/styles/positron`, center: CENTRO, zoom: 14.5, cooperativeGestures: true, attributionControl: { compact: true } });
            novo.addControl(new lib.NavigationControl({ showCompass: false }), "top-left");
            mapa = novo;
            novo.once("idle", () => {
              recolherCredito(novo.getContainer());
              const caminhos = ruas(novo);
              if (!caminhos.length) return setErro(true);
              const marcas: { m: Marker; desenho: HTMLElement; rua: No[]; andado: number; anda: boolean }[] = FROTA.map(([nome, situacao], i) => {
                const el = document.createElement("div");
                el.className = "carro-demo";
                const desenho = el.appendChild(document.createElement("span"));
                desenho.innerHTML = carro(COR_CARRO[situacao]); // desenho fixo daqui
                el.appendChild(document.createElement("b")).textContent = nome;
                const rua = caminhos[i % caminhos.length]!;
                const inicio = naRua(rua, i * 0.0015);
                desenho.style.transform = `rotate(${inicio.rumo}deg)`;
                return { m: new lib.Marker({ element: el }).setLngLat(inicio.onde).addTo(novo), desenho, rua, andado: i * 0.0015, anda: situacao === "andando" };
              });
              for (const [nome, total, onde] of BOLHAS) {
                const el = document.createElement("div");
                el.className = "bolha-demo";
                el.title = `${total} veículos da ${nome}`;
                el.textContent = String(total);
                new lib.Marker({ element: el }).setLngLat(onde).addTo(novo);
              }
              for (const onde of POSTOS) {
                const el = document.createElement("div");
                el.className = "posto-demo";
                el.title = "Posto";
                new lib.Marker({ element: el }).setLngLat(onde).addTo(novo);
              }
              let antes = performance.now();
              const passo = (agora: number) => {
                const segundos = Math.min((agora - antes) / 1000, 0.1);
                antes = agora;
                if (!parado.current) {
                  for (const c of marcas) {
                    if (!c.anda) continue;
                    c.andado += segundos * 0.0002; // perto de 80 km/h no zoom da demonstração
                    const p = naRua(c.rua, c.andado);
                    c.m.setLngLat(p.onde);
                    c.desenho.style.transform = `rotate(${p.rumo}deg)`;
                  }
                }
                quadro = requestAnimationFrame(passo);
              };
              quadro = requestAnimationFrame(passo);
            });
          })
          .catch(() => setErro(true));
      },
      { rootMargin: "300px" },
    );
    perto.observe(caixa.current!);
    return () => {
      saiu = true;
      perto.disconnect();
      cancelAnimationFrame(quadro);
      mapa?.remove();
    };
  }, []);

  return (
    <figure className="janela mapa-demo">
      <div className="barra" aria-hidden="true"><i /><i /><i /><span>Frota ao vivo · demonstração</span></div>
      <div className="palco">
        <div ref={caixa} className="tela" role="region" aria-label="Demonstração: mapa com veículos, postos e secretarias inventados." />
        <div className={`radar ${pausado ? "parado" : ""}`} aria-hidden="true" />
        <figcaption>
          <span><i style={{ background: "#0b4a6f" }} />Por secretaria</span>
          <span><i style={{ background: COR_CARRO.andando }} />Andando</span>
          <span><i style={{ background: COR_CARRO.parado }} />Parado</span>
          <span><i style={{ background: "#b36a00", borderRadius: 2 }} />Posto</span>
          <button type="button" onClick={() => { parado.current = !parado.current; setPausado(parado.current); }}>
            {pausado ? "Mover" : "Pausar"}
          </button>
        </figcaption>
      </div>
      {erro && <p role="alert">O mapa não abriu neste aparelho.</p>}
    </figure>
  );
}
