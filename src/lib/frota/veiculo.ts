// Cadastro do veículo igual ao CRLV (T12, tabela 989). Sem banco.
import { z } from "zod";
import { codigos, COMBUSTIVEIS, TIPOS_DOC, TIPOS_VEICULO, VINCULACOES } from "@/lib/sim/dominios";
import { data, decimal, inteiro, opcional } from "./comum";

export const MEDIDORES = { km: "Hodômetro (km)", h: "Horímetro (horas)", "2": "Os dois" } as const;

const maiusculas = (max: number) => opcional(max).transform((v) => v.toUpperCase());

/** Campo que pode ficar em branco: vazio vira null no banco. */
const talvez = <T extends z.ZodType>(esquema: T) => z.union([z.literal("").transform(() => null), esquema]).default(null);

export const esquemaVeiculo = z
  .object({
    renavam: talvez(z.string().trim().regex(/^\d{11}$/, "O RENAVAM tem 11 números.")),
    placa: talvez(
      z
        .string()
        .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
        .pipe(z.string().regex(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/, "A placa é como ABC1234 ou ABC1D23.")),
    ),
    chassi: maiusculas(17),
    marca: z.string().trim().min(1, "Digite a marca.").max(20, "A marca tem até 20 letras."),
    modelo: z.string().trim().min(1, "Digite o modelo.").max(30, "O modelo tem até 30 letras."),
    cor: opcional(15),
    ano_fabricacao: inteiro(2100, "Ano de fabricação inválido.").pipe(z.number().min(1900, "Ano de fabricação inválido.")),
    ano_modelo: inteiro(2101, "Ano do modelo inválido."),
    combustivel: z.enum(codigos(COMBUSTIVEIS)),
    tipo_veiculo: z.enum(codigos(TIPOS_VEICULO)),
    tipo_doc_proprietario: z.enum(codigos(TIPOS_DOC)),
    doc_proprietario: z.string().transform((v) => v.replace(/[.\-/\s]/g, "")).pipe(z.string().regex(/^\d*$/, "O documento tem só números.")),
    nome_proprietario: opcional(60),
    cidade_emplacamento: opcional(20),
    uf_emplacamento: maiusculas(2),
    vinculacao: z.enum(codigos(VINCULACOES)),
    tombo: opcional(20),
    adesivado: z.stringbool().default(false),
    forma_aquisicao: opcional(60),
    data_aquisicao: talvez(data()),
    nota_fiscal: opcional(30),
    valor_aquisicao: talvez(decimal(2, "Digite o valor como 85.000,00.")),
    valor_mercado: talvez(decimal(2, "Digite o valor como 60.000,00.")),
    medidor: z.enum(["km", "h", "2"]),
    odometro: inteiro(999999, "O hodômetro tem até 6 números."),
    horimetro: talvez(inteiro(999999, "O horímetro tem até 6 números.")),
    capacidade_tanque: talvez(inteiro(9999, "Capacidade do tanque inválida.").pipe(z.number().min(1, "Capacidade do tanque inválida."))),
    lugares: talvez(inteiro(100, "Lugares de 1 a 100.").pipe(z.number().min(1, "Lugares de 1 a 100."))),
    data_entrada: data("Informe quando o veículo entrou na frota."),
    ja_no_sim: z.stringbool().default(false),
  })
  .superRefine((v, ctx) => {
    const erro = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.ano_modelo !== v.ano_fabricacao && v.ano_modelo !== v.ano_fabricacao + 1) {
      erro("ano_modelo", "O ano do modelo é o de fabricação ou o seguinte.");
    }
    // Sem RENAVAM é máquina: não vai ao SIM, o resto pode faltar.
    if (!v.renavam) return;
    if (!v.placa) erro("placa", "Digite a placa.");
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(v.chassi)) erro("chassi", "O chassi tem 17 caracteres, sem as letras I, O e Q.");
    for (const [campo, nome] of [["cor", "a cor"], ["nome_proprietario", "o proprietário"], ["cidade_emplacamento", "a cidade"]] as const) {
      if (!v[campo]) erro(campo, `Digite ${nome}, como está no CRLV.`);
    }
    if (!/^[A-Z]{2}$/.test(v.uf_emplacamento)) erro("uf_emplacamento", "A UF tem duas letras.");
    if (v.doc_proprietario.length !== (v.tipo_doc_proprietario === "1" ? 14 : 11)) erro("doc_proprietario", "O CNPJ tem 14 números e o CPF, 11.");
  });
