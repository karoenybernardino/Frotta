// Cria o primeiro administrador da equipe FROTTA. Só funciona enquanto não há nenhum.
// Uso: node --env-file=.env.local scripts/primeiro-admin-equipe.mts "Nome da pessoa"
// Mostra o código e a senha provisória uma vez, só no terminal.
import { createClient } from "@supabase/supabase-js";
import { gerarSenha } from "../src/lib/cadastro/regras.ts";

const nome = process.argv[2]?.trim() ?? "";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (nome.length < 2 || !url || !chave) {
  console.error('Uso: node --env-file=.env.local scripts/primeiro-admin-equipe.mts "Nome"');
  console.error("Precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.");
  process.exit(1);
}

const banco = createClient(url, chave, { auth: { persistSession: false } });
const senha = gerarSenha();
const conta = await banco.auth.admin.createUser({ email: `${crypto.randomUUID()}@login.frotta.invalid`, password: senha, email_confirm: true });
if (conta.error) {
  console.error("Não foi possível criar a conta:", conta.error.message);
  process.exit(1);
}
const { data: codigo, error } = await banco.rpc("criar_primeiro_admin_equipe", { p_id: conta.data.user.id, p_nome: nome });
if (error) {
  await banco.auth.admin.deleteUser(conta.data.user.id);
  console.error("Não foi possível criar:", error.message);
  process.exit(1);
}
console.log(`Código de acesso: ${codigo}\nSenha provisória: ${senha}\nEntre em /equipe/entrar. A senha não aparece de novo.`);
