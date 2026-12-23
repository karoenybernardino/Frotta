// Multas, licenciamento, sinistros, despesas, peças e leilão (RF09, RF10, RF18, RF19, RF04). Sem banco.
import { z } from "zod";
import { data, decimal, opcional, texto } from "@/lib/frota/comum";

export const GRAVIDADES = { leve: "Leve", media: "Média", grave: "Grave", gravissima: "Gravíssima" } as const;
export const SITUACOES_MULTA = { indicar: "Indicar condutor", pagar: "Pagar ou recorrer", recurso: "Em recurso", concluida: "Paga" } as const;
export const TIPOS_VENCIMENTO = { licenciamento: "Licenciamento (CRLV)", seguro: "Seguro" } as const;
export const TIPOS_SINISTRO = { acidente: "Acidente", furto: "Furto", roubo: "Roubo" } as const;
export const TIPOS_DESPESA = { pedagio: "Pedágio", estacionamento: "Estacionamento", lavagem: "Lavagem", outra: "Outra" } as const;
export const CATEGORIAS_PECA = { filtros: "Filtros e óleo", freios: "Freios", motor: "Motor", eletrica: "Elétrica", suspensao: "Suspensão", pneus: "Pneus", outros: "Outros" } as const;
export const UNIDADES_PECA = { unidade: "unidade", litro: "litro", jogo: "jogo", metro: "metro" } as const;
export const MOTIVOS_LEILAO = { inservivel: "Inservível", antieconomico: "Antieconômico" } as const;

/** Reparo sem seguro acima de 40% do valor de mercado (Manual de Fortaleza). */
export const FRACAO_INSERVIVEL = 0.4;
export const inservivel = (menorOrcamento: number | null, valorMercado: number | null, seguro: boolean) =>
  !seguro && !!menorOrcamento && !!valorMercado && menorOrcamento > valorMercado * FRACAO_INSERVIVEL;

export const codigoSinistro = (s: { ano: number; numero: number }) => `SIN-${s.ano}-${String(s.numero).padStart(3, "0")}`;

type Nivel = "ok" | "aviso" | "erro";
/** Situação de um vencimento ou prazo a `dias` de hoje. */
export const situacaoPrazo = (dias: number): { nivel: Nivel; rotulo: string } =>
  dias < 0
    ? { nivel: "erro", rotulo: `Venceu há ${-dias} ${dias === -1 ? "dia" : "dias"}` }
    : dias <= 30
      ? { nivel: dias <= 5 ? "erro" : "aviso", rotulo: dias === 0 ? "Vence hoje" : `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}` }
      : { nivel: "ok", rotulo: "Em dia" };

const id = z.guid("Escolha na lista.");
const umDe = <T extends Record<string, string>>(o: T, falta: string) => z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]], falta);
const quantia = (erro: string) => decimal(2, erro);

export const esquemaMulta = z.object({
  veiculo: id,
  auto: texto(3, 20, "Informe o número do auto."),
  data: data("Informe a data da infração."),
  hora: z.iso.time("Informe a hora."),
  local: texto(3, 120, "Informe o local."),
  codigo: texto(3, 10, "Informe o código da infração."),
  descricao: texto(3, 120, "Descreva a infração."),
  gravidade: umDe(GRAVIDADES, "Escolha a gravidade."),
  valor: quantia("Informe o valor, como 130,16."),
  orgao: texto(2, 60, "Informe o órgão autuador."),
  recebida: data("Informe quando a notificação chegou."),
});
export const esquemaIndicacao = z.object({ id, condutor: id });
export const esquemaRecurso = z.object({ id, motivo: texto(20, 500, "Escreva o motivo com pelo menos 20 letras.") });
export const esquemaPagamento = z.object({ id, data: data("Informe a data do pagamento."), comprovante: texto(3, 60, "Informe o comprovante.") });
export const esquemaVencimento = z.object({
  veiculo: id,
  tipo: umDe(TIPOS_VENCIMENTO, "Escolha o documento."),
  vence: data("Informe o vencimento."),
  comprovante: texto(3, 60, "Informe o número do comprovante."),
});
export const esquemaSinistro = z.object({
  veiculo: id,
  tipo: umDe(TIPOS_SINISTRO, "Escolha o que foi."),
  data: data(),
  local: texto(3, 120, "Informe o local."),
  condutor: z.union([z.literal(""), id]).default(""),
  testemunhas: opcional(300),
  boletim: texto(5, 40, "Informe o número do boletim de ocorrência."),
  descricao: texto(20, 1000, "Conte o que houve em pelo menos 20 letras."),
  seguro: z.enum(["sim", "nao"], "Diga se o seguro foi acionado."),
});
export const esquemaOrcamento = z.object({ id, oficina: texto(2, 60, "Informe a oficina."), valor: quantia("Informe o valor."), data: data() });
export const esquemaEncerramento = z.object({ id });
export const esquemaDespesa = z.object({
  veiculo: id,
  tipo: umDe(TIPOS_DESPESA, "Escolha o tipo."),
  data: data(),
  valor: quantia("Use o formato 45,00."),
  fornecedor: opcional(60),
  comprovante: texto(3, 60, "Informe o comprovante."),
});
export const esquemaCancelamento = z.object({ id, motivo: texto(10, 300, "Explique o motivo com pelo menos 10 letras.") });
export const esquemaPeca = z.object({
  nome: texto(2, 60, "Digite o nome da peça."),
  codigo: texto(1, 30, "Informe o código ou a referência."),
  categoria: umDe(CATEGORIAS_PECA, "Escolha a categoria."),
  unidade: umDe(UNIDADES_PECA, "Escolha a unidade."),
  minimo: z.union([z.literal(""), quantia("Informe o saldo mínimo.")]).default(""),
  marca: opcional(40),
  local: opcional(40),
});
export const esquemaEntradaPeca = z.object({
  peca: id,
  quantidade: quantia("Informe a quantidade."),
  valor: quantia("Informe o valor unitário."),
  nota: texto(1, 30, "Informe o número da nota fiscal."),
  fornecedor: id,
  data: data("Informe a data da nota."),
});
export const esquemaSaidaPeca = z.object({ peca: id, quantidade: quantia("Informe a quantidade."), os: id, retirado: texto(2, 60, "Diga quem retirou.") });
export const esquemaProcesso = z.object({ veiculo: id, motivo: umDe(MOTIVOS_LEILAO, "Escolha o motivo."), laudo: texto(1, 30, "Informe o número do laudo."), data: data("Informe a data do laudo.") });
export const esquemaEdicaoProcesso = esquemaProcesso.omit({ veiculo: true }).extend({ id });
export const esquemaAvaliacao = z.object({ id, valor: quantia("Informe o valor, como 18500,00."), data: data() });
export const esquemaLeilao = z.object({
  id,
  edital: texto(1, 30, "Informe o número do edital."),
  data: data("Informe a data do leilão."),
  arrematante: texto(2, 80, "Informe o arrematante."),
  valor: quantia("Informe o valor arrematado."),
});
