// Dos cadastros da frota aos registros do SIM (tabelas 989 a 993). Sem banco.
// Cada registro sai no mês da sua data; o que é anterior (ou já foi enviado) vira o "estado".
import type { Estado, Lote } from "./cruzar.ts";
import { LAYOUT_2026 } from "./layout-2026.ts";
import { montarPacote } from "./pacote.ts";
import type { CodigoTabela, ErroSim, Layout, Registro } from "./tipos.ts";

export type VeiculoSim = {
  id: string; renavam: string | null; placa: string | null; chassi: string; marca: string; modelo: string; cor: string;
  ano_fabricacao: number; ano_modelo: number; combustivel: string; tipo_veiculo: string;
  tipo_doc_proprietario: string; doc_proprietario: string; nome_proprietario: string;
  cidade_emplacamento: string; uf_emplacamento: string; vinculacao: "P" | "L" | "C"; tombo: string;
  odometro: number; data_entrada: string; ja_no_sim: boolean;
};
export type DestinacaoSim = {
  id: string; veiculo_id: string; exercicio: number; orgao: string; unidade: string; data_inclusao: string;
  odometro: number; finalidade: string; referencia: number; ja_no_sim: boolean;
};
export type BaixaSim = { destinacao_id: string; veiculo_id: string; data: string; motivo: string; odometro: number; ja_no_sim: boolean };
/** Valores em texto decimal com 2 casas. */
export type LocacaoSim = {
  veiculo_id: string; cpf_gestor: string; numero: string; data_contrato: string; tipo_doc_locador: string; doc_locador: string;
  nome_locador: string; forma_cobranca: string; custo_unitario: string; inclui_manutencao: boolean;
  inclui_motorista: boolean; inclui_combustivel: boolean; ja_no_sim: boolean;
};
export type CessaoSim = {
  veiculo_id: string; numero: string; data_termo: string; municipio_cedente: string; inicio: string; fim_previsto: string;
  cpf_cessionario: string; nome_cessionario: string; objeto: string; ja_no_sim: boolean;
};
/** Abastecimento não cancelado, com o fornecedor ao lado. Quantidade em texto de 3 casas; preço e total, de 2. */
export type AbastecimentoSim = {
  id: string; veiculo_id: string; destinacao_id: string; data: string; odometro: number; combustivel: string;
  unidade_medida: string; quantidade: string; preco_unitario: string; valor_total: string; tipo_pagamento: string;
  tipo_doc_fornecedor: string; doc_fornecedor: string; nome_fornecedor: string;
  cpf_responsavel: string; nome_responsavel: string; ja_no_sim: boolean;
};
/** Um veículo de uma ordem de serviço não cancelada, com a oficina e o empenho: vira um registro 995. Valor em texto de 2 casas. */
export type OrdemServicoSim = {
  id: string; veiculo_id: string; destinacao_id: string; numero: string; data_os: string; odometro: number; valor_total: string;
  descricao: string; tipo_doc_prestador: string; doc_prestador: string; nome_prestador: string;
  data_empenho: string; numero_empenho: string; cpf_responsavel: string; nome_responsavel: string; ja_no_sim: boolean;
};
export type FrotaSim = {
  municipio: string; veiculos: VeiculoSim[]; destinacoes: DestinacaoSim[]; baixas: BaixaSim[];
  locacoes: LocacaoSim[]; cessoes: CessaoSim[]; abastecimentos?: AbastecimentoSim[]; ordens?: OrdemServicoSim[];
};

const dia = (iso: string) => iso.slice(0, 10).replaceAll("-", "");
const mes = (iso: string) => dia(iso).slice(0, 6);
const sn = (b: boolean) => (b ? "1" : "0");

function porVeiculo<T extends { veiculo_id: string }>(itens: T[]) {
  const mapa = new Map<string, T[]>();
  for (const x of itens) {
    const grupo = mapa.get(x.veiculo_id);
    if (grupo) grupo.push(x);
    else mapa.set(x.veiculo_id, [x]);
  }
  return mapa;
}

/** Campo 20 da 989: situação no fim do mês (finalidade 8 é ocioso, 9 é sucata; sem destinação, o motivo da baixa). */
function situacaoNoMes(destinacoes: DestinacaoSim[], baixas: BaixaSim[], anoMes: string) {
  const ate = destinacoes.filter((d) => String(d.referencia) <= anoMes);
  const baixadas = baixas.filter((b) => mes(b.data) <= anoMes);
  const exercicio = Math.max(0, ...ate.map((d) => d.exercicio));
  const ativa = ate
    .filter((d) => d.exercicio === exercicio && !baixadas.some((b) => b.destinacao_id === d.id))
    .sort((a, b) => b.data_inclusao.localeCompare(a.data_inclusao))[0];
  if (ativa) return ativa.finalidade === "8" ? "3" : ativa.finalidade === "9" ? "4" : "1";
  const ultima = [...baixadas].sort((a, b) => b.data.localeCompare(a.data))[0];
  return { "1": "6", "4": "7", "5": "5", "6": "2" }[ultima?.motivo ?? ""] ?? "1";
}

