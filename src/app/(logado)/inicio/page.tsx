import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { carregarAlertas } from "@/lib/alertas/dados";
import { DIAS_OS, diasEntre } from "@/lib/alertas/alertas";
import { hoje } from "@/lib/entidade/regras";
import { fimAnoLetivo, moduloEscolar } from "@/lib/escolar/dados";
import { avisoAnoLetivo } from "@/lib/escolar/regras";
import { conferirMes } from "@/lib/fechamento/dados";
import { CODIGOS, diasParaPrazo, mesPedido, nomeMes, TABELAS_FROTA } from "@/lib/fechamento/fechamento";
import { br, um } from "@/lib/frota/comum";
import { custosVeiculos, fimDoMes, inicioDoMes } from "@/lib/gestao/dados";
import { ocioso, somaTotal } from "@/lib/gestao/gestao";
import { situacaoPlano, type LinhaPlano } from "@/lib/preventivo/preventivo";
import { colunas, decimal1, decimal2, kmPorLitro, mediaFrota, porSecretaria, reaisInteiros, soma, ultimosMeses, variacao, type LinhaConsumo } from "@/lib/painel/painel";
import { prazoDeEnvio } from "@/lib/sim/prazo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Início · FROTTA" };

type Item = { tipo: "e" | "a" | "p"; id: string; titulo: string; texto: string; href: string | null; acao: string };
const ABAS = [["", "Tudo"], ["e", "Erros do SIM"], ["a", "Alertas"], ["p", "Prazos"]] as const;

