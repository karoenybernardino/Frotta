// Cria a prefeitura fictícia do modo demonstração (decisão 0012). Rodar de novo não duplica.
// Uso: node --env-file=.env.local scripts/criar-demonstracao.mts
// Só em banco de teste, sem nenhum dado real.
import { createClient } from "@supabase/supabase-js";
import { semear } from "../src/lib/demo/semear.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error("Precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.");
  process.exit(1);
}

try {
  const criou = await semear(createClient(url, chave, { auth: { persistSession: false } }));
  console.log(criou ? "Prefeitura de demonstração criada." : "A prefeitura de demonstração já existe.");
} catch (e) {
  console.error("Não foi possível criar:", e instanceof Error ? e.message : e);
  process.exit(1);
}
