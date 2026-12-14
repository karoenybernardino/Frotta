export type CodigoTabela = "989" | "990" | "991" | "992" | "993" | "994" | "995";

export type Campo = {
  nome: string;
  tipo: "C" | "N";
  tamanho: { modo: "exato" | "max"; n: number };
  decimais: 0 | 2 | 3;
  dominio?: readonly string[];
  vazioPermitido: boolean;
  requerimento: boolean;
};

export type Tabela = { codigo: CodigoTabela; prefixo: string; nome: string; campos: readonly Campo[] };
export type Layout = { exercicio: number; tabelas: Record<CodigoTabela, Tabela> };

/** Todo valor entra como texto; decimal com ponto ("50.000"). */
export type Registro = Record<string, string>;

/** `tabela` falta só quando o nome do arquivo não diz de qual tabela ele é. */
export type ErroSim = { codigo: string; tabela?: CodigoTabela; linha: number; campo?: string; mensagem: string };

/** Manual do SIM, item 4: "ASCII MS-DOS". Vale também para a última linha. */
export const FIM_DE_LINHA = "\r\n";