export function montarFrota(f: FrotaSim, anoMes: string): { lote: Lote; estado: Estado; abastecimentoPorLinha: string[]; ordemPorLinha: string[] } {
  const comRenavam = new Map(f.veiculos.filter((v) => v.renavam).map((v) => [v.id, v as VeiculoSim & { renavam: string }]));
  const destinacoesDe = porVeiculo(f.destinacoes);
  const baixasDe = porVeiculo(f.baixas);
  const baixaDaDestinacao = new Map(f.baixas.map((b) => [b.destinacao_id, b]));
  const lote: Record<string, Registro[]> = { "989": [], "990": [], "991": [], "992": [], "993": [], "994": [], "995": [] };
  const abastecimentoPorLinha: string[] = [];
  const ordemPorLinha: string[] = [];
  const estado: Estado = { veiculos: [], destinacoes: [], ultimoOdometro: {}, trocasDePainel: [], contratos990: [], termos991: [] };

  const registro = (tabela: CodigoTabela, campos: Registro) =>
    lote[tabela]!.push({ tipo_documento: tabela, codigo_municipio: f.municipio, ...campos, referencia: anoMes });
  /** "agora" entra no arquivo do mês; "antes" já foi; "depois" fica para o mês dele. */
  const quando = (jaNoSim: boolean, referencia: string) =>
    jaNoSim || referencia < anoMes ? "antes" : referencia === anoMes ? "agora" : "depois";

  for (const v of comRenavam.values()) {
    const situacao = situacaoNoMes(destinacoesDe.get(v.id) ?? [], baixasDe.get(v.id) ?? [], anoMes);
    const q = quando(v.ja_no_sim, mes(v.data_entrada));
    if (q === "antes") estado.veiculos.push({ renavam: v.renavam, vinculacao: v.vinculacao, situacao });
    if (q !== "agora") continue;
    registro("989", {
      renavam: v.renavam,
      placa: v.placa ?? "",
      chassi: v.chassi,
      tipo_doc_proprietario: v.tipo_doc_proprietario,
      doc_proprietario: v.doc_proprietario,
      nome_proprietario: v.nome_proprietario,
      cidade_emplacamento: v.cidade_emplacamento,
      uf_emplacamento: v.uf_emplacamento,
      ano_fabricacao: String(v.ano_fabricacao),
      ano_modelo: String(v.ano_modelo),
      marca: v.marca,
      modelo_versao: v.modelo,
      cor: v.cor,
      tipo_combustivel: v.combustivel,
      tipo_veiculo: v.tipo_veiculo,
      vinculacao: v.vinculacao,
      // 20 posições com zeros à esquerda, como o exemplo do manual (pergunta 14).
      tombo: v.vinculacao === "P" && v.tombo ? v.tombo.padStart(20, "0") : "",
      situacao,
      odometro: String(v.odometro),
    });
  }

  for (const l of f.locacoes) {
    const v = comRenavam.get(l.veiculo_id);
    if (!v) continue;
    const q = quando(l.ja_no_sim, mes(l.data_contrato));
    if (q === "antes") estado.contratos990.push(v.renavam);
    if (q !== "agora") continue;
    registro("990", {
      cpf_gestor_contrato: l.cpf_gestor,
      numero_contrato: l.numero,
      data_contrato: dia(l.data_contrato),
      renavam: v.renavam,
      tipo_doc_locador: l.tipo_doc_locador,
      doc_locador: l.doc_locador,
      nome_locador: l.nome_locador,
      forma_cobranca: l.forma_cobranca,
      custo_unitario: l.custo_unitario,
      inclui_manutencao: sn(l.inclui_manutencao),
      inclui_motorista: sn(l.inclui_motorista),
      inclui_combustivel: sn(l.inclui_combustivel),
    });
  }

  for (const c of f.cessoes) {
    const v = comRenavam.get(c.veiculo_id);
    if (!v) continue;
    const q = quando(c.ja_no_sim, mes(c.data_termo));
    if (q === "antes") estado.termos991.push(v.renavam);
    if (q !== "agora") continue;
    registro("991", {
      numero_termo: c.numero,
      data_termo: dia(c.data_termo),
      renavam: v.renavam,
      municipio_cedente: c.municipio_cedente,
      inicio_vigencia: dia(c.inicio),
      fim_previsto: dia(c.fim_previsto),
      cpf_cessionario: c.cpf_cessionario,
      nome_cessionario: c.nome_cessionario,
      objeto: c.objeto,
    });
  }

  const chave = (d: DestinacaoSim, renavam: string): Registro => ({
    exercicio: `${d.exercicio}00`,
    orgao: d.orgao,
    unidade: d.unidade,
    data_inclusao: dia(d.data_inclusao),
    renavam,
  });

  for (const d of f.destinacoes) {
    const v = comRenavam.get(d.veiculo_id);
    if (!v) continue;
    const q = quando(d.ja_no_sim, String(d.referencia));
    const baixa = baixaDaDestinacao.get(d.id);
    if (q === "antes") {
      const baixadaAntes = baixa && quando(baixa.ja_no_sim, mes(baixa.data)) === "antes";
      estado.destinacoes.push({
        ...(chave(d, v.renavam) as { exercicio: string; orgao: string; unidade: string; data_inclusao: string; renavam: string }),
        finalidade: d.finalidade,
        ...(baixadaAntes ? { data_baixa: dia(baixa.data) } : {}),
      });
    }
    if (q === "agora") registro("992", { ...chave(d, v.renavam), odometro: String(d.odometro), finalidade: d.finalidade });
    if (baixa && quando(baixa.ja_no_sim, mes(baixa.data)) === "agora") {
      registro("993", { ...chave(d, v.renavam), data_baixa: dia(baixa.data), motivo: baixa.motivo, odometro: String(baixa.odometro) });
    }
  }

  const destinacaoPorId = new Map(f.destinacoes.map((d) => [d.id, d]));
  for (const a of f.abastecimentos ?? []) {
    const v = comRenavam.get(a.veiculo_id);
    const d = destinacaoPorId.get(a.destinacao_id);
    if (!v || !d) continue;
    const q = quando(a.ja_no_sim, mes(a.data));
    if (q === "antes") {
      const ultimo = estado.ultimoOdometro[v.renavam];
      if (!ultimo || dia(a.data) > ultimo.data || (dia(a.data) === ultimo.data && a.odometro > Number(ultimo.odometro))) {
        estado.ultimoOdometro[v.renavam] = { data: dia(a.data), odometro: String(a.odometro) };
      }
    }
    if (q !== "agora") continue;
    abastecimentoPorLinha.push(a.id);
    registro("994", {
      ...chave(d, v.renavam),
      data_abastecimento: dia(a.data),
      odometro: String(a.odometro),
      combustivel: a.combustivel,
      unidade_medida: a.unidade_medida,
      quantidade: a.quantidade,
      preco_unitario: a.preco_unitario,
      valor_total: a.valor_total,
      tipo_pagamento: a.tipo_pagamento,
      tipo_doc_fornecedor: a.tipo_doc_fornecedor,
      doc_fornecedor: a.doc_fornecedor,
      nome_fornecedor: a.nome_fornecedor,
      cpf_responsavel: a.cpf_responsavel,
      nome_responsavel: a.nome_responsavel,
    });
  }

  // A 995 sai no mês da OS (decisão de 08/12/2026: 614 de 614 registros reais). Um registro por veículo; o empenho repete em cada um.
  for (const o of f.ordens ?? []) {
    const v = comRenavam.get(o.veiculo_id);
    const d = destinacaoPorId.get(o.destinacao_id);
    if (!v || !d || quando(o.ja_no_sim, mes(o.data_os)) !== "agora") continue;
    ordemPorLinha.push(o.id);
    registro("995", {
      ...chave(d, v.renavam),
      numero_os: o.numero,
      data_os: dia(o.data_os),
      odometro: String(o.odometro),
      tipo_doc_prestador: o.tipo_doc_prestador,
      doc_prestador: o.doc_prestador,
      nome_prestador: o.nome_prestador,
      valor_total: o.valor_total,
      descricao: o.descricao,
      data_empenho: dia(o.data_empenho),
      numero_empenho: o.numero_empenho,
      cpf_responsavel: o.cpf_responsavel,
      nome_responsavel: o.nome_responsavel,
    });
  }

  return { lote: lote as Lote, estado, abastecimentoPorLinha, ordemPorLinha };
}

