"use client";

import { useEffect, useMemo, useState } from "react";
import { carregarFrota, carregarRastro } from "@/lib/frota/acoes-ao-vivo";
import { consumoBaixo, projetar, SITUACAO, TELA, type Consumo, type Ponto, type Veiculo } from "@/lib/frota/ao-vivo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";

const COR = { andando: "text-sucesso", parado: "text-info", sem_sinal: "text-erro" } as const;
const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" }) : "nunca");
const num = (n: number | null, casas = 1) => (n === null ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));

type Posto = { id: string; nome: string; latitude: number; longitude: number };

export function AoVivo({ inicial, consumo, postos, secretarias }: { inicial: Veiculo[]; consumo: Consumo[]; postos: Posto[]; secretarias: Record<string, string> }) {
  const [todos, setFrota] = useState(inicial);
  const [secretaria, setSecretaria] = useState("");
  const [seguir, setSeguir] = useState(false);
  const frota = useMemo(() => todos.filter((v) => !secretaria || secretarias[v.veiculo_id] === secretaria), [todos, secretaria, secretarias]);
  const [erro, setErro] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [rastro, setRastro] = useState<Ponto[]>([]);

  useEffect(() => {
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const novo = await carregarFrota().catch(() => null);
      setErro(novo === null);
      if (novo) setFrota(novo);
    }, 15_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!escolhido) return;
    let vivo = true;
    void carregarRastro(escolhido).then((r) => vivo && setRastro(r ?? []));
    return () => {
      vivo = false;
    };
  }, [escolhido, todos]);

  const comPosicao = frota.filter((v): v is Veiculo & { latitude: number; longitude: number } => v.latitude !== null && v.longitude !== null);
  const trilha = useMemo(() => (escolhido ? rastro : []), [escolhido, rastro]);
  const seguido = seguir ? comPosicao.find((v) => v.veiculo_id === escolhido) : undefined;
  // Seguindo, o desenho fica centrado no veículo escolhido (área de uns 500 m).
  const projecao = useMemo(
    () => projetar(seguido ? [{ latitude: seguido.latitude, longitude: seguido.longitude }] : [...comPosicao.map((v) => ({ latitude: v.latitude, longitude: v.longitude })), ...postos, ...trilha]),
    [seguido, comPosicao, postos, trilha],
  );
  const semSinal = frota.filter((v) => v.situacao === "sem_sinal").length;
  const km = frota.reduce((s, v) => s + v.km_hoje, 0);
  const abaixo = consumo.filter(consumoBaixo).length;
  const linha = trilha.map((p) => projecao(p)).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <Escolha rotulo="Secretaria" value={secretaria} onChange={(e) => setSecretaria(e.target.value)}>
          <option value="">Todas as secretarias</option>
          {[...new Set(Object.values(secretarias))].sort().map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Escolha>
        <label className="flex min-h-[42px] items-center gap-2 text-sm">
          <input type="checkbox" checked={seguir} onChange={(e) => setSeguir(e.target.checked)} />
          Seguir o selecionado
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        <Resumo titulo="Em viagem" valor={String(frota.length)} />
        <Resumo titulo="Km hoje pelo GPS" valor={num(km)} />
        <Resumo titulo="Sem sinal" valor={String(semSinal)} />
        <Resumo titulo="Consumo abaixo da média" valor={String(abaixo)} />
      </div>
      {erro && <p role="alert" className="text-erro">A atualização falhou. Mostrando a última posição conhecida.</p>}

      <div className="grid gap-4 min-[900px]:grid-cols-[1fr_320px]">
        <Painel aria-labelledby="av-mapa" className="grid gap-2 p-4">
          <h2 id="av-mapa" className="text-lg">
            Mapa
          </h2>
          <svg viewBox={`0 0 ${TELA.largura} ${TELA.altura}`} role="img" aria-label={`Mapa esquemático com ${frota.length} veículos em viagem`} className="w-full rounded-[10px] border border-border bg-surface-2">
            {postos.map((p) => {
              const { x, y } = projecao(p);
              return (
                <g key={p.id} transform={`translate(${x} ${y})`} className="text-muted">
                  <rect x={-6} y={-6} width={12} height={12} fill="currentColor" />
                  <title>{`Posto: ${p.nome}`}</title>
                </g>
              );
            })}
            {linha && <polyline points={linha} fill="none" stroke="currentColor" strokeWidth={3} className="text-accent-text" strokeLinejoin="round" />}
            {comPosicao.map((v) => {
              const { x, y } = projecao(v);
              return (
                <g key={v.viagem_id} style={{ transform: `translate(${x}px, ${y}px)`, transition: "transform 15s linear" }} className={`${COR[v.situacao]} motion-reduce:transition-none`}>
                  {v.situacao === "andando" ? (
                    <polygon points="0,-14 10,10 0,5 -10,10" fill="currentColor" transform={`rotate(${v.direcao ?? 0})`} />
                  ) : v.situacao === "parado" ? (
                    <circle r={9} fill="currentColor" />
                  ) : (
                    <path d="M-9,-9 L9,9 M9,-9 L-9,9" stroke="currentColor" strokeWidth={5} />
                  )}
                  <text y={-18} textAnchor="middle" fontSize={20} fill="currentColor" className="font-semibold">
                    {v.veiculo.split(",")[0]}
                  </text>
                </g>
              );
            })}
          </svg>
          {comPosicao.length === 0 && postos.length === 0 && (
            <p role="status" className="font-semibold">
              O mapa está vazio porque nenhum veículo em viagem enviou posição e nenhum posto tem localização cadastrada.
            </p>
          )}
          <p className="text-sm text-muted">Mapa esquemático, sem fundo de ruas (decisão 0008). Quadrado: posto. Seta: andando. Círculo: parado. X: sem sinal. A posição atualiza a cada 15 segundos.</p>
        </Painel>

        <Painel aria-labelledby="av-lista">
          <h2 id="av-lista" className="border-b border-border p-4 text-lg">
            Em viagem
          </h2>
          {frota.length === 0 ? (
            <p className="p-5 text-muted">Nenhum veículo em viagem agora. Só aparecem veículos entre a saída e o retorno.</p>
          ) : (
            <ul className="divide-y divide-border">
              {frota.map((v) => (
                <li key={v.viagem_id}>
                  <button type="button" aria-pressed={escolhido === v.veiculo_id} onClick={() => setEscolhido(escolhido === v.veiculo_id ? null : v.veiculo_id)} className="grid w-full gap-1 p-4 text-left hover:bg-surface-2 aria-pressed:bg-surface-2">
                    <span className="font-semibold">{v.veiculo}</span>
                    <span>
                      {v.motorista}. <span className={COR[v.situacao]}>{SITUACAO[v.situacao]}</span>
                      {v.velocidade_kmh !== null && v.situacao !== "sem_sinal" ? `, ${v.velocidade_kmh} km/h` : ""}
                    </span>
                    <span className="text-sm text-muted">
                      Última posição às {hora(v.posicao_em)}. {num(v.km_hoje)} km hoje.
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>

      <Painel aria-labelledby="av-consumo">
        <h2 id="av-consumo" className="border-b border-border p-4 text-lg">
          Consumo do mês
        </h2>
        <p className="p-4 text-sm text-muted">Km rodados pelo GPS divididos pelos litros lançados; sem GPS no mês, vale o hodômetro das viagens. O alerta compara com a média do próprio veículo nos últimos 6 meses.</p>
        {consumo.length === 0 ? (
          <p className="p-5 text-muted">Sem viagem nem abastecimento neste mês.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-border">
                  {["Veículo", "Km pelo GPS", "Km pelo hodômetro", "Litros", "Km/l", "Média 6 meses", "Situação"].map((c) => (
                    <th key={c} scope="col" className="p-3 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {consumo.map((c) => (
                  <tr key={c.veiculo_id}>
                    <th scope="row" className="p-3 font-semibold">
                      {c.veiculo}
                    </th>
                    <td className="p-3">{num(c.km_gps)}</td>
                    <td className="p-3">{c.km_hodometro === null ? "—" : c.km_hodometro.toLocaleString("pt-BR")}</td>
                    <td className="p-3">{num(c.litros)}</td>
                    <td className="p-3">{num(c.km_por_litro, 2)}</td>
                    <td className="p-3">{num(c.media_6m, 2)}</td>
                    <td className={`p-3 font-semibold ${consumoBaixo(c) ? "text-erro" : ""}`}>{consumoBaixo(c) ? "Abaixo da média" : "Normal"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}

function Resumo({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <Painel className="grid gap-1 p-4">
      <span className="text-sm text-muted">{titulo}</span>
      <span className="text-2xl font-semibold">{valor}</span>
    </Painel>
  );
}
