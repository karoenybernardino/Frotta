// Regras puras dos anexos (plano, 5.6). Sem banco.
import { z } from "zod";

const MB = 1024 * 1024;
const IMAGENS = ["image/png", "image/jpeg"];
const QUALQUER = ["application/pdf", ...IMAGENS];

// Por tipo de dono. Cada etapa acrescenta o seu aqui e no banco (app.pode_anexar).
export const CATEGORIAS = {
  entidade: {
    brasao: { rotulo: "Brasão", tipos: IMAGENS, limite: MB },
    cabecalho: { rotulo: "Imagem do cabeçalho", tipos: IMAGENS, limite: MB },
    rodape: { rotulo: "Imagem do rodapé", tipos: IMAGENS, limite: MB },
    portaria: { rotulo: "Portaria de designação", tipos: QUALQUER, limite: 10 * MB },
    modelo: { rotulo: "Documento de referência", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  fornecedor: {
    contrato: { rotulo: "Contrato", tipos: QUALQUER, limite: 10 * MB },
    aditivo: { rotulo: "Aditivo", tipos: QUALQUER, limite: 10 * MB },
    certidao: { rotulo: "Certidão", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  veiculo: {
    crlv: { rotulo: "CRLV", tipos: QUALQUER, limite: 10 * MB },
    foto: { rotulo: "Foto", tipos: IMAGENS, limite: 10 * MB },
    nota_fiscal: { rotulo: "Nota fiscal", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  locacao: {
    contrato: { rotulo: "Contrato", tipos: QUALQUER, limite: 10 * MB },
    aditivo: { rotulo: "Aditivo", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  cessao: {
    termo: { rotulo: "Termo de cessão", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  destinacao: {
    termo: { rotulo: "Termo assinado", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  // As três primeiras são provas do selo de evidência (src/lib/abastecimento/evidencia.ts).
  abastecimento: {
    nota_fiscal: { rotulo: "Cupom ou nota fiscal", tipos: QUALQUER, limite: 10 * MB },
    hodometro: { rotulo: "Foto do hodômetro", tipos: IMAGENS, limite: 10 * MB },
    bomba: { rotulo: "Foto da bomba", tipos: IMAGENS, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  ordem_servico: {
    nota_fiscal: { rotulo: "Nota fiscal do serviço", tipos: QUALQUER, limite: 10 * MB },
    empenho: { rotulo: "Nota de empenho", tipos: QUALQUER, limite: 10 * MB },
    orcamento: { rotulo: "Orçamento", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  correcao: {
    requerimento: { rotulo: "Requerimento assinado", tipos: QUALQUER, limite: 10 * MB },
    protocolo: { rotulo: "Protocolo do TCE", tipos: QUALQUER, limite: 10 * MB },
    resposta: { rotulo: "Resposta do TCE", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  fechamento: {
    recibo: { rotulo: "Recibo da contabilidade", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  condutor: {
    cnh: { rotulo: "Cópia da CNH", tipos: QUALQUER, limite: 10 * MB },
    curso: { rotulo: "Certificado de curso", tipos: QUALQUER, limite: 10 * MB },
    termo: { rotulo: "Termo de responsabilidade", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  transferencia: {
    foto: { rotulo: "Foto do veículo", tipos: IMAGENS, limite: 10 * MB },
    termo: { rotulo: "Termo assinado", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  solicitacao: {
    oficio: { rotulo: "Ofício", tipos: QUALQUER, limite: 10 * MB },
    convite: { rotulo: "Convite ou agendamento", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  pedido: {
    orcamento: { rotulo: "Orçamento", tipos: QUALQUER, limite: 10 * MB },
    comprovante: { rotulo: "Comprovante", tipos: QUALQUER, limite: 10 * MB },
    foto: { rotulo: "Foto", tipos: IMAGENS, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  multa: {
    notificacao: { rotulo: "Notificação", tipos: QUALQUER, limite: 10 * MB },
    comprovante: { rotulo: "Comprovante de pagamento", tipos: QUALQUER, limite: 10 * MB },
    outro: { rotulo: "Outro anexo", tipos: QUALQUER, limite: 10 * MB },
  },
  sinistro: {
    bo: { rotulo: "Boletim de ocorrência", tipos: QUALQUER, limite: 10 * MB },
    croqui: { rotulo: "Croqui", tipos: QUALQUER, limite: 10 * MB },
    foto: { rotulo: "Foto", tipos: IMAGENS, limite: 10 * MB },
    orcamento: { rotulo: "Orçamento", tipos: QUALQUER, limite: 10 * MB },
  },
  processo_baixa: {
    laudo: { rotulo: "Laudo", tipos: QUALQUER, limite: 10 * MB },
    avaliacao: { rotulo: "Avaliação", tipos: QUALQUER, limite: 10 * MB },
    leilao: { rotulo: "Edital e ata do leilão", tipos: QUALQUER, limite: 10 * MB },
  },
  // Comprovantes de quem abasteceu fora do QR, da nota do posto e do licenciamento e seguro.
  abastecimento_estrada: {
    comprovante: { rotulo: "Cupom ou nota fiscal", tipos: QUALQUER, limite: 10 * MB },
  },
  nota_posto: {
    nota_fiscal: { rotulo: "Nota fiscal", tipos: QUALQUER, limite: 10 * MB },
  },
  vencimento: {
    comprovante: { rotulo: "Comprovante de pagamento", tipos: QUALQUER, limite: 10 * MB },
    apolice: { rotulo: "Apólice ou CRLV", tipos: QUALQUER, limite: 10 * MB },
  },
  peca: {
    nota_fiscal: { rotulo: "Nota fiscal", tipos: QUALQUER, limite: 10 * MB },
  },
} as const;

export type Dono = keyof typeof CATEGORIAS;

export type Regra = { rotulo: string; tipos: readonly string[]; limite: number };

export const regraDe = (dono: string, categoria: string): Regra | undefined => {
  const doDono = Object.hasOwn(CATEGORIAS, dono) ? (CATEGORIAS as Record<string, Record<string, Regra>>)[dono]! : {};
  return Object.hasOwn(doDono, categoria) ? doDono[categoria] : undefined;
};

export const tamanhoLegivel = (bytes: number) =>
  bytes < MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1).replace(".", ",")} MB`;

// O tipo vem dos primeiros bytes, nunca do nome nem do que o navegador diz.
const ASSINATURAS = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
] as const;

export const tipoDoConteudo = (bytes: Uint8Array) =>
  ASSINATURAS.find(([, inicio]) => inicio.every((b, i) => bytes[i] === b))?.[0] ?? null;

// Mesma conferência antes de enviar (tamanho) e depois, no servidor (tamanho e conteúdo).
export function erroDeTamanho(regra: Regra, tamanho: number) {
  if (tamanho === 0) return "O arquivo está vazio.";
  if (tamanho > regra.limite) return `Arquivo grande demais. Use até ${tamanhoLegivel(regra.limite)}.`;
  return null;
}

export function conferirConteudo(regra: Regra, bytes: Uint8Array) {
  const tamanho = erroDeTamanho(regra, bytes.length);
  if (tamanho) return { erro: tamanho };
  const tipo = tipoDoConteudo(bytes);
  if (!tipo || !regra.tipos.includes(tipo)) {
    return { erro: regra.tipos.includes("application/pdf") ? "Envie um PDF, PNG ou JPG." : "Envie uma imagem PNG ou JPG." };
  }
  return { tipo };
}

export const esquemaEnvio = z.object({
  dono: z.enum(Object.keys(CATEGORIAS) as [Dono, ...Dono[]]),
  donoId: z.guid(),
  categoria: z.string().max(40),
  nome: z.string().trim().min(1).max(200),
});

export const esquemaRemocao = z.object({
  id: z.guid(),
  motivo: z.string().trim().min(3, "Diga o motivo da remoção.").max(500),
});
