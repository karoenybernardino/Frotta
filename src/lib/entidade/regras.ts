// Dados da entidade e texto do timbrado (T95). Sem banco.
import { z } from "zod";

export const MODELOS = {
  centro: "Brasão em cima, centralizado",
  esquerda: "Brasão à esquerda",
  imagem: "Nosso timbrado pronto (imagem)",
} as const;

export type Modelo = keyof typeof MODELOS;

const texto = (min: number, max: number, falta: string) =>
  z.string().trim().min(min, falta).max(max, `Use até ${max} caracteres.`);
const numeros = (regra: RegExp, erro: string) =>
  z
    .string()
    .transform((v) => v.replace(/[.\-/()\s]/g, ""))
    .pipe(z.string().regex(regra, erro));

// Hoje no fuso do Ceará, no formato do campo de data.
export const hoje = (agora = new Date()) => agora.toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });

export const esquemaEntidade = z.object({
  nome: texto(3, 200, "Digite o nome da entidade."),
  cnpj: numeros(/^[0-9]{14}$/, "O CNPJ tem 14 números."),
  codigo_sim: z.string().trim().regex(/^[0-9]{4}$/, "O código no SIM tem quatro números."),
  responsavel_nome: texto(2, 60, "Digite o nome do responsável."),
  responsavel_cargo: texto(2, 40, "Digite o cargo do responsável."),
  responsavel_cpf: numeros(/^[0-9]{11}$/, "O CPF tem 11 números."),
  responsavel_email: z.string().trim().max(120).pipe(z.email("Digite um e-mail válido, como nome@orgao.ce.gov.br.")),
  responsavel_telefone: numeros(/^[0-9]{10,11}$/, "Digite o telefone com DDD."),
  portaria_numero: texto(1, 20, "Digite o número da portaria."),
  portaria_data: z.iso
    .date("Informe a data da portaria.")
    .refine((d) => d <= hoje(), "A portaria não pode ser de data futura."),
  modelo: z.enum(Object.keys(MODELOS) as [Modelo, ...Modelo[]], "Escolha o modelo."),
  linha2: texto(1, 100, "Digite a secretaria ou o setor."),
  rodape: texto(1, 240, "Digite o endereço e os contatos do rodapé."),
});
