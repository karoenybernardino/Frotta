import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { criarUsuario } from "@/lib/cadastro/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposPerfil } from "../CamposPerfil";

export const metadata: Metadata = { title: "Novo usuário · FROTTA" };

export default async function NovoUsuario() {
  await exigirPapel("administrador");
  const { data, error } = await (await clienteSessao())!.from("unidades").select("id, nome").eq("ativa", true).order("nome");
  if (error) throw new Error("Não foi possível carregar as unidades.");
  return (
    <>
      <header className="grid gap-1">
        <Link href="/administracao/usuarios" className="justify-self-start text-[13px] text-muted underline underline-offset-4">
          Voltar para usuários
        </Link>
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Novo usuário</h1>
        <p className="text-muted">
          O sistema cria o código de acesso e uma senha provisória, que a pessoa troca no primeiro acesso.
        </p>
      </header>
      <Painel className="max-w-[560px] p-5">
        <Formulario acao={criarUsuario} botao="Criar usuário" limpar>
          <Campo rotulo="Nome" name="nome" required autoComplete="off" />
          <Campo rotulo="CPF" name="cpf" required inputMode="numeric" autoComplete="off" />
          <CamposPerfil unidades={data} />
        </Formulario>
      </Painel>
    </>
  );
}
