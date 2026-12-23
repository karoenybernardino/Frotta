import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { excluirCondutor } from "@/lib/acesso/excluir";
import { dataHora } from "@/lib/auditoria/auditoria";
import { registrarTermoCondutor } from "@/lib/condutores/acoes";
import { cnhPorFinal, cpfPorMeio, CURSOS, situacaoCnh, VINCULOS } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { CampoSenha } from "@/ui/CampoSenha";
import { Documentos } from "@/ui/Documentos";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Condutor · FROTTA" };

export default async function Condutor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ documentos?: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "responsavel_transporte", "controle_interno", "guarda");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const verDocumentos = pessoa.papeis.some((p) => p === "gestor_geral" || p === "controle_interno");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = (await clienteSessao())!;
  const { data: c, error } = await supabase
    .from("condutores")
    .select("id, nome, matricula, vinculo, cpf_meio, cnh_final, cnh_categoria, primeira_habilitacao, cnh_validade, cursos, termo_assinado_em, ativo, usuario_id, unidades(nome)")
    .eq("id", id)
    .is("excluido_em", null)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar o condutor.");
  if (!c) notFound();

  // Só com o pedido explícito: cada abertura dos documentos completos fica na trilha.
  const { documentos } = await searchParams;
  type Completo = { cpf: string; rg: string; cnh_numero: string };
  let completo = null as Completo | null;
  if (documentos === "1" && verDocumentos) {
    const { data } = await supabase.rpc("ver_documentos_condutor", { p_id: id });
    completo = (data?.[0] as Completo | undefined) ?? null;
  }
  const cnh = situacaoCnh(c.cnh_validade, hoje());
  const unidade = um(c.unidades as { nome: string } | { nome: string }[] | null);

  return (
    <>
      <Cabecalho titulo={c.nome} texto={`${unidade?.nome ?? ""}, matrícula ${c.matricula}, ${VINCULOS[c.vinculo as keyof typeof VINCULOS]}.`}>
        <div className="flex flex-wrap gap-2">
          <Link href="/condutores" className={LINK_NORMAL}>
            Todos os condutores
          </Link>
          {gestor && (
            <Link href={`/condutores/${id}/editar`} className={LINK_PRINCIPAL}>
              Editar
            </Link>
          )}
        </div>
      </Cabecalho>

      <Painel aria-labelledby="t-dados" className="grid gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="t-dados" className="text-lg">
            Habilitação
          </h2>
          {c.ativo ? <Situacao nivel={cnh.nivel} texto={cnh.texto} /> : <Situacao nivel="neutro" texto="Desativado" />}
        </div>
        <dl className="grid gap-3 text-[13px] min-[700px]:grid-cols-3">
          <div>
            <dt className="text-muted">CPF</dt>
            <dd className="tabular-nums">{completo ? completo.cpf : cpfPorMeio(c.cpf_meio)}</dd>
          </div>
          <div>
            <dt className="text-muted">RG</dt>
            <dd className="tabular-nums">{completo ? completo.rg : "Protegido"}</dd>
          </div>
          <div>
            <dt className="text-muted">CNH ({c.cnh_categoria})</dt>
            <dd className="tabular-nums">{completo ? completo.cnh_numero : cnhPorFinal(c.cnh_final)}</dd>
          </div>
          <div>
            <dt className="text-muted">Primeira habilitação</dt>
            <dd>{br(c.primeira_habilitacao)}</dd>
          </div>
          <div>
            <dt className="text-muted">Validade da CNH</dt>
            <dd>{br(c.cnh_validade)}</dd>
          </div>
          <div>
            <dt className="text-muted">Cursos</dt>
            <dd>{c.cursos.map((k: string) => CURSOS[k as keyof typeof CURSOS]).join(", ") || "Nenhum"}</dd>
          </div>
        </dl>
        {verDocumentos && !completo && (
          // Link comum, sem pré-carga: cada abertura dos documentos completos fica na trilha.
          <p className="text-[13px]">
            <a href={`/condutores/${id}?documentos=1`} className="underline">
              Ver documentos completos
            </a>
            <span className="text-muted"> (a consulta fica registrada com o seu nome)</span>
          </p>
        )}
        {c.termo_assinado_em && (
          <p className="text-[13px]">
            <span className="font-semibold">Termo de responsabilidade:</span> assinado em {dataHora(c.termo_assinado_em)}.
          </p>
        )}
      </Painel>

      {gestor && !c.termo_assinado_em && (
        <Painel aria-labelledby="t-termo" className="grid gap-3 p-5">
          <h2 id="t-termo" className="text-lg">
            Registrar termo assinado
          </h2>
          <p className="text-[13px] text-muted">Anexe o termo assinado em papel (categoria “Termo de responsabilidade”) e depois registre aqui.</p>
          <Formulario acao={registrarTermoCondutor} botao="Registrar termo" variante="normal">
            <input type="hidden" name="id" value={id} />
          </Formulario>
        </Painel>
      )}

      <Documentos dono="condutor" donoId={id} podeGerar={verDocumentos} titulo="Ficha do condutor em PDF" />
      {verDocumentos && <Anexos dono="condutor" donoId={id} podeEnviar={gestor} />}
      {gestor && (
        <details>
          <summary className="cursor-pointer text-[13px] underline">Excluir condutor</summary>
          <Painel aria-label="Excluir condutor" className="mt-3 grid gap-3 p-5">
            <p className="text-[13px]">O cadastro sai das listas e o login de motorista é desligado. As viagens já feitas continuam no histórico.</p>
            <Formulario acao={excluirCondutor} botao="Excluir" variante="normal" linha>
              <input type="hidden" name="id" value={id} />
              <CampoSenha rotulo="Sua senha" name="senha" autoComplete="current-password" required />
            </Formulario>
          </Painel>
        </details>
      )}
      <Historico ids={[id]} />
    </>
  );
}
