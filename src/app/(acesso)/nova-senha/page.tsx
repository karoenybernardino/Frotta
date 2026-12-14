import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { trocarSenha } from "@/lib/acesso/acoes";
import { proximaTela } from "@/lib/acesso/regras";
import { exigirPessoa } from "@/lib/acesso/sessao";
import { CampoSenha } from "@/ui/CampoSenha";
import { Formulario } from "@/ui/Formulario";

export const metadata: Metadata = { title: "Nova senha · FROTTA" };

export default async function NovaSenha() {
  const tela = proximaTela(await exigirPessoa());
  if (tela !== "/nova-senha") redirect(tela);
  return (
    <div className="grid gap-5">
      <h1 className="text-2xl leading-8">Crie sua senha</h1>
      <p className="text-[13px] text-muted">A senha atual é provisória. Use pelo menos 10 caracteres, com letra maiúscula, letra minúscula e número. Não repita senhas de outros sites.</p>
      <Formulario acao={trocarSenha} botao="Salvar senha">
        <CampoSenha rotulo="Senha nova" name="senha" autoComplete="new-password" required />
        <CampoSenha rotulo="Repita a senha" name="confirmacao" autoComplete="new-password" required />
      </Formulario>
    </div>
  );
}
