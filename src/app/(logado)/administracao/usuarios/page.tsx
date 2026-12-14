import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { PAPEIS, type Papel } from "@/lib/cadastro/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Usuários e perfis · FROTTA" };

export default async function Usuarios() {
  await exigirPapel("administrador");
  const supabase = (await clienteSessao())!;
  const [usuarios, vinculos, unidades, fatores] = await Promise.all([
    supabase.from("usuarios").select("id, nome, codigo_acesso, ativo").order("nome"),
    supabase.from("vinculos").select("usuario_id, papel, unidade_id").eq("ativo", true),
    supabase.from("unidades").select("id, nome"),
    supabase.rpc("usuarios_com_fator"),
  ]);
  if (usuarios.error || vinculos.error || unidades.error) throw new Error("Não foi possível carregar os usuários.");

  const nomeUnidade = new Map(unidades.data.map((u) => [u.id, u.nome]));
  const vinculo = new Map(vinculos.data.map((v) => [v.usuario_id, v]));
  const comFator = new Set<string>(fatores.data ?? []);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Usuários e perfis</h1>
          <p className="text-muted">Quem entra no sistema e o que cada um pode fazer.</p>
        </div>
        <Link href="/administracao/usuarios/novo" className="inline-flex min-h-10 items-center rounded-[10px] border border-accent bg-accent px-4 text-[13px] font-medium text-accent-contraste hover:bg-accent-hover">
          Novo usuário
        </Link>
      </header>
      <Painel aria-label="Lista de usuários">
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de usuários">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Código de acesso</th>
                <th scope="col">Perfil</th>
                <th scope="col">Unidade</th>
                <th scope="col">Segundo fator</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.data.map((u) => {
                const v = vinculo.get(u.id);
                return (
                  <tr key={u.id}>
                    <td>
                      <Link href={`/administracao/usuarios/${u.id}`} className="font-medium underline underline-offset-4">
                        {u.nome}
                      </Link>
                    </td>
                    <td className="tabular-nums whitespace-nowrap">{u.codigo_acesso}</td>
                    <td>{v ? PAPEIS[v.papel as Papel] : "Sem perfil"}</td>
                    <td>{v?.unidade_id ? nomeUnidade.get(v.unidade_id) : "Todas"}</td>
                    <td>{comFator.has(u.id) ? "Ligado" : "Não ligado"}</td>
                    <td>{u.ativo ? "Ativo" : "Desativado"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Painel>
    </>
  );
}
