function origem(url?: string): string {
  try {
    return url ? ` ${new URL(url).origin}` : "";
  } catch {
    return "";
  }
}

// CSP com nonce por requisição. Hash do script de tema não basta: o Next injeta scripts inline próprios.
export function politicaCsp(nonce: string, opts: { dev: boolean; supabaseUrl?: string }): string {
  const supabase = origem(opts.supabaseUrl);
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${supabase}`,
    "font-src 'self'",
    `connect-src 'self'${supabase}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
