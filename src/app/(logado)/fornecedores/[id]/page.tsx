import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { registrarAditivo, salvarContrato, salvarFornecedor } from "@/lib/frota/acoes-apoio";
import { ITENS_PRECO, precosEmTexto, situacaoVigencia, TIPOS_FORNECEDOR } from "@/lib/frota/apoio";
import { buscarLocalizacao, salvarLocalizacao } from "@/lib/frota/acoes-localizacao";
import { br } from "@/lib/frota/comum";
import { TIPOS_DOC } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { CamposFornecedor } from "../CamposFornecedor";
import { UsarLocalizacao } from "./UsarLocalizacao";

export const metadata: Metadata = { title: "Fornecedor · FROTTA" };

type Contrato = {
  id: string;
  numero: string;
  inicio: string;
  fim: string;
  precos: Record<string, string>;
  aditivos: { id: string; numero: string; fim_novo: string; justificativa: string }[];
};

export default async function Fornecedor({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("administrador", "gestor_geral", "controle_interno", "fiscal_contrato");
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = (await clienteSessao())!;
  const [fornecedor, contratos, anexos, documentos] = await Promise.all([
    supabase.from("fornecedores").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("contratos")
      .select("id, numero, inicio, fim, precos, aditivos(id, numero, fim_novo, justificativa)")
      .eq("fornecedor_id", id)
      .order("fim", { ascending: false }),
    supabase.from("anexos").select("id").eq("dono_id", id),
    supabase.from("documentos").select("id").eq("dono_id", id),
  ]);
  if (fornecedor.error || contratos.error) throw new Error("Não foi possível carregar o fornecedor.");
  const f = fornecedor.data;
  if (!f) notFound();
  const lista = contratos.data as Contrato[];
  const gestor = pessoa.papeis.includes("gestor_geral");
  const dia = hoje();
  const historico = [id, ...lista.flatMap((c) => [c.id, ...c.aditivos.map((a) => a.id)]), ...(anexos.data ?? []).map((a) => a.id), ...(documentos.data ?? []).map((d) => d.id)];

  return (
    <>
      <Cabecalho
        titulo={f.nome}
        texto={`${TIPOS_FORNECEDOR[f.tipo as keyof typeof TIPOS_FORNECEDOR]}. ${TIPOS_DOC[f.tipo_doc as "1" | "2"]} ${f.documento}.${f.ativo ? "" : " Desativado."}`}
      >
        <Link href="/fornecedores" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>

      {f.tipo === "posto" && (
        <Painel aria-labelledby="t-local" className="grid gap-4 p-5">
          <h2 id="t-local" className="text-lg">
            Localização do posto
          </h2>
          <p className="text-[13px]">
            {f.latitude === null ? "Ainda sem localização. Com ela, o sistema confere se o abastecimento foi perto do posto." : `Latitude ${f.latitude}, longitude ${f.longitude}.`}
          </p>
          <Link href="/presencas" className={LINK_NORMAL}>
            Ver presenças no posto
          </Link>
          {gestor && (
            <div className="grid gap-4 min-[900px]:grid-cols-2">
              <Formulario acao={buscarLocalizacao} botao="Buscar o endereço" variante="principal">
                <input type="hidden" name="id" value={id} />
                <Campo rotulo="Endereço do posto" name="endereco" required maxLength={200} dica="Rua, número, cidade e estado. Só o endereço do posto é consultado no OpenStreetMap." />
              </Formulario>
              <Formulario acao={salvarLocalizacao} botao="Salvar coordenadas" variante="normal">
                <input type="hidden" name="id" value={id} />
                <UsarLocalizacao />
                <Campo rotulo="Latitude" name="latitude" inputMode="decimal" required defaultValue={f.latitude ?? ""} />
                <Campo rotulo="Longitude" name="longitude" inputMode="decimal" required defaultValue={f.longitude ?? ""} />
              </Formulario>
            </div>
          )}
        </Painel>
      )}

      <Painel aria-labelledby="t-contratos" className="grid gap-4 p-5">
        <h2 id="t-contratos" className="text-lg">Contratos</h2>
        {lista.length === 0 && <p className="text-muted">Nenhum contrato.</p>}
        <ul className="grid gap-4">
          {lista.map((c) => (
            <li key={c.id} className="grid gap-2 border-t border-border pt-3 text-[13px]">
              <p className="flex flex-wrap items-center gap-x-3">
                <strong>Contrato {c.numero}</strong>
                <span>
                  {br(c.inicio)} a {br(c.fim)}
                </span>
                <Situacao {...situacaoVigencia(c.fim, dia)} />
              </p>
              <p>{precosEmTexto(c.precos)}</p>
              {c.aditivos.map((a) => (
                <p key={a.id} className="text-muted">
                  Aditivo {a.numero}: vigência até {br(a.fim_novo)}. {a.justificativa}
                </p>
              ))}
              {gestor && (
                <details>
                  <summary className="cursor-pointer" aria-label={`Registrar aditivo do contrato ${c.numero}`}>
                    Registrar aditivo
                  </summary>
                  <div className="max-w-[480px] pt-2">
                    <Formulario acao={registrarAditivo} botao="Salvar aditivo" variante="normal">
                      <input type="hidden" name="contrato_id" value={c.id} />
                      <Campo rotulo="Número do aditivo" name="numero" required maxLength={15} />
                      <Campo rotulo="Nova data de término" name="fim" type="date" required />
                      <Campo rotulo="Justificativa" name="justificativa" required minLength={15} maxLength={300} dica="A Lei 14.133 limita a prorrogação." />
                    </Formulario>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
        {gestor && (
          <details className="border-t border-border pt-3">
            <summary className="cursor-pointer font-semibold">Novo contrato</summary>
            <div className="pt-3">
              <Formulario acao={salvarContrato} botao="Salvar contrato" variante="normal" limpar>
                <input type="hidden" name="fornecedor_id" value={id} />
                <div className="grid gap-4 min-[700px]:grid-cols-3">
                  <Campo rotulo="Número do contrato" name="numero" required maxLength={15} />
                  <Campo rotulo="Vigência começa" name="inicio" type="date" required />
                  <Campo rotulo="Vigência termina" name="fim" type="date" required />
                  {Object.entries(ITENS_PRECO).map(([item, nome]) => (
                    <Campo key={item} rotulo={`Preço: ${nome}`} name={`preco_${item}`} inputMode="decimal" />
                  ))}
                </div>
                <p className="text-xs text-muted">Preencha só os preços que o contrato tem. É com eles que o sistema alerta abastecimento caro.</p>
              </Formulario>
            </div>
          </details>
        )}
      </Painel>

      {gestor && (
        <Painel aria-labelledby="t-dados" className="grid gap-4 p-5">
          <h2 id="t-dados" className="text-lg">Dados do fornecedor</h2>
          <Formulario acao={salvarFornecedor} botao="Salvar mudanças" variante="normal">
            <input type="hidden" name="id" value={id} />
            <CamposFornecedor f={f} />
            <Escolha rotulo="Situação" name="ativo" defaultValue={f.ativo ? "sim" : "nao"}>
              <option value="sim">Ativo</option>
              <option value="nao">Desativado</option>
            </Escolha>
          </Formulario>
        </Painel>
      )}

      <Anexos dono="fornecedor" donoId={id} podeEnviar={gestor} />
      <Documentos dono="fornecedor" donoId={id} podeGerar={gestor} />
      {pessoa.papeis.some((p) => p !== "fiscal_contrato") && <Historico ids={historico} />}
    </>
  );
}
