import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { situacaoCnh } from "@/lib/condutores/condutores";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Meu cadastro · FROTTA" };

export default async function MeuCadastro() {
  await exigirPapel("motorista");
  const { data, error } = await (await clienteSessao())!.rpc("meu_cadastro");
  if (error) throw new Error("Não foi possível carregar o cadastro.");
  const c = ((data ?? []) as { nome: string; matricula: string; cnh_categoria: string; cnh_validade: string; cursos: string[]; termo_assinado_em: string | null; hoje: string }[])[0];
  const cnh = c ? situacaoCnh(c.cnh_validade, c.hoje) : null;

  return (
    <>
      <Cabecalho titulo="Meu cadastro" texto="O que a Prefeitura guarda sobre você como motorista. O CPF e o número da CNH não aparecem aqui.">
        <Link href="/m" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="m-dados" className="grid gap-2 p-5">
        <h2 id="m-dados" className="text-lg">
          Dados
        </h2>
        {!c || !cnh ? (
          <p className="text-muted">Nenhum cadastro de motorista ligado ao seu acesso. Procure o gestor.</p>
        ) : (
          <ul className="grid gap-2">
            <li>Nome: {c.nome}</li>
            <li>Matrícula: {c.matricula}</li>
            <li>
              CNH categoria {c.cnh_categoria}, vale até {br(c.cnh_validade)}{" "}
              <Situacao nivel={cnh.nivel} texto={cnh.texto} />
            </li>
            <li>Cursos: {c.cursos.length ? c.cursos.join(", ") : "nenhum"}</li>
            <li>Termo de responsabilidade: {c.termo_assinado_em ? `assinado em ${br(c.termo_assinado_em.slice(0, 10))}` : "ainda não assinado (o gestor registra com o papel assinado)"}</li>
          </ul>
        )}
      </Painel>
    </>
  );
}
