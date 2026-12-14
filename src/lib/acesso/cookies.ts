// Usado também pelo proxy, por isso sem "server-only".
export const COOKIE_ATIVIDADE = "frotta_atividade";
export const INATIVIDADE_MS = 30 * 60 * 1000;
export const opcoesCookie = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;
export const ehCookieSupabase = (nome: string) => /^sb-.+-auth-token/.test(nome);
