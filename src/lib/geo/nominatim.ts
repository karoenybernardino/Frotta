import "server-only";

// Geocodificação do endereço do posto pelo Nominatim do OpenStreetMap (decisão 0007): grátis, sem chave.
// Política: no máximo 1 pedido por segundo para o app todo e um User-Agent que identifique o app.
// Só o endereço do posto (pessoa jurídica) sai daqui. Nada é guardado em log.
export type Achado = { latitude: number; longitude: number } | { erro: string };

let ultimo = 0;

export async function geocodificar(endereco: string): Promise<Achado> {
  // Espaça os pedidos deste servidor; a busca é manual e rara, então a espera é curta.
  const espera = ultimo + 1100 - Date.now();
  ultimo = Date.now() + Math.max(0, espera);
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", endereco);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("countrycodes", "br");
  url.searchParams.set("limit", "1");
  try {
    const r = await fetch(url, { headers: { "User-Agent": "FROTTA/1.0 (gestao de frota)", "Accept-Language": "pt-BR" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!r.ok) return { erro: "A busca de endereço não respondeu. Tente de novo ou use a sua localização." };
    const d = (await r.json()) as { lat?: string; lon?: string }[];
    const lat = Number(d[0]?.lat);
    const lng = Number(d[0]?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { erro: "Não achei este endereço. Confira, ou fique no posto e use a sua localização." };
    return { latitude: lat, longitude: lng };
  } catch {
    return { erro: "A busca de endereço não respondeu. Tente de novo ou use a sua localização." };
  }
}
