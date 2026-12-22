import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { PAPEIS, esquemaId, type Papel } from "@/lib/cadastro/regras";
import { criarAdminCliente, mudarSituacaoCliente, salvarCliente, confirmarEscolar, salvarModulos } from "@/lib/equipe/acoes";
import { CONFIRMACOES_ESCOLAR, MODULOS, SITUACOES, TIPOS_ENTIDADE, pode, type Modulo, type PapelEquipe, type Situacao } from "@/lib/equipe/regras";
import { buscarRegistros } from "@/lib/equipe/registros";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposCliente, CamposModulos, type DadosCliente } from "../CamposCliente";
import { NovoAcesso } from "./NovoAcesso";

export const metadata: Metadata = { title: "Cliente · FROTTA" };

const ABAS = { dados: "Dados e contrato", acesso: "Acesso e usuários", modulos: "Módulos", historico: "Histórico" } as const;
type Aba = keyof typeof ABAS;

type Entidade = { id: string; nome: string; cnpj: string; tipo: "P" | "C"; sigla: string; situacao: Situacao; municipio_codigo: string };
type Props = { entidade: Entidade; papel: PapelEquipe; ve: boolean };

export default async function Cliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const pessoa = await exigirEquipe();
  const dados = esquemaId.safeParse(await params);
  if (!dados.success) notFound();
  const { id } = dados.data;
  const busca = await searchParams;
  const aba: Aba = busca.aba && Object.hasOwn(ABAS, busca.aba) ? (busca.aba as Aba) : "dados";

  const supabase = (await clienteSessao())!;
  const { data } = await supabase.from("entidades").select("id, nome, cnpj, tipo, sigla, situacao, municipio_codigo").eq("id", id).maybeSingle();
  if (!data) notFound();
  const entidade = data as Entidade;
  const props = { entidade, papel: pessoa.papelEquipe, ve: pessoa.veClientes };

  return (
    <>
      <Cabecalho titulo={entidade.nome} texto={`${TIPOS_ENTIDADE[entidade.tipo]} · ${SITUACOES[entidade.situacao]}`}>
        <Link href="/equipe/clientes" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <nav aria-label="Partes da ficha" className="flex flex-wrap gap-2">
        {Object.entries(ABAS).map(([k, nome]) => (
          <Link key={k} href={`/equipe/clientes/${id}?aba=${k}`} aria-current={k === aba ? "page" : undefined} className={`${LINK_NORMAL} ${k === aba ? "bg-surface-2" : ""}`}>
            {nome}
          </Link>
        ))}
      </nav>
      {aba === "dados" && <Dados {...props} />}
      {aba === "acesso" && <Acesso {...props} abrir={busca.ver === "1"} />}
      {aba === "modulos" && <Modulos {...props} />}
      {aba === "historico" && <Historico {...props} />}
    </>
  );
}

