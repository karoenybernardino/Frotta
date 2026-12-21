import "server-only";
// Relatórios da Etapa 9e. Só leitura com a sessão da pessoa: o RLS decide o que aparece.
import { autor, dataHora, item, rotuloAcao, type Registro } from "@/lib/auditoria/auditoria";
import { CURSOS, situacaoCnh } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { fimDoMes, inicioDoMes } from "@/lib/gestao/dados";
import { decimal2 } from "@/lib/painel/painel";
import { situacaoPlano, type LinhaPlano } from "@/lib/preventivo/preventivo";
import { FINALIDADES, SITUACOES, VINCULACOES } from "@/lib/sim/dominios";
import type { clienteSessao } from "@/lib/supabase/servidor";
import type { Relatorio } from "./dados";
import { paginas } from "./paginas";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
export type Corte = { de: string; mes: string; secretaria: string; veiculo: string; condutor: string; fornecedor: string };

const LIMITE = 1000;
const periodo = (f: Corte) => (f.de === f.mes ? nomeMes(f.mes) : `${nomeMes(f.de)} a ${nomeMes(f.mes)}`);
const centavos = (v: number | string | null) => Math.round(Number(v ?? 0) * 100);
const somar = (vs: (number | string | null)[]) => vs.reduce<number>((s, v) => s + centavos(v), 0) / 100;
// O banco devolve no máximo 1.000 linhas: avisa em vez de cortar calado.
const aviso = (nota: string, ...listas: unknown[][]) =>
  listas.some((l) => l.length >= LIMITE) ? `ATENÇÃO: lista cortada em 1.000 linhas; reduza o período. ${nota}` : nota;
const instante = (f: Corte) => [`${inicioDoMes(f.de)}T00:00:00-03:00`, `${fimDoMes(f.mes)}T23:59:59-03:00`] as const;

async function frota(supabase: Banco) {
  const { data, error } = await supabase.from("veiculos_situacao").select("id, placa, marca, modelo, vinculacao, situacao, uo_nome").order("placa").limit(LIMITE);
  if (error) return null;
  const porId = new Map(data.map((v) => [v.id as string, v]));
  return {
    lista: data,
    placa: (id: string | null) => porId.get(id ?? "")?.placa ?? porId.get(id ?? "")?.modelo ?? "",
    entra: (f: Corte, id: string) => (!f.veiculo || id === f.veiculo) && (!f.secretaria || porId.get(id)?.uo_nome === f.secretaria),
  };
}

async function nomes(supabase: Banco, tabela: "fornecedores" | "condutores") {
  const { data, error } = await supabase.from(tabela).select("id, nome").limit(LIMITE);
  return error ? null : new Map(data.map((x) => [x.id as string, x.nome as string]));
}

export async function relatorioFrota(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [v, destinos] = await Promise.all([
    frota(supabase),
    supabase.from("destinacoes").select("veiculo_id, finalidade").order("exercicio").order("data_inclusao").limit(LIMITE),
  ]);
  if (!v || destinos.error) return null;
  // Em ordem: a destinação mais nova fica.
  const finalidade = new Map(destinos.data.map((d) => [d.veiculo_id, FINALIDADES[d.finalidade as keyof typeof FINALIDADES]]));
  const linhas = v.lista.filter((x) => v.entra(f, x.id as string)).map((x) => [
    x.placa ?? "Sem placa", `${x.marca} ${x.modelo}`, VINCULACOES[x.vinculacao as keyof typeof VINCULACOES] ?? "",
    x.situacao ? SITUACOES[x.situacao as keyof typeof SITUACOES] : "Sem destinação", x.uo_nome ?? "", finalidade.get(x.id as string) ?? "",
  ]);
  return {
    titulo: "Relação da frota",
    texto: `Veículos próprios, locados e cedidos em ${br(hoje())}${f.secretaria ? `, ${f.secretaria}` : ""}.`,
    cabecalho: ["Placa", "Veículo", "Vínculo", "Situação", "Secretaria", "Finalidade"],
    numericas: [],
    linhas,
    nota: aviso(`${linhas.length} ${linhas.length === 1 ? "veículo" : "veículos"}.`, v.lista, destinos.data),
  };
}

