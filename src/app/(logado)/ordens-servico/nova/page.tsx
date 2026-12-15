import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { FormularioOrdem } from "./FormularioOrdem";

export const metadata: Metadata = { title: "Nova ordem de serviço · FROTTA" };

export default async function NovaOrdem() {
  await exigirPapel("gestor_geral");
  const supabase = (await clienteSessao())!;
  const [veiculos, oficinas] = await Promise.all([
    // shortcut: o PostgREST devolve até 1000 linhas; trocar por busca quando a frota passar disso.
    supabase.from("veiculos_situacao").select("id, placa, marca, modelo, uo_nome, orgao_nome, ultima_leitura").order("placa").limit(1000),
    supabase.from("fornecedores").select("id, nome").eq("tipo", "oficina").eq("ativo", true).order("nome"),
  ]);
  if (veiculos.error || oficinas.error) throw new Error("Não foi possível carregar os dados da ordem.");

  return (
    <>
      <Cabecalho titulo="Nova ordem de serviço" texto="Os dados que o SIM pede. A conferência acontece enquanto você preenche.">
        <Link href="/ordens-servico" className={LINK_NORMAL}>
          Ver todas
        </Link>
      </Cabecalho>
      <FormularioOrdem
        hoje={hoje()}
        oficinas={oficinas.data}
        veiculos={veiculos.data.map((v) => ({
          id: v.id,
          rotulo: `${v.placa ?? "Sem placa"}, ${v.marca} ${v.modelo}`,
          ultimaLeitura: v.ultima_leitura,
          temDestinacao: v.uo_nome !== null,
          destinacao: `${v.orgao_nome}, ${v.uo_nome}`,
        }))}
      />
    </>
  );
}
