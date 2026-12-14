import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Administração · FROTTA" };

const TELAS = [
  ["/administracao/usuarios", "Usuários e perfis", "Quem acessa e o que cada perfil pode fazer."],
  ["/administracao/unidades", "Unidades", "Secretarias, setores e garagens."],
] as const;

export default async function Administracao() {
  await exigirPapel("administrador");
  return (
    <>
      <header className="grid gap-1">
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Administração</h1>
        <p className="text-muted">Configurações da entidade. Só o administrador vê esta tela.</p>
      </header>
      <ul className="grid gap-4 min-[700px]:grid-cols-2">
        {TELAS.map(([href, nome, texto]) => (
          <li key={href}>
            <Link href={href} className="grid h-full gap-1 rounded-[14px] border border-border bg-surface p-5 hover:border-border-forte">
              <strong className="text-base">{nome}</strong>
              <span className="text-[13px] leading-5 text-muted">{texto}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Painel className="p-5">
        <p className="text-muted">Dados da entidade, regras e alertas, LGPD e exportação chegam nas próximas etapas.</p>
      </Painel>
    </>
  );
}