export async function relatorioNotas(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [notas, postos] = await Promise.all([
    supabase.from("notas_posto").select("fornecedor_id, numero, inicio, fim, valor_nota, valor_sistema, lancamentos, situacao, observacao")
      .lte("inicio", fimDoMes(f.mes)).gte("fim", inicioDoMes(f.de)).order("inicio").limit(LIMITE),
    nomes(supabase, "fornecedores"),
  ]);
  if (notas.error || !postos) return null;
  const ls = notas.data.filter((n) => !f.fornecedor || n.fornecedor_id === f.fornecedor);
  return {
    titulo: "Conferência de nota fiscal",
    texto: `Nota do posto comparada com os abastecimentos lançados, ${periodo(f)}.`,
    cabecalho: ["Posto", "Nota", "Período", "Lançamentos", "Valor da nota (R$)", "Valor no sistema (R$)", "Diferença (R$)", "Divergência", "Situação", "Observação"],
    numericas: [3, 4, 5, 6],
    linhas: ls.map((n) => {
      const dif = (centavos(n.valor_nota) - centavos(n.valor_sistema)) / 100;
      return [
        postos.get(n.fornecedor_id) ?? "", n.numero, `${br(n.inicio)} a ${br(n.fim)}`, String(n.lancamentos), decimal2(n.valor_nota),
        decimal2(n.valor_sistema), decimal2(dif), dif ? "DIVERGE" : "Confere", n.situacao, n.observacao,
      ];
    }),
    nota: aviso("Só notas de posto. O sistema não guarda nota de oficina.", notas.data),
  };
}

export async function relatorioUso(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [de, ate] = instante(f);
  const [v, condutores, viagens, agenda] = await Promise.all([
    frota(supabase),
    nomes(supabase, "condutores"),
    paginas((a, b) => supabase.from("viagens").select("veiculo_id, condutor_id, agendamento_id, saida_em, retorno_em, odometro_saida, odometro_retorno")
      .gte("saida_em", de).lte("saida_em", ate).order("saida_em").order("id").range(a, b)),
    paginas((a, b) => supabase.from("agendamentos").select("id, destino, passageiros").gte("fim", de).lte("inicio", ate).order("id").range(a, b)),
  ]);
  if (!v || !condutores || !viagens.data || !agenda.data) return null;
  const marcado = new Map(agenda.data.map((a) => [a.id, a]));
  const ls = viagens.data.filter((t) => v.entra(f, t.veiculo_id) && (!f.condutor || t.condutor_id === f.condutor));
  const km = (t: (typeof ls)[number]) => (t.odometro_retorno === null ? null : t.odometro_retorno - t.odometro_saida);
  const linhas = ls.map((t) => {
    const a = marcado.get(t.agendamento_id ?? "");
    return [
      dataHora(t.saida_em), t.retorno_em ? dataHora(t.retorno_em) : "em viagem", v.placa(t.veiculo_id), condutores.get(t.condutor_id) ?? "",
      a?.destino ?? "", a ? String(a.passageiros) : "", String(t.odometro_saida), String(t.odometro_retorno ?? ""), String(km(t) ?? ""),
    ];
  });
  return {
    titulo: "Mapa diário e histórico de uso",
    texto: `Viagens de ${periodo(f)}.`,
    cabecalho: ["Saída", "Retorno", "Placa", "Condutor", "Percurso", "Passageiros", "Km saída", "Km chegada", "Km"],
    numericas: [5, 6, 7, 8],
    linhas,
    total: linhas.length ? ["Total", "", "", "", "", "", "", "", String(ls.reduce((s, t) => s + (km(t) ?? 0), 0))] : undefined,
    nota: "Os nomes dos passageiros ficam no pedido de uso.",
  };
}

