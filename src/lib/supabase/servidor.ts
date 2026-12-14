import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { opcoesCookie } from "@/lib/acesso/cookies";

// Sem as variáveis (ex.: prévias da Vercel), as funções devolvem null e o login
// se mostra indisponível.
function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && chave ? { url, chave } : null;
}

// Cliente com a sessão da pessoa (cookies HttpOnly). Sujeito ao RLS.
export async function clienteSessao() {
  const c = config();
  if (!c) return null;
  const loja = await cookies();
  return createServerClient(c.url, c.chave, {
    cookieOptions: opcoesCookie,
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) loja.set(name, value, { ...options, ...opcoesCookie });
        } catch {
          // Server Component não grava cookie; o proxy renova a sessão.
        }
      },
    },
  });
}

// service_role: ignora o RLS. Só no servidor, só no login e na troca de senha.
export function clienteServico() {
  const c = config();
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return c && chave ? createClient(c.url, chave, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}
