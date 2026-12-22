import type { Metadata } from "next";
import Link from "next/link";
import { entrar } from "@/lib/acesso/acoes";
import { Campo } from "@/ui/Campo";
import { CampoSenha } from "@/ui/CampoSenha";
import { Formulario } from "@/ui/Formulario";
import { LimparFilas } from "@/ui/LimparFilas";

export const metadata: Metadata = { title: "Entrar · FROTTA" };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const { motivo } = await searchParams;
  return (
    <div className="grid gap-5">
      <LimparFilas />
      <h1 className="text-2xl leading-8">Entrar</h1>
      {motivo === "inatividade" && (
        <p role="status" className="text-[13px] text-muted">
          Você saiu depois de 30 minutos sem uso. Entre de novo.
        </p>
      )}
      <Formulario acao={entrar} botao="Entrar">
        <Campo rotulo="Código de acesso" name="codigo" autoComplete="username" autoCapitalize="characters" spellCheck={false} placeholder="SVE-4821" maxLength={8} required dica="Não é o CPF nem o e-mail." />
        <CampoSenha rotulo="Senha" name="senha" autoComplete="current-password" required />
      </Formulario>
      <Link href="/recuperar" className="text-[13px] text-accent-text underline underline-offset-4">
        Esqueci o código ou a senha
      </Link>
      {process.env.FROTTA_DEMO === "1" && (
        <Link href="/demo" className="text-[13px] text-accent-text underline underline-offset-4">
          Ver a demonstração, sem senha
        </Link>
      )}
      <Link href="/privacidade" className="text-[13px] text-accent-text underline underline-offset-4">
        Política de privacidade
      </Link>
      <p className="text-xs leading-[18px] text-muted">
        O acesso e tudo o que for lançado ficam registrados na trilha de auditoria. Cinco tentativas erradas travam o acesso por 15 minutos.
      </p>
    </div>
  );
}
