function origem(url?: string): string {
  try {
    return url ? ` ${new URL(url).origin}` : "";
  } catch {
    return "";
  }
}

// CSP com nonce por requisição. Hash do script de tema não basta: o Next injeta scripts inline próprios.
// Fundo de ruas da Frota ao vivo (decisão 0013).
export const SERVIDOR_MAPA = "https://tiles.openfreemap.org";

export function politicaCsp(nonce: string, opts: { dev: boolean; supabaseUrl?: string }): string {
  const supabase = origem(opts.supabaseUrl);
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${supabase} ${SERVIDOR_MAPA}`,
    "font-src 'self'",
    `connect-src 'self'${supabase} ${SERVIDOR_MAPA}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