export async function relatorioManutencoes(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [v, oficinas, servicos, ordens, planos] = await Promise.all([
    frota(supabase),
    nomes(supabase, "fornecedores"),
    paginas((a, b) => supabase.from("os_veiculos").select("os_id, veiculo_id, data, valor_total, descricao").is("cancelado_em", null)
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("data").order("id").range(a, b)),
    paginas((a, b) => supabase.from("ordens_servico").select("id, numero, fornecedor_id, situacao")
      .gte("data_os", inicioDoMes(f.de)).lte("data_os", fimDoMes(f.mes)).order("id").range(a, b)),
    supabase.rpc("planos_com_leitura"),
  ]);
  if (!v || !oficinas || !servicos.data || !ordens.data || planos.error) return null;
  const os = new Map(ordens.data.map((o) => [o.id, o]));
  const ls = servicos.data.filter((s) => v.entra(f, s.veiculo_id) && (!f.fornecedor || os.get(s.os_id)?.fornecedor_id === f.fornecedor));
  const linhas = ls.map((s) => {
    const o = os.get(s.os_id);
    return ["Ordem de serviço", br(s.data), v.placa(s.veiculo_id), `OS ${o?.numero ?? ""}: ${s.descricao}`, oficinas.get(o?.fornecedor_id ?? "") ?? "", o?.situacao ?? "", decimal2(s.valor_total)];
  });
  // Preventivas são a situação de hoje; não têm oficina, então saem sem o filtro de fornecedor.
  if (!f.fornecedor) {
    const rotulo = { erro: "Atrasada", aviso: "Perto do prazo", ok: "Em dia", neutro: "Sem leitura" } as const;
    for (const p of planos.data as (LinhaPlano & { veiculo_id: string; item: string })[]) {
      if (!v.entra(f, p.veiculo_id)) continue;
      const { nivel } = situacaoPlano(p);
      linhas.push(["Preventiva", p.ultima_data ? br(p.ultima_data) : "nunca feita", v.placa(p.veiculo_id), p.item, "", rotulo[nivel], ""]);
    }
  }
  return {
    titulo: "Manutenções",
    texto: `Ordens de serviço de ${periodo(f)} e situação das preventivas hoje.`,
    cabecalho: ["Tipo", "Data", "Placa", "Serviço", "Oficina", "Situação", "Valor (R$)"],
    numericas: [6],
    linhas,
    total: ls.length ? ["Total das ordens", "", "", "", "", "", decimal2(somar(ls.map((s) => s.valor_total)))] : undefined,
    nota: aviso("A ordem de serviço não diz se é preventiva ou corretiva. Na preventiva, a data é a da última revisão.", planos.data as unknown[]),
  };
}

export async function relatorioCondutores(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [condutores, unidades, multas, ocorrencias] = await Promise.all([
    supabase.from("condutores").select("id, unidade_id, nome, matricula, cnh_categoria, cnh_validade, cursos, ativo").order("nome").limit(LIMITE),
    supabase.from("unidades").select("id, nome").limit(LIMITE),
    supabase.from("multas").select("condutor_id").not("condutor_id", "is", null).limit(LIMITE),
    supabase.from("ocorrencias").select("condutor_id").limit(LIMITE),
  ]);
  if (condutores.error || unidades.error || multas.error || ocorrencias.error) return null;
  const unidade = new Map(unidades.data.map((u) => [u.id, u.nome]));
  const conta = (ls: { condutor_id: string | null }[], id: string) => String(ls.filter((x) => x.condutor_id === id).length);
  const linhas = condutores.data
    .filter((c) => (!f.condutor || c.id === f.condutor) && (!f.secretaria || unidade.get(c.unidade_id) === f.secretaria))
    .map((c) => [
      c.nome, c.matricula, unidade.get(c.unidade_id) ?? "", c.cnh_categoria, br(c.cnh_validade), situacaoCnh(c.cnh_validade, hoje()).texto,
      (c.cursos as (keyof typeof CURSOS)[]).map((x) => CURSOS[x]).join(", "), conta(multas.data, c.id), conta(ocorrencias.data, c.id),
      c.ativo ? "Ativo" : "Inativo",
    ]);
  return {
    titulo: "Condutores",
    texto: `CNHs, cursos, multas e ocorrências em ${br(hoje())}.`,
    cabecalho: ["Nome", "Matrícula", "Secretaria", "Categoria", "Validade da CNH", "CNH", "Cursos", "Multas", "Ocorrências", "Situação"],
    numericas: [7, 8],
    linhas,
    nota: aviso("Multas e ocorrências de todo o histórico.", condutores.data, multas.data, ocorrencias.data),
  };
}