export default async function Inicio({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const pessoa = await exigirSessao();
  if (pessoa.tabela === "equipe") redirect("/equipe/clientes");
  if (pessoa.papeis.length > 0 && pessoa.papeis.every((p) => p === "prefeito")) redirect("/prefeito");
  if (pessoa.papeis.includes("posto")) redirect("/posto");
  if (pessoa.papeis.includes("oficina")) redirect("/oficina");
  if (pessoa.papeis.length > 0 && pessoa.papeis.every((p) => p === "motorista")) redirect("/m");
  if (pessoa.papeis.length > 0 && pessoa.papeis.every((p) => p === "guarda")) redirect("/uso/garagem");
  const { f } = await searchParams;
  const filtro = ABAS.some(([k]) => k === f) ? (f ?? "") : "";
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const mes = mesPedido(undefined, dia);
  const anterior = ultimosMeses(mes, 2)[0]!;
  const fecha = pessoa.papeis.some((p) => p === "gestor_geral" || p === "controle_interno");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const fiscal = pessoa.papeis.includes("fiscal_contrato");

  const [gastos, consumo, veiculos, ordens, conferido, alertas, custos, planos, notas] = await Promise.all([
    supabase.from("gasto_veiculo_mes").select("referencia, veiculo_id, valor::text").in("referencia", ultimosMeses(mes).map(Number)).limit(5000),
    supabase.from("consumo_veiculo_mes").select("veiculo_id, referencia, abastecimentos, litros::text, valor::text, km_inicial, km_final, litros_rodados::text").eq("referencia", Number(mes)).limit(1000),
    supabase.from("veiculos_situacao").select("id, situacao, uo_nome").limit(1000),
    supabase.from("ordens_servico").select("id, data_os").eq("situacao", "aberta").limit(1000),
    fecha ? conferirMes(supabase, mes) : Promise.resolve(null),
    fecha ? carregarAlertas(supabase, dia) : Promise.resolve(null),
    fecha ? custosVeiculos(supabase, inicioDoMes(mes), fimDoMes(mes)) : Promise.resolve(null),
    fecha ? supabase.rpc("planos_com_leitura") : Promise.resolve(null),
    fiscal ? supabase.from("notas_posto").select("id, numero, valor_nota::text, valor_sistema::text, fornecedores(nome)").eq("situacao", "divergente").order("criado_em", { ascending: false }).limit(8) : Promise.resolve(null),
  ]);
  if (gastos.error || consumo.error || veiculos.error || ordens.error || (fecha && (!conferido || !alertas || !custos || planos?.error)) || notas?.error) throw new Error("Não foi possível carregar o início.");

  const secretariaDe = new Map(veiculos.data.map((v) => [v.id, v.uo_nome ?? ""]));
  const doMes = gastos.data.filter((g) => String(g.referencia) === mes);
  const gastoMes = soma(doMes.map((g) => g.valor));
  const gastoAnterior = soma(gastos.data.filter((g) => String(g.referencia) === anterior).map((g) => g.valor));
  const delta = variacao(gastoMes, gastoAnterior);
  const media = mediaFrota(consumo.data as unknown as LinhaConsumo[]);
  const comConsumo = (consumo.data as unknown as LinhaConsumo[]).filter((l) => kmPorLitro(l) !== null).length;
  const naFrota = veiculos.data.filter((v) => !["5", "6", "7"].includes(v.situacao ?? ""));
  const emUso = naFrota.filter((v) => v.situacao === "1").length;
  const velhas = ordens.data.filter((o) => diasEntre(o.data_os, dia) > DIAS_OS).length;
  const cols = colunas(gastos.data, mes);
  const maior = Math.max(...cols.map((c) => c.milhares), 1);
  const secretarias = porSecretaria(doMes.map((g) => ({ secretaria: secretariaDe.get(g.veiculo_id) ?? "", valor: g.valor })));

  const erros = conferido?.erros ?? [];
  const fechamento = conferido?.fechamento ?? null;
  const itens: Item[] = [
    ...erros.slice(0, 20).map((e): Item => ({ tipo: "e", id: e.placa, titulo: e.mensagem, texto: `Tabela ${e.tabela ?? "do SIM"}. ${e.dica}`, href: e.href, acao: "Corrigir" })),
    ...(alertas?.abertos ?? []).map((a): Item => ({
      tipo: a.tipo === "Contrato" ? "p" : "a", id: a.placa ?? a.tipo, titulo: a.titulo, texto: `${a.secretaria ? `${a.secretaria}. ` : ""}${a.texto}`, href: a.href, acao: a.tipo === "Contrato" ? "Abrir" : "Analisar",
    })),
  ];
  if (gestor && (await moduloEscolar(supabase, pessoa.entidadeId!))) {
    const aviso = avisoAnoLetivo(await fimAnoLetivo(supabase), dia);
    if (aviso) itens.unshift({ tipo: "p", id: "Escolar", titulo: "Ano letivo", texto: aviso, href: "/escolar/alunos", acao: "Abrir" });
  }
  const fila = itens.filter((i) => !filtro || i.tipo === filtro).slice(0, 8);
  const dias = diasParaPrazo(mes, dia);
  const certas = CODIGOS.filter((c) => !erros.some((e) => e.tabela === c)).length;

  // Retrato do mês para o painel do prefeito. Falhar aqui não impede o Início.
  if (fecha) {
    const graves = alertas!.abertos.filter((a) => a.gravidade === "Grave");
    await supabase.rpc("registrar_conferencia", {
      p_referencia: Number(mes),
      p_prontas: certas,
      p_correcoes: erros.length,
      p_alertas: graves.slice(0, 20).map((a) => ({ placa: a.placa ?? "", titulo: a.titulo, secretaria: a.secretaria })),
      p_total_graves: graves.length,
    });
  }
  const comKm = (custos ?? []).filter((l) => l.km > 0);
  const km = comKm.reduce((s, l) => s + l.km, 0);
  const porKm = km ? somaTotal(comKm) / km : null;
  const parados = (custos ?? []).filter((l) => ocioso(l, dia)).length;
  const situacoes = ((planos?.data ?? []) as LinhaPlano[]).map((p) => situacaoPlano(p).nivel);
  const emDia = situacoes.filter((n) => n === "ok" || n === "aviso").length;
  const documentos = (alertas?.abertos ?? []).filter((a) => a.tipo === "Documento" || a.tipo === "Contrato").length;
  const parte = (n: number) => (naFrota.length ? `${Math.round((n / naFrota.length) * 100)}% da frota` : "sem veículo");

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">
            {!fecha
              ? `Olá, ${pessoa.nome}`
              : fechamento
                ? `${nomeMes(mes)} está ${fechamento.situacao === "entregue" ? "entregue" : "fechado"}`
                : erros.length
                  ? `${nomeMes(mes)} fecha com ${erros.length} ${erros.length === 1 ? "correção" : "correções"}`
                  : `${nomeMes(mes)} está pronto para fechar`}
          </h1>
          {fecha && (
            <p className="text-muted">
              {dias >= 0 ? `A remessa do SIM vai até ${br(prazoDeEnvio(mes))}.` : `A remessa do SIM venceu em ${br(prazoDeEnvio(mes))}.`} {certas} das 7 tabelas estão sem erro.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {gestor && (
            <Link href="/abastecimentos/novo" className={LINK_NORMAL}>
              Lançar abastecimento
            </Link>
          )}
          {fecha && (
            <Link href={`/fechamento?mes=${mes}`} className={LINK_PRINCIPAL}>
              Abrir fechamento
            </Link>
          )}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        {[
          ["Veículos em uso", String(emUso), `de ${naFrota.length}`],
          ["Combustível no mês", `R$ ${reaisInteiros(gastoMes)}`, delta === null ? nomeMes(mes) : `${decimal1(Math.abs(delta))}% ${delta < 0 ? "menos" : "mais"} que no mês anterior`],
          ["Consumo médio", media === null ? "sem dado" : `${decimal1(media)} km/l`, media === null ? "precisa de 2 abastecimentos por veículo" : `${comConsumo} ${comConsumo === 1 ? "veículo" : "veículos"} com dado`],
          ["Em manutenção", String(ordens.data.length), velhas ? `${velhas} há mais de ${DIAS_OS} dias` : "nenhuma atrasada"],
        ].map(([rotulo, numero, nota]) => (
          <div key={rotulo} className="salta grid min-w-0 gap-1 rounded-[14px] border border-border bg-surface p-4">
            <dt className="text-xs font-semibold text-muted">{rotulo}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{numero}</dd>
            <dd className="text-xs text-muted">{nota}</dd>
          </div>
        ))}
      </dl>

      {fecha && (
        <dl className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
          {[
            ["Custo por km", porKm === null ? "sem dado" : `R$ ${decimal2(porKm)}`, `combustível, manutenção e locação em ${nomeMes(mes)}`],
            ["Frota ociosa", String(parados), `${parte(parados)}; em uso ${parte(emUso)}; em manutenção ${parte(ordens.data.length)}`],
            ["Preventivas em dia", situacoes.length ? `${emDia} de ${situacoes.length}` : "sem plano", "planos preventivos ativos"],
            ["Documentos pendentes", String(documentos), "CNH, contratos e termos vencendo"],
          ].map(([rotulo, numero, nota]) => (
            <div key={rotulo} className="salta grid min-w-0 gap-1 rounded-[14px] border border-border bg-surface p-4">
              <dt className="text-xs font-semibold text-muted">{rotulo}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{numero}</dd>
              <dd className="text-xs text-muted">{nota}</dd>
            </div>
          ))}
        </dl>
      )}

      {notas?.data && (
        <Painel aria-labelledby="t-notas">
          <header className="flex items-center justify-between border-b border-border p-4">
            <h2 id="t-notas" className="text-lg">
              Notas com diferença
            </h2>
            <Link href="/notas-posto" className={LINK_NORMAL}>
              Conferir notas
            </Link>
          </header>
          {notas.data.length === 0 ? (
            <p className="p-5 text-muted">Nenhuma nota com diferença.</p>
          ) : (
            <ul>
              {notas.data.map((n) => (
                <li key={n.id} className="grid gap-0.5 border-b border-border p-3 text-[13px] last:border-0">
                  <b>
                    Nota {n.numero}, {um(n.fornecedores as { nome: string } | { nome: string }[] | null)?.nome}
                  </b>
                  <span className="text-xs text-muted">
                    Nota R$ {decimal2(n.valor_nota as unknown as string)}, sistema R$ {decimal2(n.valor_sistema as unknown as string)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      )}

      {fecha && (
        <div className="grid items-start gap-4 min-[960px]:grid-cols-[1.4fr_1fr]">
          <Painel aria-labelledby="t-resolver">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <h2 id="t-resolver" className="text-lg">
                Para resolver
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar">
                {ABAS.map(([k, nome]) => (
                  <Link key={k} href={k ? `/inicio?f=${k}` : "/inicio"} aria-current={filtro === k ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2`}>
                    {nome}
                  </Link>
                ))}
              </div>
            </header>
            {fila.length === 0 ? (
              <p className="p-5 text-muted">Nada para resolver aqui.</p>
            ) : (
              <ul>
                {fila.map((i, n) => (
                  <li key={`${i.id}-${n}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-border p-3 last:border-0">
                    <span className="rounded-md border border-border-forte px-2 py-0.5 text-xs font-semibold tabular-nums">{i.id}</span>
                    <div>
                      <b className="text-[13px]">{i.titulo}</b>
                      <div className="text-xs text-muted">{i.texto}</div>
                    </div>
                    {i.href && (
                      <Link href={i.href} className={LINK_NORMAL} aria-label={`${i.acao}: ${i.titulo}`}>
                        {i.acao}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {alertas && alertas.abertos.length > 0 && (
              <p className="border-t border-border p-3 text-xs">
                <Link href="/alertas" className="underline">
                  Ver os {alertas.abertos.length} alertas abertos
                </Link>
              </p>
            )}
          </Painel>

          <Painel aria-labelledby="t-tabelas">
            <header className="flex items-center justify-between border-b border-border p-4">
              <h2 id="t-tabelas" className="text-lg">
                Tabelas do SIM
              </h2>
              <span className="text-xs text-muted">{nomeMes(mes)}</span>
            </header>
            <ul>
              {CODIGOS.map((c) => {
                const registros = conferido?.pacote.lote[c]?.length ?? 0;
                const n = erros.filter((e) => e.tabela === c).length;
                return (
                  <li key={c} className="flex items-center gap-3 border-b border-border p-3 text-[13px] last:border-0">
                    <span className="w-9 font-semibold tabular-nums">{c}</span>
                    <span className="flex-1">{TABELAS_FROTA[c].nome}</span>
                    {n ? <Situacao nivel="erro" texto={`${n} ${n === 1 ? "erro" : "erros"}`} /> : registros ? <Situacao nivel="ok" texto={`${registros} ${registros === 1 ? "certo" : "certos"}`} /> : <Situacao nivel="neutro" texto="Nada no mês" />}
                  </li>
                );
              })}
            </ul>
          </Painel>
        </div>
      )}

      <Painel aria-labelledby="t-combustivel">
        <header className="flex items-center justify-between border-b border-border p-4">
          <h2 id="t-combustivel" className="text-lg">
            Combustível
          </h2>
          <span className="text-xs text-muted">Colunas em milhares de R$</span>
        </header>
        <div className="grid gap-6 p-5 min-[900px]:grid-cols-2">
          <div
            role="img"
            aria-label={`Gasto em milhares de reais: ${cols.map((c) => `${c.nome} ${c.milhares}`).join(", ")}`}
            className="grid h-40 grid-cols-6 items-end gap-2 text-center text-xs tabular-nums"
          >
            {cols.map((c) => (
              <div key={c.ref} className="flex h-full flex-col justify-end gap-1">
                <span>{c.milhares}</span>
                <i className={`block min-h-[2px] rounded-t ${c.ref === mes ? "bg-accent" : "bg-border-forte"}`} style={{ height: `${Math.round((c.milhares / maior) * 100)}%` }} />
                <span className="text-muted">{c.nome}</span>
              </div>
            ))}
          </div>
          <div className="grid content-start gap-3 text-[13px]">
            {secretarias.length === 0 ? (
              <p className="text-muted">Nenhum abastecimento em {nomeMes(mes)}.</p>
            ) : (
              secretarias.map((s) => (
                <div key={s.nome} className="grid gap-1">
                  <div className="flex justify-between">
                    <span>{s.nome}</span>
                    <span className="tabular-nums">R$ {reaisInteiros(String(s.total))}</span>
                  </div>
                  <i className="block h-2 rounded bg-accent" style={{ width: `${s.largura}%` }} />
                </div>
              ))
            )}
          </div>
        </div>
      </Painel>
    </>
  );
}