/** Os arquivos do mês no modo contabilidade, com os erros ligados ao veículo. */
export function conferirFrota(f: FrotaSim, anoMes: string, tipo: "P" | "C", layout: Layout = LAYOUT_2026) {
  const { lote, estado, abastecimentoPorLinha, ordemPorLinha } = montarFrota(f, anoMes);
  const entrega = { modo: "contabilidade" as const, municipio: f.municipio, tipo, unidade: "0101" };
  const pacote = montarPacote({ lote, estado, anoMes, layout, entrega });
  const porRenavam = new Map(f.veiculos.map((v) => [v.renavam, v.id]));
  const erros = new Map<string, ErroSim[]>();
  for (const e of pacote.erros) {
    const renavam = e.tabela ? lote[e.tabela]?.[e.linha - 1]?.renavam : undefined;
    const id = porRenavam.get(renavam ?? null) ?? "";
    erros.set(id, [...(erros.get(id) ?? []), e]);
  }
  const errosPorAbastecimento = new Map<string, ErroSim[]>();
  for (const e of pacote.erros) {
    const id = e.tabela === "994" ? abastecimentoPorLinha[e.linha - 1] : undefined;
    if (id) errosPorAbastecimento.set(id, [...(errosPorAbastecimento.get(id) ?? []), e]);
  }
  const errosPorOrdem = new Map<string, ErroSim[]>();
  for (const e of pacote.erros) {
    const id = e.tabela === "995" ? ordemPorLinha[e.linha - 1] : undefined;
    if (id) errosPorOrdem.set(id, [...(errosPorOrdem.get(id) ?? []), e]);
  }
  return { ...pacote, lote, errosPorVeiculo: erros, errosPorAbastecimento, errosPorOrdem };
}
