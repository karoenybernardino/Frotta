import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ATIVIDADE, INATIVIDADE_MS, ehCookieSupabase, opcoesCookie } from "@/lib/acesso/cookies";
import { ipDaRequisicao } from "@/lib/acesso/regras";
import { politicaCsp } from "@/lib/csp";

// CSP com nonce, renovação da sessão e saída por inatividade.
export async function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = politicaCsp(nonce, {
    dev: process.env.NODE_ENV === "development",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  });
  const seguir = () => {
    const cabecalhos = new Headers(req.headers);
    cabecalhos.set("x-nonce", nonce);
    cabecalhos.set("content-security-policy", csp);
    return NextResponse.next({ request: { headers: cabecalhos } });
  };
  let resposta = seguir();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && chave && req.cookies.getAll().some((c) => ehCookieSupabase(c.name))) {
    const supabase = createServerClient(url, chave, {
      cookieOptions: opcoesCookie,
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (lista) => {
          for (const { name, value } of lista) req.cookies.set(name, value);
          resposta = seguir();
          for (const { name, value, options } of lista) resposta.cookies.set(name, value, { ...options, ...opcoesCookie });
        },
      },
    });

    // 30 min sem uso: registra, encerra a sessão e apaga os cookies.
    const ultima = Number(req.cookies.get(COOKIE_ATIVIDADE)?.value);
    if (!(Date.now() - ultima <= INATIVIDADE_MS)) {
      try {
        await supabase.rpc("registrar_sessao", { p_acao: "sessao.inatividade", p_ip: ipDaRequisicao(req.headers) });
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Sem rede com o Supabase: os cookies saem do mesmo jeito.
      }
      // 303 transforma o POST de uma ação de servidor em GET.
      const destino = NextResponse.redirect(new URL("/entrar?motivo=inatividade", req.url), req.method === "GET" ? 307 : 303);
      for (const c of req.cookies.getAll()) {
        if (ehCookieSupabase(c.name) || c.name === COOKIE_ATIVIDADE) destino.cookies.delete(c.name);
      }
      destino.headers.set("content-security-policy", csp);
      return destino;
    }

    await supabase.auth.getClaims(); // renova o token vencido
    resposta.cookies.set(COOKIE_ATIVIDADE, String(Date.now()), opcoesCookie);
  }

  resposta.headers.set("content-security-policy", csp);
  return resposta;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|maplibre/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
      // Pré-carregamento do Next não conta como uso.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
