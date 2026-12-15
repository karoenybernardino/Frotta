// Listas de valores do SIM (tabelas 989 a 995) com o texto de tela. Os códigos batem com layout-2026.ts.
export const TIPOS_DOC = { "1": "CNPJ", "2": "CPF" } as const;

export const COMBUSTIVEIS = {
  G: "Gasolina", E: "Etanol", D: "Diesel", F: "Flex", N: "Gasolina e GNV", T: "Etanol e GNV", L: "Elétrico", H: "Híbrido",
} as const;

export const TIPOS_VEICULO = {
  A: "Automóvel", B: "Caminhonete", C: "Utilitário", D: "Moto", E: "Quadriciclo",
  F: "Caminhão", G: "Trator", H: "Reboque", I: "Ônibus ou micro-ônibus", Z: "Outros",
} as const;

export const VINCULACOES = { P: "Próprio", L: "Locado", C: "Cedido" } as const;

export const SITUACOES = {
  "1": "Em uso", "2": "Cedido para terceiros", "3": "Ocioso", "4": "Sucata",
  "5": "Alienado", "6": "Devolvido ao locador", "7": "Devolvido ao cedente",
} as const;

export const FINALIDADES = {
  "1": "Transporte escolar", "2": "Transporte de pacientes", "3": "Transporte de servidores", "4": "Guarda municipal",
  "5": "Autarquia de trânsito", "6": "Trabalho pesado", "7": "Coleta de resíduos", "8": "Garagem (ocioso)",
  "9": "Pátio (sucata)", "0": "Outras",
} as const;

export const MOTIVOS_BAIXA = {
  "1": "Fim da locação", "2": "Mudança de unidade", "3": "Mudança de finalidade",
  "4": "Fim da cessão", "5": "Alienação (leilão, venda, doação)", "6": "Cessão a terceiros",
} as const;

export const FORMAS_COBRANCA = {
  "2": "por mês", "1": "por km", "3": "por quinzena", "4": "por semana", "5": "por dia", "6": "por hora",
} as const;

/** Tabela 994: combustível que sai no abastecimento (a 989 também aceita F, T e H no cadastro). */
export const COMBUSTIVEIS_994 = { G: "Gasolina", E: "Etanol", D: "Diesel", N: "GNV", L: "Elétrico" } as const;

export const UNIDADES_MEDIDA = { "1": "Litro", "2": "m³", "3": "kWh" } as const;

export const PAGAMENTOS = {
  "1": "Autorização para faturamento mensal", "2": "Cartão combustível", "3": "Cartão corporativo", "4": "Suprimento de fundos",
} as const;

/** Códigos de uma lista como tupla, para z.enum. */
export const codigos = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