// Gasto do período: abastecimentos e ordens de serviço, cada um com fornecedor e empenho.
async function gastos(supabase: Banco, f: Corte) {
  const [abast, servicos, ordens] = await Promise.all([
    paginas((a, b) => supabase.from("abastecimentos").select("fornecedor_id, empenho, valor_total").is("cancelado_em", null)
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("data").order("id").range(a, b)),
    paginas((a, b) => supabase.from("os_veiculos").select("os_id, valor_total").is("cancelado_em", null)
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("id").range(a, b)),
    paginas((a, b) => supabase.from("ordens_servico").select("id, fornecedor_id, empenho_numero")
      .gte("data_os", inicioDoMes(f.de)).lte("data_os", fimDoMes(f.mes)).order("id").range(a, b)),
  ]);
  if (!abast.data || !servicos.data || !ordens.data) return null;
  const os = new Map(ordens.data.map((o) => [o.id, o]));
  const linhas = [
    ...abast.data.map((a) => ({ tipo: "Abastecimento", fornecedor: a.fornecedor_id as string, empenho: a.empenho as string, valor: a.valor_total })),
    ...servicos.data.map((s) => ({ tipo: "Manutenção", fornecedor: (os.get(s.os_id)?.fornecedor_id ?? "") as string, empenho: (os.get(s.os_id)?.empenho_numero ?? "") as string, valor: s.valor_total })),
  ].filter((l) => !f.fornecedor || l.fornecedor === f.fornecedor);
  return { linhas };
}

export async function relatorioFornecedores(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [fornecedores, contratos, aditivos, g] = await Promise.all([
    supabase.from("fornecedores").select("id, nome, tipo, documento, ativo").order("nome").limit(LIMITE),
    supabase.from("contratos").select("id, fornecedor_id, numero, inicio, fim").order("inicio").limit(LIMITE),
    supabase.from("aditivos").select("contrato_id, fim_novo").order("fim_novo").limit(LIMITE),
    gastos(supabase, f),
  ]);
  if (fornecedores.error || contratos.error || aditivos.error || !g) return null;
  const prorrogado = new Map(aditivos.data.map((a) => [a.contrato_id, a.fim_novo]));
  const linhas = fornecedores.data.filter((x) => !f.fornecedor || x.id === f.fornecedor).map((x) => {
    const vigencias = contratos.data.filter((c) => c.fornecedor_id === x.id)
      .map((c) => `${c.numero}: ${br(c.inicio)} a ${br(prorrogado.get(c.id) ?? c.fim)}`).join("; ");
    // Pessoa física: o CPF não vai para o relatório.
    const cnpj = x.documento.length === 14 ? x.documento : "";
    return [x.nome, x.tipo, cnpj, x.ativo ? "Ativo" : "Inativo", vigencias || "sem contrato", decimal2(somar(g.linhas.filter((l) => l.fornecedor === x.id).map((l) => l.valor)))];
  });
  return {
    titulo: "Fornecedores e contratos",
    texto: `Vigência dos contratos e gasto de ${periodo(f)}.`,
    cabecalho: ["Fornecedor", "Tipo", "CNPJ", "Situação", "Contratos e vigência", "Gasto no período (R$)"],
    numericas: [5],
    linhas,
    nota: aviso("Gasto de abastecimentos e ordens de serviço. Locação não entra.", fornecedores.data, contratos.data),
  };
}

