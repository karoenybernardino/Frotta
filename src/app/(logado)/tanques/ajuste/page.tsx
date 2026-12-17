import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { ajustarTanque } from "@/lib/tanques/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Ajuste de estoque · FROTTA" };

export default async function Ajuste() {
  await exigirPapel("gestor_geral");
  const { data, error } = await (await clienteSessao())!.rpc("saldos_tanques");
  if (error) throw new Error("Não foi possível carregar os tanques.");
  const tanques = (data ?? []) as { id: string; nome: string; saldo: number; ativo: boolean }[];

  return (
    <>
      <Cabecalho titulo="Ajuste de estoque" texto="Corrige o saldo quando a medição real do tanque não bate com o sistema. Só o gestor geral faz, sempre com justificativa.">
        <Link href="/tanques" className={LINK_NORMAL}>
          Ver tanques
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          A medição
        </h2>
        <Formulario acao={ajustarTanque} botao="Ajustar saldo" variante="destaque">
          <Escolha rotulo="Tanque" name="tanque" required>
            <option value="">Escolha</option>
            {tanques.filter((t) => t.ativo).map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome} (sistema: {Number(t.saldo).toLocaleString("pt-BR")} L)
              </option>
            ))}
          </Escolha>
          <Campo rotulo="Medição real (L)" name="medicao" inputMode="decimal" required dica="Diferença acima de 2%: o ajuste é feito e o controle interno vê a marca." />
          <Campo rotulo="Justificativa" name="justificativa" required minLength={20} maxLength={300} dica="Evaporação, erro de leitura, perda. Mínimo de 20 letras." />
        </Formulario>
      </Painel>
    </>
  );
}
