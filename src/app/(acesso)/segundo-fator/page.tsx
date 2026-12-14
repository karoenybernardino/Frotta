import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sair } from "@/lib/acesso/acoes";
import { proximaTela } from "@/lib/acesso/regras";
import { exigirPessoa } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Fator } from "./Fator";

export const metadata: Metadata = { title: "Confirmar acesso · FROTTA" };

export default async function SegundoFator() {
  const tela = proximaTela(await exigirPessoa());
  if (tela !== "/segundo-fator") redirect(tela);
  const { data } = await (await clienteSessao())!.auth.mfa.listFactors();
  return (
    <div className="grid gap-5">
      <h1 className="text-2xl leading-8">Confirme que é você</h1>
      <Fator fator={data?.totp[0]?.id} />
      <form action={sair}>
        <button type="submit" className="min-h-6 cursor-pointer text-[13px] text-muted underline underline-offset-4">
          Sair e entrar com outro código
        </button>
      </form>
    </div>
  );
}