function Lista({ pares }: { pares: [string, string | undefined][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 min-[700px]:grid-cols-3">
      {pares.map(([nome, valor]) => (
        <div key={nome}>
          <dt className="text-xs text-muted">{nome}</dt>
          <dd>{valor || "Não informado"}</dd>
        </div>
      ))}
    </dl>
  );
}

const dia = (iso: string | undefined) => iso?.split("-").reverse().join("/");

async function Dados({ entidade, papel }: Props) {
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase
    .from("entidade_contratos")
    .select("numero, processo, inicio, fim, valor_mensal, gestor, fiscal, endereco, telefone, habitantes")
    .eq("entidade_id", entidade.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar o contrato.");
  const c: DadosCliente = { nome: entidade.nome, cnpj: entidade.cnpj };
  for (const [k, v] of Object.entries(data ?? {})) c[k as keyof DadosCliente] = v === null ? "" : String(v);
  if (c.valor_mensal) c.valor_mensal = Number(c.valor_mensal).toFixed(2).replace(".", ",");

  return (
    <Painel aria-label="Dados e contrato" className="grid gap-5 p-5">
      <Lista pares={[["Código do município no TCE-CE", entidade.municipio_codigo], ["Sigla", entidade.sigla], ["Tipo", TIPOS_ENTIDADE[entidade.tipo]]]} />
      {pode(papel, "clientes") ? (
        <Formulario acao={salvarCliente} botao="Salvar dados e contrato">
          <input type="hidden" name="id" value={entidade.id} />
          <CamposCliente d={c} key={JSON.stringify(c)} />
        </Formulario>
      ) : (
        <Lista
          pares={[
            ["CNPJ", c.cnpj],
            ["Gestor", c.gestor],
            ["Fiscal do contrato", c.fiscal],
            ["Endereço", c.endereco],
            ["Telefone", c.telefone],
            ["Contrato", c.numero],
            ["Licitação ou dispensa", c.processo],
            ["Vigência", c.inicio && `${dia(c.inicio)} a ${dia(c.fim)}`],
            ["Valor por mês", c.valor_mensal && `R$ ${c.valor_mensal}`],
          ]}
        />
      )}
    </Painel>
  );
}

// O que dá para fazer com a situação atual, conforme o papel.
function proximaSituacao(situacao: Situacao, papel: PapelEquipe) {
  if (situacao === "implantacao") return pode(papel, "clientes") ? ({ valor: "ativa", botao: "Ativar cliente" } as const) : null;
  if (!pode(papel, "suspender")) return null;
  return situacao === "ativa" ? ({ valor: "suspensa", botao: "Suspender acesso" } as const) : ({ valor: "ativa", botao: "Reativar acesso" } as const);
}

async function Acesso({ entidade, papel, ve, abrir }: Props & { abrir: boolean }) {
  const supabase = (await clienteSessao())!;
  const [admins, autorizacao] = await Promise.all([
    ve ? supabase.rpc("administradores_do_cliente", { p_entidade: entidade.id }) : null,
    supabase
      .from("autorizacoes_suporte")
      .select("motivo, expira_em")
      .eq("entidade_id", entidade.id)
      .is("encerrada_em", null)
      .gt("expira_em", new Date().toISOString())
      .order("expira_em", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (admins?.error || autorizacao.error) throw new Error("Não foi possível carregar o acesso.");
  const lista = (admins?.data ?? []) as { id: string; nome: string; codigo_acesso: string; ativo: boolean; com_fator: boolean }[];
  const proxima = proximaSituacao(entidade.situacao, papel);
  const liberado = ve ? autorizacao.data : null;

  return (
    <div className="grid items-start gap-4 min-[900px]:grid-cols-2">
      <Painel aria-labelledby="t-situacao" className="grid gap-3 p-5">
        <h2 id="t-situacao" className="text-lg">Situação</h2>
        <p>{entidade.situacao === "suspensa" ? "Acesso suspenso: ninguém desta entidade entra." : `${SITUACOES[entidade.situacao]}. Acesso liberado.`}</p>
        {proxima && (
          <Formulario acao={mudarSituacaoCliente} botao={proxima.botao} variante="normal" limpar>
            <input type="hidden" name="id" value={entidade.id} />
            <input type="hidden" name="situacao" value={proxima.valor} />
            <Campo rotulo="Motivo" name="motivo" required maxLength={500} />
          </Formulario>
        )}
      </Painel>

      {admins && (
        <Painel aria-labelledby="t-admins" className="grid gap-3 p-5">
          <h2 id="t-admins" className="text-lg">Administradores</h2>
          {lista.map((a) => (
            <div key={a.id} className="grid gap-2 border-b border-border pb-3">
              <p>
                <strong>{a.nome}</strong> · <span className="tabular-nums">{a.codigo_acesso}</span>
                <span className="block text-xs text-muted">
                  {a.ativo ? "Ativo" : "Desativado"} · Segundo fator {a.com_fator ? "ligado" : "não ligado"}
                </span>
              </p>
              {a.ativo && pode(papel, "clientes") && (
                <details>
                  <summary className="min-h-6 cursor-pointer text-[13px] underline underline-offset-4">Novo acesso para {a.nome}</summary>
                  <div className="pt-3">
                    <NovoAcesso id={a.id} podeZerarFator={papel === "administrador"} />
                  </div>
                </details>
              )}
            </div>
          ))}
          {!lista.some((a) => a.ativo) && pode(papel, "clientes") && (
            <Formulario acao={criarAdminCliente} botao="Criar administrador" limpar>
              <input type="hidden" name="id" value={entidade.id} />
              <Campo rotulo="Nome do administrador" name="nome" required maxLength={200} />
            </Formulario>
          )}
          <p className="text-xs text-muted">Os outros usuários quem cadastra é o administrador do cliente.</p>
        </Painel>
      )}

      <Painel aria-labelledby="t-suporte" className="grid gap-3 p-5 min-[900px]:col-span-2">
        <h2 id="t-suporte" className="text-lg">Acesso ao ambiente</h2>
        {!ve ? (
          <p className="text-muted">Você não está marcado para ver dados de clientes. Quem marca é o administrador da equipe, em Nossa equipe.</p>
        ) : !liberado ? (
          <p className="text-muted">
            Sem autorização. Os dados desta entidade só aparecem quando o administrador dela autoriza, em Administração, Autorização de suporte.
          </p>
        ) : (
          <>
            <p>
              <strong className="text-sucesso">Autorizado até {dataHora(liberado.expira_em)}.</strong> Motivo: {liberado.motivo}
            </p>
            {abrir ? (
              <DadosLiberados entidade={entidade.id} />
            ) : (
              <Link href={`/equipe/clientes/${entidade.id}?aba=acesso&ver=1`} prefetch={false} className={`${LINK_NORMAL} justify-self-start`}>
                Ver dados liberados (fica registrado)
              </Link>
            )}
          </>
        )}
      </Painel>
    </div>
  );
}

async function DadosLiberados({ entidade }: { entidade: string }) {
  const supabase = (await clienteSessao())!;
  // Registra antes de mostrar; sem registro, não mostra.
  if ((await supabase.rpc("registrar_acesso_suporte", { p_entidade: entidade })).error) {
    return (
      <p role="alert" className="font-semibold text-erro">
        Não foi possível abrir: a autorização pode ter acabado.
      </p>
    );
  }
  // shortcut: até 200 usuários na tela; acima disso, paginar.
  const [usuarios, vinculos, unidades] = await Promise.all([
    supabase.from("usuarios").select("id, nome, codigo_acesso, ativo").eq("entidade_id", entidade).order("nome").limit(200),
    supabase.from("vinculos").select("usuario_id, papel, unidade_id").eq("entidade_id", entidade).eq("ativo", true),
    supabase.from("unidades").select("id, nome").eq("entidade_id", entidade).order("nome"),
  ]);
  if (usuarios.error || vinculos.error || unidades.error) throw new Error("Não foi possível carregar os dados liberados.");
  const unidade = new Map(unidades.data.map((u) => [u.id, u.nome]));
  const vinculo = new Map(vinculos.data.map((v) => [v.usuario_id, v]));
  return (
    <>
      <p className="text-[13px] text-muted">Unidades: {unidades.data.map((u) => u.nome).join(", ") || "nenhuma"}.</p>
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Usuários do cliente">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              <th scope="col">Código de acesso</th>
              <th scope="col">Perfil</th>
              <th scope="col">Unidade</th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.data.map((u) => {
              const v = vinculo.get(u.id);
              return (
                <tr key={u.id}>
                  <td>{u.nome}</td>
                  <td className="tabular-nums whitespace-nowrap">{u.codigo_acesso}</td>
                  <td>{v ? PAPEIS[v.papel as Papel] : "Sem perfil"}</td>
                  <td>{v?.unidade_id ? unidade.get(v.unidade_id) : "Todas"}</td>
                  <td>{u.ativo ? "Ativo" : "Desativado"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

async function Modulos({ entidade, papel }: Props) {
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase.from("entidade_modulos").select("modulo").eq("entidade_id", entidade.id).eq("ativo", true);
  if (error) throw new Error("Não foi possível carregar os módulos.");
  const ligados = data.map((m) => m.modulo as Modulo);
  const [confirmacoes, equipe] = await Promise.all([
    supabase.from("confirmacoes_escolar").select("confirmado_por, confirmado_em").eq("entidade_id", entidade.id).order("confirmado_em", { ascending: false }).limit(1),
    supabase.from("equipe").select("usuario_id, nome"),
  ]);
  if (confirmacoes.error || equipe.error) throw new Error("Não foi possível carregar as confirmações.");
  const confirmado = confirmacoes.data[0];
  return (
    <Painel aria-label="Módulos" className="grid gap-4 p-5">
      <p className="text-[13px] text-muted">
        A base (Início, Frota, SIM e relatórios, Fornecedores, Administração) fica sempre ligada. Módulo desligado não aceita lançamento novo; o que já
        foi lançado continua guardado.
      </p>
      {pode(papel, "modulos") ? (
        <Formulario acao={salvarModulos} botao="Salvar módulos">
          <input type="hidden" name="id" value={entidade.id} />
          <CamposModulos modulos={MODULOS} ligados={ligados} key={ligados.join()} />
          <Campo rotulo="Motivo da mudança" name="motivo" required maxLength={500} placeholder="Ex.: aditivo 02/2026" />
        </Formulario>
      ) : (
        <p>Ligados: {ligados.map((m) => MODULOS[m]).join(", ") || "só a base"}.</p>
      )}
      <h2 className="text-lg">Antes de ligar Escolar e pacientes</h2>
      {confirmado ? (
        <p className="text-[13px]">
          Quatro itens confirmados por {equipe.data.find((e) => e.usuario_id === confirmado.confirmado_por)?.nome ?? "pessoa da equipe"} em {dataHora(confirmado.confirmado_em)}.
        </p>
      ) : pode(papel, "modulos") ? (
        <Formulario acao={confirmarEscolar} botao="Registrar confirmações" variante="normal">
          <input type="hidden" name="id" value={entidade.id} />
          {Object.entries(CONFIRMACOES_ESCOLAR).map(([nome, rotulo]) => (
            <label key={nome} className="inline-flex items-center gap-2 text-[13px]">
              <input type="checkbox" name={nome} value="sim" required className="size-4" />
              {rotulo}
            </label>
          ))}
        </Formulario>
      ) : (
        <p className="text-[13px]">Ainda não confirmados.</p>
      )}
    </Painel>
  );
}

async function Historico({ entidade }: Props) {
  const resultado = await buscarRegistros({ cliente: entidade.id, tipo: undefined }, 0, 49);
  if (!resultado) throw new Error("Não foi possível carregar o histórico.");
  return (
    <Painel aria-label="Histórico" className="grid gap-3 p-5">
      <p className="text-[13px] text-muted">
        O que a equipe FROTTA fez neste cliente (50 mais recentes).{" "}
        <Link href={`/equipe/registros?cliente=${entidade.id}`} className="underline underline-offset-4">
          Ver tudo em Registros
        </Link>
      </p>
      <ol className="grid gap-2">
        {resultado.linhas.map((l) => (
          <li key={l.id} className="border-b border-border pb-2">
            <span className="text-xs text-muted tabular-nums">
              {l.quando} · {l.quem}
            </span>
            <span className="block">{l.oQue}</span>
          </li>
        ))}
      </ol>
    </Painel>
  );
}
