import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { br, um } from "@/lib/frota/comum";
import { MEDIDORES } from "@/lib/frota/veiculo";
import { COMBUSTIVEIS, FINALIDADES, MOTIVOS_BAIXA, SITUACOES, TIPOS_DOC, TIPOS_VEICULO, VINCULACOES } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Documentos } from "@/ui/Documentos";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Veículo · FROTTA" };

const ABAS = {
  crlv: "Dados CRLV",
  patrimonio: "Patrimônio",
  destinacao: "Destinação",
  abastecimentos: "Abastecimentos",
  manutencoes: "Manutenções",
  documentos: "Documentos e fotos",
  historico: "Histórico",
} as const;
type Aba = keyof typeof ABAS;

function Ficha({ titulo, itens }: { titulo: string; itens: [string, string | number | null][] }) {
  return (
    <Painel aria-label={titulo} className="p-5">
      <dl className="grid gap-x-6 gap-y-3 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-4">
        {itens.map(([rotulo, valor]) => (
          <div key={rotulo} className="min-w-0">
            <dt className="text-xs font-semibold text-muted">{rotulo}</dt>
            <dd className="break-words tabular-nums">{valor || "Não informado"}</dd>
          </div>
        ))}
      </dl>
    </Painel>
  );
}

type Destinacao = {
  id: string;
  data_inclusao: string;
  odometro: number;
  finalidade: string;
  exercicio: number;
  unidades_orcamentarias: { codigo: string; nome: string; orgaos: { codigo: string; nome: string } };
  baixas: { data: string; motivo: string; odometro: number }[];
};

export default async function Veiculo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const pedida = (await searchParams).aba ?? "";
  const aba: Aba = Object.hasOwn(ABAS, pedida) ? (pedida as Aba) : "crlv";
  const supabase = (await clienteSessao())!;
  const [veiculo, situacao] = await Promise.all([
    supabase.from("veiculos").select("*").eq("id", id).maybeSingle(),
    supabase.from("veiculos_situacao").select("situacao, uo_nome, ultima_leitura").eq("id", id).maybeSingle(),
  ]);
  if (veiculo.error || situacao.error) throw new Error("Não foi possível carregar o veículo.");
  const v = veiculo.data;
  if (!v) notFound();
  const gestor = pessoa.papeis.includes("gestor_geral");
  const s = situacao.data;

  return (
    <>
      <Cabecalho
        titulo={`${v.marca} ${v.modelo}`}
        texto={`${v.placa ?? "Sem placa"} · ${s?.situacao ? SITUACOES[s.situacao as keyof typeof SITUACOES] : "Sem destinação"}${s?.uo_nome ? ` · ${s.uo_nome}` : ""}`}
      >
        <Link href="/veiculos" className={LINK_NORMAL}>
          Voltar
        </Link>
        {gestor && (
          <Link href={`/veiculos/${id}/editar`} className={LINK_PRINCIPAL}>
            Editar
          </Link>
        )}
      </Cabecalho>

      <nav aria-label="Partes da ficha" className="flex flex-wrap gap-2">
        {(Object.keys(ABAS) as Aba[]).map((a) => (
          <Link key={a} href={`/veiculos/${id}?aba=${a}`} aria-current={a === aba ? "page" : undefined} className={`${LINK_NORMAL} aria-[current=page]:bg-surface-2`}>
            {ABAS[a]}
          </Link>
        ))}
      </nav>

      {aba === "crlv" && (
        <Ficha
          titulo={ABAS.crlv}
          itens={[
            ["RENAVAM", v.renavam ?? "Sem RENAVAM (máquina)"],
            ["Placa", v.placa],
            ["Chassi", v.chassi],
            ["Cor", v.cor],
            ["Ano de fabricação e do modelo", `${v.ano_fabricacao} / ${v.ano_modelo}`],
            ["Combustível", COMBUSTIVEIS[v.combustivel as keyof typeof COMBUSTIVEIS]],
            ["Tipo", TIPOS_VEICULO[v.tipo_veiculo as keyof typeof TIPOS_VEICULO]],
            ["Vínculo", VINCULACOES[v.vinculacao as keyof typeof VINCULACOES]],
            ["Proprietário", v.nome_proprietario],
            [TIPOS_DOC[v.tipo_doc_proprietario as "1" | "2"], v.doc_proprietario],
            ["Emplacamento", [v.cidade_emplacamento, v.uf_emplacamento].filter(Boolean).join(" / ")],
            ["Medidor", MEDIDORES[v.medidor as keyof typeof MEDIDORES]],
            ["Última leitura (km)", (s?.ultima_leitura ?? v.odometro).toLocaleString("pt-BR")],
            ["Tanque (litros)", v.capacidade_tanque],
            ["Lugares", v.lugares],
            ["Entrou na frota", br(v.data_entrada)],
            ["No SIM", v.ja_no_sim ? "Já enviado ao TCE-CE" : "Ainda não enviado"],
          ]}
        />
      )}
      {aba === "patrimonio" && (
        <Ficha
          titulo={ABAS.patrimonio}
          itens={[
            ["Tombo", v.tombo],
            ["Adesivado", v.adesivado ? "Sim" : "Não"],
            ["Forma de aquisição", v.forma_aquisicao],
            ["Data de aquisição", v.data_aquisicao && br(v.data_aquisicao)],
            ["Nota fiscal", v.nota_fiscal],
            ["Valor de aquisição", v.valor_aquisicao && Number(v.valor_aquisicao).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })],
            ["Valor de mercado", v.valor_mercado && Number(v.valor_mercado).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })],
          ]}
        />
      )}
      {aba === "destinacao" && <LinhaDoTempo id={id} />}
      {aba === "abastecimentos" && (
        <Painel className="p-5">
          <p className="text-muted">Ainda não há lançamentos de {ABAS[aba].toLowerCase()}.</p>
        </Painel>
      )}
      {aba === "manutencoes" && <Manutencoes id={id} />}
      {aba === "documentos" && (
        <>
          <Anexos dono="veiculo" donoId={id} podeEnviar={gestor} />
          <Documentos dono="veiculo" donoId={id} podeGerar={gestor} />
        </>
      )}
      {aba === "historico" && <HistoricoDoVeiculo id={id} />}
    </>
  );
}

