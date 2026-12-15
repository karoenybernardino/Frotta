// Ordem de serviço (995): esquema do formulário. Sem banco.
// As travas de empenho prévio, destinação, hodômetro, oficina e duplicidade são do banco (supabase/migrations/…manutencao).
import { z } from "zod";
import { cpfValido } from "@/lib/abastecimento/abastecimento";
import { data, decimal, inteiro, numeros, texto } from "@/lib/frota/comum";

export const SITUACOES_OS = { aberta: "Aberta", concluida: "Concluída", cancelada: "Cancelada" } as const;

const linha = {
  odometro: inteiro(999999, "O SIM aceita hodômetro até 999.999 km."),
  valor_total: decimal(2, "Digite o valor como 2.310,00 (até 2 casas, maior que zero)."),
  descricao: texto(1, 255, "Descreva o serviço feito."),
};

export const esquemaOrdem = z.object({
  numero: texto(1, 10, "Digite o número da ordem (até 10 caracteres)."),
  data_os: data("Informe a data da ordem."),
  fornecedor_id: z.guid("Escolha a oficina."),
  numero_empenho: texto(1, 8, "Digite o número da nota de empenho (até 8 caracteres)."),
  data_empenho: data("Informe a data do empenho."),
  cpf_responsavel: numeros(/^\d{11}$/, "O CPF tem 11 números.").refine(cpfValido, "O CPF não é válido. Confira os números."),
  nome_responsavel: texto(2, 60, "Digite o nome do responsável."),
  veiculo_id: z.guid("Escolha o veículo."),
  ...linha,
});
export type DadosOrdem = z.infer<typeof esquemaOrdem>;

export const esquemaLinha = z.object({ os_id: z.guid(), veiculo_id: z.guid("Escolha o veículo."), ...linha });

/** Total da ordem: soma dos veículos em centavos, sem passar por número decimal. */
export function somarValores(valores: string[]) {
  const centavos = valores.reduce((s, v) => {
    const [i = "0", f = ""] = v.split(".");
    return s + BigInt(i + f.padEnd(2, "0").slice(0, 2));
  }, 0n);
  const t = centavos.toString().padStart(3, "0");
  return `${t.slice(0, -2)}.${t.slice(-2)}`;
}
