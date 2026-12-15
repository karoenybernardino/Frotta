// Manual do SIM 2026 (Municípios), tabelas 989 a 995. Fonte: docs/dados/sim-layout-2026.csv.
import type { Campo, CodigoTabela, Layout, Tabela } from "./tipos.ts";

type Opcoes = { modo?: "exato" | "max"; decimais?: 0 | 2 | 3; dominio?: string; vazio?: boolean; req?: boolean };

function campo(nome: string, tipo: "C" | "N", n: number, o: Opcoes = {}): Campo {
  return {
    nome,
    tipo,
    tamanho: { modo: o.modo ?? "exato", n },
    decimais: o.decimais ?? 0,
    ...(o.dominio ? { dominio: o.dominio.split("|") } : {}),
    vazioPermitido: o.vazio ?? false,
    requerimento: o.req ?? false,
  };
}

const C = (nome: string, n: number, o?: Opcoes) => campo(nome, "C", n, o);
const N = (nome: string, n: number, o?: Opcoes) => campo(nome, "N", n, o);
const MAX = { modo: "max" } as const;
const MAX_REQ = { modo: "max", req: true } as const;
const REQ = { req: true } as const;
const DOC = { dominio: "1|2", req: true } as const;
const SIM_NAO = { dominio: "0|1" } as const;

const tipoDocumento = (codigo: CodigoTabela) => C("tipo_documento", 3, { dominio: codigo });
const municipio = C("codigo_municipio", 3);
const referencia = N("referencia", 6);

/** Campos 2 a 7 de 992, 993, 994 e 995: a chave da destinação. */
const CABECALHO_DESTINACAO = [
  municipio,
  N("exercicio", 6),
  C("orgao", 2),
  C("unidade", 4, MAX),
  N("data_inclusao", 8),
  C("renavam", 11),
] as const;

function tabela(codigo: CodigoTabela, prefixo: string, nome: string, campos: Campo[]): Tabela {
  return { codigo, prefixo, nome, campos: [tipoDocumento(codigo), ...campos, referencia] };
}

export const LAYOUT_2026: Layout = {
  exercicio: 2026,
  tabelas: {
    "989": tabela("989", "VM", "Veículos Municipais", [
      municipio,
      C("renavam", 11),
      C("placa", 7, REQ),
      C("chassi", 17),
      C("tipo_doc_proprietario", 1, DOC),
      C("doc_proprietario", 25, MAX_REQ),
      C("nome_proprietario", 60, MAX_REQ),
      C("cidade_emplacamento", 20, MAX_REQ),
      C("uf_emplacamento", 2, REQ),
      N("ano_fabricacao", 4),
      N("ano_modelo", 4),
      C("marca", 20, MAX),
      C("modelo_versao", 30, MAX),
      C("cor", 15, MAX_REQ),
      C("tipo_combustivel", 1, { dominio: "G|E|D|F|N|T|L|H" }),
      C("tipo_veiculo", 1, { dominio: "A|B|C|D|E|F|G|H|I|Z" }),
      C("vinculacao", 1, { dominio: "P|L|C" }),
      C("tombo", 20, { vazio: true }),
      N("situacao", 1, { dominio: "1|2|3|4|5|6|7" }),
      N("odometro", 6, MAX),
    ]),
    "990": tabela("990", "VL", "Veículos Locados", [
      municipio,
      C("cpf_gestor_contrato", 11),
      C("numero_contrato", 15, MAX),
      N("data_contrato", 8),
      C("renavam", 11),
      C("tipo_doc_locador", 1, DOC),
      C("doc_locador", 25, MAX),
      C("nome_locador", 60, MAX),
      N("forma_cobranca", 1, { dominio: "1|2|3|4|5|6" }),
      N("custo_unitario", 10, { modo: "max", decimais: 2, req: true }),
      N("inclui_manutencao", 1, SIM_NAO),
      N("inclui_motorista", 1, SIM_NAO),
      N("inclui_combustivel", 1, SIM_NAO),
    ]),
    "991": tabela("991", "VC", "Veículos Cedidos por Terceiros", [
      municipio,
      C("numero_termo", 15, MAX),
      N("data_termo", 8),
      C("renavam", 11),
      C("municipio_cedente", 3, { vazio: true }),
      N("inicio_vigencia", 8),
      N("fim_previsto", 8, REQ),
      C("cpf_cessionario", 11),
      C("nome_cessionario", 60, MAX),
      C("objeto", 255, MAX),
    ]),
    "992": tabela("992", "DV", "Destinação de Veículos", [
      ...CABECALHO_DESTINACAO,
      N("odometro", 6, MAX),
      N("finalidade", 1, { dominio: "0|1|2|3|4|5|6|7|8|9" }),
    ]),
    "993": tabela("993", "BV", "Baixa na Destinação", [
      ...CABECALHO_DESTINACAO,
      N("data_baixa", 8),
      N("motivo", 1, { dominio: "1|2|3|4|5|6" }),
      N("odometro", 6, MAX),
    ]),
    "994": tabela("994", "CV", "Controle de Abastecimento", [
      ...CABECALHO_DESTINACAO,
      N("data_abastecimento", 8),
      N("odometro", 6, MAX),
      C("combustivel", 1, { dominio: "G|E|D|N|L" }),
      N("unidade_medida", 1, { dominio: "1|2|3" }),
      N("quantidade", 10, { modo: "max", decimais: 3 }),
      N("preco_unitario", 10, { modo: "max", decimais: 2 }),
      N("valor_total", 10, { modo: "max", decimais: 2 }),
      N("tipo_pagamento", 1, { dominio: "1|2|3|4" }),
      C("tipo_doc_fornecedor", 1, DOC),
      C("doc_fornecedor", 25, MAX_REQ),
      C("nome_fornecedor", 60, MAX_REQ),
      C("cpf_responsavel", 11),
      C("nome_responsavel", 60, MAX),
    ]),
    "995": tabela("995", "CM", "Controle de Manutenção", [
      ...CABECALHO_DESTINACAO,
      C("numero_os", 10, MAX),
      N("data_os", 8),
      N("odometro", 6, MAX),
      C("tipo_doc_prestador", 1, DOC),
      C("doc_prestador", 25, MAX_REQ),
      C("nome_prestador", 60, MAX_REQ),
      N("valor_total", 10, { modo: "max", decimais: 2 }),
      C("descricao", 255, MAX),
      N("data_empenho", 8),
      C("numero_empenho", 8, MAX),
      C("cpf_responsavel", 11),
      C("nome_responsavel", 60, MAX),
    ]),
  },
};

/** O manual que o layout acima segue (docs/tce-ce-sim-frota.md). Mostrado em T84. */
export const MANUAL_2026 = {
  nome: "SIM 2026 · Municípios",
  portaria: "Portaria 1227/2025, atualizada pela 130/2026, de 02/03/2026",
  conferidoEm: "2026-12-02",
} as const;
