import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { ImportarCartao } from "./ImportarCartao";

export const metadata: Metadata = { title: "Importar do cartão · FROTTA" };

export default async function Importar() {
  await exigirPapel("gestor_geral");
  const supabase = (await clienteSessao())!;
  const { data } = await supabase.from("fornecedores").select("id, nome").eq("tipo", "administradora").order("nome");
  const administradoras = data ?? [];
  return (
    <>
      <Cabecalho titulo="Importar do cartão" texto="O arquivo da administradora entra com as mesmas travas do lançamento. Linha que trava fica de fora, o resto entra.">
        <Link href="/abastecimentos" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      {administradoras.length ? (
        <ImportarCartao administradoras={administradoras} />
      ) : (
        <Painel aria-label="Sem administradora" className="max-w-[640px] p-5">
          <p>
            Cadastre a administradora do cartão em <Link href="/fornecedores" className="underline">Fornecedores</Link> (tipo Administradora) antes de importar.
          </p>
        </Painel>
      )}
    </>
  );
}