export async function relatorioEmpenho(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [g, quem] = await Promise.all([gastos(supabase, f), nomes(supabase, "fornecedores")]);
  if (!g || !quem) return null;
  const grupos = Map.groupBy(g.linhas, (l) => JSON.stringify([l.empenho, l.fornecedor, l.tipo]));
  const linhas = [...grupos.values()]
    .map((ls) => [ls[0]!.empenho || "sem empenho", quem.get(ls[0]!.fornecedor) ?? "", ls[0]!.tipo, String(ls.length), decimal2(somar(ls.map((l) => l.valor)))])
    .sort((a, b) => a[0]!.localeCompare(b[0]!) || a[1]!.localeCompare(b[1]!));
  return {
    titulo: "Gasto por empenho e por posto",
    texto: `Abastecimentos e ordens de serviço de ${periodo(f)}.`,
    cabecalho: ["Empenho", "Fornecedor", "Tipo", "Lançamentos", "Valor (R$)"],
    numericas: [3, 4],
    linhas,
    total: linhas.length ? ["Total", "", "", String(g.linhas.length), decimal2(somar(g.linhas.map((l) => l.valor)))] : undefined,
    nota: "Lançamentos cancelados não entram.",
  };
}

export async function relatorioTanque(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [saldos, movimentos, v] = await Promise.all([
    supabase.rpc("saldos_tanques"),
    supabase.from("movimentos_tanque").select("tanque_id, tipo, data, litros, nota_fiscal, veiculo_id, justificativa")
      .gte("data", inicioDoMes(f.de)).lte("data", fimDoMes(f.mes)).order("data").limit(LIMITE),
    frota(supabase),
  ]);
  if (saldos.error || movimentos.error || !v) return null;
  const tanques = new Map((saldos.data as { id: string; nome: string; saldo: number }[]).map((t) => [t.id, t]));
  return {
    titulo: "Estoque de tanque próprio",
    texto: `Movimentos de ${periodo(f)}. Saldo de hoje: ${[...tanques.values()].map((t) => `${t.nome} ${decimal2(t.saldo)} L`).join(", ") || "nenhum tanque"}.`,
    cabecalho: ["Data", "Tanque", "Movimento", "Litros", "Placa", "Nota fiscal", "Justificativa"],
    numericas: [3],
    linhas: movimentos.data.map((m) => [br(m.data), tanques.get(m.tanque_id)?.nome ?? "", m.tipo, decimal2(m.litros), v.placa(m.veiculo_id), m.nota_fiscal ?? "", m.justificativa ?? ""]),
    nota: aviso("Saldo é o de hoje, não o do fim do período.", movimentos.data),
  };
}

export async function relatorioTrilha(supabase: Banco, f: Corte): Promise<Relatorio | null> {
  const [de, ate] = instante(f);
  const [trilha, usuarios] = await Promise.all([
    supabase.from("auditoria").select("id, usuario_id, acao, alvo_tabela, alvo_id, antes, depois, ip, criado_em")
      .gte("criado_em", de).lte("criado_em", ate).order("criado_em", { ascending: false }).limit(LIMITE),
    supabase.from("usuarios").select("id, nome").limit(LIMITE),
  ]);
  if (trilha.error || usuarios.error) return null;
  const quem = new Map(usuarios.data.map((u) => [u.id as string, u.nome as string]));
  return {
    titulo: "Trilha de auditoria",
    texto: `Quem lançou, alterou, aprovou ou exportou em ${periodo(f)}.`,
    cabecalho: ["Quando", "Quem", "Ação", "Item"],
    numericas: [],
    linhas: (trilha.data as Registro[]).map((r) => [dataHora(r.criado_em), autor(r, quem), rotuloAcao(r.acao), item(r, quem)]),
    nota: aviso("Do mais novo ao mais antigo. O que mudou em cada campo está na tela de auditoria.", trilha.data),
  };
}
