import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { registrarEntrada } from "@/lib/tanques/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Entrada por compra · FROTTA" };

export default async function Entrada() {
  await exigirPapel("gestor_geral");
  const supabase = (await clienteSessao())!;
  const [tanques, fornecedores] = await Promise.all([
    supabase.from("tanques").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("fornecedores").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (tanques.error || fornecedores.error) throw new Error("Não foi possível carregar as listas.");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Entrada por compra" texto="Combustível que chegou ao tanque da Prefeitura. A nota fiscal e o empenho ficam ligados à entrada.">
        <Link href="/tanques" className={LINK_NORMAL}>
          Ver tanques
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          A compra
        </h2>
        <Formulario acao={registrarEntrada} botao="Registrar entrada" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Tanque" name="tanque" required>
              <option value="">Escolha</option>
              {tanques.data.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Data da entrega" name="data" type="date" max={dia} defaultValue={dia} required />
            <Escolha rotulo="Fornecedor" name="fornecedor" required>
              <option value="">Escolha</option>
              {fornecedores.data.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Litros" name="litros" inputMode="decimal" required />
            <Campo rotulo="Preço por litro (R$)" name="preco" inputMode="decimal" required />
            <Campo rotulo="Nota fiscal" name="nota" required maxLength={30} />
            <Campo rotulo="Empenho (opcional)" name="empenho" maxLength={20} />
          </div>
        </Formulario>
      </Painel>
    </>
  );
}
