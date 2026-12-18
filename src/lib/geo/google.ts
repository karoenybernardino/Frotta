import "server-only";

// Geocodificação do endereço do posto pela API do Google (decisão 0007). Só no servidor; a chave nunca vai ao navegador.
// O endereço é de pessoa jurídica. Nada é guardado em log.
export type Achado = { latitude: number; longitude: number } | { erro: string };

export async function geocodificar(endereco: string): Promise<Achado> {
  const chave = process.env.GOOGLE_MAPS_API_KEY;
  if (!chave) return { erro: "A busca pelo Google ainda não foi ligada. Digite a latitude e a longitude." };
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", endereco);
  url.searchParams.set("region", "br");
  url.searchParams.set("language", "pt-BR");
  url.searchParams.set("key", chave);
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!r.ok) return { erro: "A busca pelo Google não respondeu. Tente de novo ou digite a latitude e a longitude." };
    const d = (await r.json()) as { status: string; results?: { geometry?: { location?: { lat: number; lng: number } } }[] };
    const p = d.results?.[0]?.geometry?.location;
    if (d.status === "ZERO_RESULTS" || !p) return { erro: "O Google não achou este endereço. Confira e tente de novo." };
    if (d.status !== "OK") return { erro: "A busca pelo Google não funcionou agora. Digite a latitude e a longitude." };
    return { latitude: p.lat, longitude: p.lng };
  } catch {
    return { erro: "A busca pelo Google não respondeu. Tente de novo ou digite a latitude e a longitude." };
  }
}
