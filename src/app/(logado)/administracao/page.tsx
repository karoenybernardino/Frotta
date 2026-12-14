import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Administração · FROTTA" };

export default async function Administracao() {
  await exigirPapel("administrador");
  return (
    <>
      <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Administração</h1>
      <Painel className="p-5">
        <p className="text-muted">Usuários, unidades e trilha de auditoria aparecem aqui.</p>
      </Painel>
    </>
  );
}
