import type { Metadata } from "next";
import Link from "next/link";
import { entrar } from "@/lib/acesso/acoes";
import { Campo } from "@/ui/Campo";
import { CampoSenha } from "@/ui/CampoSenha";
import { Formulario } from "@/ui/Formulario";

export const metadata: Metadata = { title: "Entrar, equipe · FROTTA" };

// Quadro E01. O login é o mesmo de /entrar; o código FRT leva à área da equipe.
export default function EntrarEquipe() {
  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <h1 className="text-2xl leading-8">Entrar na área da equipe FROTTA</h1>
        <p className="text-[13px] text-muted">Clientes, contratos, módulos e suporte.</p>
      </div>
      <Formulario acao={entrar} botao="Entrar">
        <Campo rotulo="Código de acesso" name="codigo" autoComplete="username" autoCapitalize="characters" spellCheck={false} placeholder="FRT-2057" maxLength={8} required dica="Não é o CPF nem o e-mail." />
        <CampoSenha rotulo="Senha" name="senha" autoComplete="current-password" required />
      </Formulario>
      <Link href="/recuperar" className="text-[13px] text-accent-text underline underline-offset-4">
        Esqueci o código ou a senha
      </Link>
      <p className="text-xs leading-[18px] text-muted">
        Pede o segundo fator em seguida. O acesso fica registrado na trilha de auditoria, e cinco tentativas erradas travam por 15 minutos.
      </p>
    </div>
  );
}
