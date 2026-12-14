import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Recuperar acesso · FROTTA" };

// Sem provedor de e-mail (docs/fases/etapa-2b-login.md): quem recupera é o administrador.
export default function Recuperar() {
  return (
    <div className="grid gap-5">
      <h1 className="text-2xl leading-8">Esqueci o código ou a senha</h1>
      <p>Fale com o administrador do sistema na sua entidade. Ele informa o seu código de acesso e gera uma senha provisória.</p>
      <p className="text-[13px] text-muted">No primeiro acesso com a senha provisória, você cria uma senha só sua.</p>
      <Link href="/entrar" className="text-accent-text underline underline-offset-4">
        Voltar para entrar
      </Link>
    </div>
  );
}