async function LinhaDoTempo({ id }: { id: string }) {
  const { data, error } = await (await clienteSessao())!
    .from("destinacoes")
    .select("id, data_inclusao, odometro, finalidade, exercicio, unidades_orcamentarias(codigo, nome, orgaos(codigo, nome)), baixas(data, motivo, odometro)")
    .eq("veiculo_id", id)
    .order("exercicio", { ascending: false })
    .order("data_inclusao", { ascending: false });
  if (error) throw new Error("Não foi possível carregar as destinações.");
  const lista = data as unknown as Destinacao[];
  return (
    <Painel aria-label="Destinações" className="p-5">
      {lista.length === 0 ? (
        <p className="text-muted">Nenhuma destinação.</p>
      ) : (
        <ul className="grid gap-3">
          {lista.map((d) => (
            <li key={d.id} className="border-t border-border pt-3 text-[13px] first:border-0 first:pt-0">
              <strong>
                {d.exercicio} · {d.unidades_orcamentarias.orgaos.codigo}.{d.unidades_orcamentarias.codigo} {d.unidades_orcamentarias.nome}
              </strong>
              <p>
                Desde {br(d.data_inclusao)}, {FINALIDADES[d.finalidade as keyof typeof FINALIDADES]}, {d.odometro.toLocaleString("pt-BR")} km.
              </p>
              {um(d.baixas) && (
                <p className="text-muted">
                  Baixa em {br(um(d.baixas)!.data)}: {MOTIVOS_BAIXA[um(d.baixas)!.motivo as keyof typeof MOTIVOS_BAIXA]},{" "}
                  {um(d.baixas)!.odometro.toLocaleString("pt-BR")} km.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}

async function HistoricoDoVeiculo({ id }: { id: string }) {
  const supabase = (await clienteSessao())!;
  const [destinacoes, baixas, anexos, documentos] = await Promise.all([
    supabase.from("destinacoes").select("id").eq("veiculo_id", id),
    supabase.from("baixas").select("id").eq("veiculo_id", id),
    supabase.from("anexos").select("id").eq("dono_id", id),
    supabase.from("documentos").select("id").eq("dono_id", id),
  ]);
  const ids = [destinacoes, baixas, anexos, documentos].flatMap((r) => (r.data ?? []).map((x) => x.id));
  return <Historico ids={[id, ...ids]} />;
}

type LinhaOrdem = {
  os_id: string; data: string; odometro: number; valor_total: string; descricao: string;
  ordens_servico: { numero: string; situacao: string } | { numero: string; situacao: string }[];
};

async function Manutencoes({ id }: { id: string }) {
  const { data, error } = await (await clienteSessao())!
    .from("os_veiculos")
    .select("os_id, data, odometro, valor_total::text, descricao, ordens_servico(numero, situacao)")
    .eq("veiculo_id", id)
    .is("cancelado_em", null)
    .order("data", { ascending: false })
    .limit(50);
  if (error) throw new Error("Não foi possível carregar as manutenções.");
  const lista = data as unknown as LinhaOrdem[];
  return (
    <Painel aria-label="Manutenções" className="p-5">
      {lista.length === 0 ? (
        <p className="text-muted">Nenhuma ordem de serviço para este veículo.</p>
      ) : (
        <ul className="grid gap-2 text-[13px]">
          {lista.map((l) => {
            const o = um(l.ordens_servico)!;
            return (
              <li key={l.os_id}>
                <Link href={`/ordens-servico/${l.os_id}`} className="underline">
                  Ordem {o.numero}
                </Link>{" "}
                · {br(l.data)} · {l.odometro.toLocaleString("pt-BR")} km · R$ {l.valor_total.replace(".", ",")} · {o.situacao === "concluida" ? "concluída" : "aberta"} · {l.descricao}
              </li>
            );
          })}
        </ul>
      )}
    </Painel>
  );
}
