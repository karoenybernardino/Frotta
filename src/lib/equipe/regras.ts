// Regras puras da área da equipe FROTTA (plano, 5.3; quadros E02, E03, E08, E09). Sem banco.
import { z } from "zod";

export const PAPEIS_EQUIPE = {
  administrador: "Administrador",
  implantacao: "Implantação",
  suporte: "Suporte",
  financeiro: "Financeiro",
} as const;
export type PapelEquipe = keyof typeof PAPEIS_EQUIPE;

export const MODULOS = {
  combustivel: "Combustível",
  manutencao: "Manutenção",
  multas_sinistros: "Multas e sinistros",
  escolar_pacientes: "Escolar e pacientes",
} as const;
export type Modulo = keyof typeof MODULOS;

export const SITUACOES = { implantacao: "Em implantação", ativa: "Ativo", suspensa: "Acesso suspenso" } as const;
export type Situacao = keyof typeof SITUACOES;

export const TIPOS_ENTIDADE = { P: "Prefeitura", C: "Câmara" } as const;

export const PRAZOS_SUPORTE = { "1": "1 hora", "4": "4 horas", "24": "1 dia" } as const;

// Dado de cliente não vem do papel: é marcado por pessoa. O administrador sempre vê.
export const veClientes = (papel: PapelEquipe, marcado: boolean) => papel === "administrador" || marcado;

// Tabela "O que cada papel pode" (E08). O banco confere de novo.
export const PERMISSOES = [
  ["clientes", "Cadastrar cliente", ["administrador", "implantacao"]],
  ["modulos", "Ligar e desligar módulos", ["administrador", "implantacao"]],
  ["suspender", "Suspender acesso de cliente", ["administrador"]],
  ["responder", "Responder suporte", ["administrador", "implantacao", "suporte"]],
  ["faturamento", "Faturamento", ["administrador", "financeiro"]],
  ["equipe", "Gerenciar a equipe", ["administrador"]],
] as const satisfies readonly (readonly [string, string, readonly PapelEquipe[]])[];

export type Acao = (typeof PERMISSOES)[number][0];

export const pode = (papel: PapelEquipe, acao: Acao) =>
  (PERMISSOES.find(([a]) => a === acao)![2] as readonly PapelEquipe[]).includes(papel);

const texto = (min: number, max: number, mensagem: string) => z.string().trim().min(min, mensagem).max(max, `No máximo ${max} caracteres.`);
const digitos = (v: string) => v.replace(/[.\-/\s]/g, "");
const data = z.iso.date("Informe a data.");

// "1.890,50" ou "1890.50" viram "1890.50". Dinheiro viaja como texto (plano, 5.4).
const dinheiro = z
  .string()
  .trim()
  .transform((v) => (v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v))
  .pipe(z.string().regex(/^[0-9]{1,9}(\.[0-9]{1,2})?$/, "Informe um valor maior que zero."))
  .refine((v) => Number(v) > 0, "Informe um valor maior que zero.");

const contato = {
  nome: texto(3, 200, "Digite o nome da entidade."),
  cnpj: z.string().transform(digitos).pipe(z.string().regex(/^[0-9]{14}$/, "O CNPJ tem 14 números.")),
  numero: texto(1, 40, "Informe o número do contrato."),
  processo: texto(3, 80, "Informe a licitação ou dispensa."),
  inicio: data,
  fim: data,
  valor_mensal: dinheiro,
  gestor: texto(3, 200, "Informe o gestor (nome e cargo)."),
  fiscal: texto(3, 200, "Informe o fiscal do contrato."),
  endereco: texto(3, 300, "Informe o endereço."),
  telefone: texto(8, 20, "Informe o telefone."),
  habitantes: z
    .string()
    .transform((v) => v.replace(/[.\s]/g, ""))
    .pipe(z.string().regex(/^[1-9][0-9]{0,7}$|^$/, "Habitantes: só números."))
    .transform((v) => (v ? Number(v) : null)),
};

const comVigencia = (d: { inicio: string; fim: string }) => d.fim > d.inicio;
const VIGENCIA = { message: "O fim do contrato precisa ser depois do início.", path: ["fim"] };

const modulos = z.array(z.enum(Object.keys(MODULOS) as [Modulo, ...Modulo[]]));
const pessoa = texto(2, 200, "Digite o nome.");

export const esquemaCliente = z
  .object({
    tipo: z.enum(["P", "C"], "Escolha o tipo."),
    municipio_codigo: z.string().trim().regex(/^[0-9]{3}$/, "O código do município no TCE-CE tem 3 números."),
    municipio_nome: texto(2, 100, "Digite o nome do município."),
    sigla: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "A sigla tem 3 letras.")
      .refine((s) => s !== "FRT", "FRT é a sigla da equipe FROTTA."),
    ...contato,
    modulos,
    admin_nome: texto(2, 200, "Digite o nome do primeiro administrador."),
  })
  .refine(comVigencia, VIGENCIA);

export const esquemaDadosCliente = z.object({ id: z.guid(), ...contato }).refine(comVigencia, VIGENCIA);

const motivo = texto(3, 500, "Escreva o motivo.");
export const esquemaModulos = z.object({ id: z.guid(), modulos, motivo });
export const esquemaSituacaoCliente = z.object({ id: z.guid(), situacao: z.enum(["implantacao", "ativa", "suspensa"]), motivo });
export const esquemaAdminCliente = z.object({ id: z.guid(), nome: pessoa });

const papel = z.enum(Object.keys(PAPEIS_EQUIPE) as [PapelEquipe, ...PapelEquipe[]], "Escolha o papel.");
// Caixa de marcar: ausente no formulário quer dizer desmarcada.
const marcado = z.literal("on").optional().transform(Boolean);
export const esquemaPessoaEquipe = z.object({ nome: pessoa, papel, ve_clientes: marcado });
export const esquemaPapelEquipe = z.object({ id: z.guid(), papel, ve_clientes: marcado });
// Senha provisória para o administrador do cliente: o motivo vai para a trilha que ele lê.
export const esquemaNovoAcesso = z.object({
  id: z.guid(),
  motivo: texto(3, 300, "Escreva o motivo do novo acesso."),
  zerarFator: marcado,
});

export const esquemaSuporte = z.object({
  motivo: texto(3, 300, "Escreva por que a equipe precisa entrar."),
  horas: z.enum(["1", "4", "24"], "Escolha o prazo.").transform(Number),
});

export const esquemaBusca = z.object({
  busca: z.string().trim().max(100).catch(""),
  situacao: z.enum(["implantacao", "ativa", "suspensa"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
});

// ---------------------------------------------------------------------------
// Registros (E09)
// ---------------------------------------------------------------------------
export const TIPOS_REGISTRO = {
  ambiente: "Acesso ao ambiente",
  usuarios: "Usuários",
  modulos: "Módulos",
  contrato: "Contrato",
  sessao: "Sessão",
} as const;
type Tipo = keyof typeof TIPOS_REGISTRO;

const TABELAS: Record<Exclude<Tipo, "sessao" | "ambiente">, string[]> = {
  usuarios: ["usuarios", "vinculos", "unidades", "equipe"],
  modulos: ["entidade_modulos"],
  contrato: ["entidades", "entidade_contratos"],
};

export function tipoDoRegistro({ acao, alvo_tabela }: { acao: string; alvo_tabela: string | null }) {
  if (acao.startsWith("suporte.") || alvo_tabela === "autorizacoes_suporte") return TIPOS_REGISTRO.ambiente;
  const tipo = (Object.keys(TABELAS) as (keyof typeof TABELAS)[]).find((t) => TABELAS[t].includes(alvo_tabela ?? ""));
  return TIPOS_REGISTRO[tipo ?? "sessao"];
}

type Filtravel<T> = { in: (coluna: string, valores: string[]) => T; like: (coluna: string, padrao: string) => T };

export function aplicarTipo<T extends Filtravel<T>>(consulta: T, tipo: Tipo): T {
  // A autorização é do cliente; a equipe só registra a consulta.
  if (tipo === "ambiente") return consulta.like("acao", "suporte.%");
  if (tipo === "sessao") return consulta.like("acao", "sessao.%");
  return consulta.in("alvo_tabela", TABELAS[tipo]);
}

export const esquemaFiltrosRegistros = z.object({
  tipo: z.enum(Object.keys(TIPOS_REGISTRO) as [Tipo, ...Tipo[]]).optional().catch(undefined),
  cliente: z.guid().optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
});

// CSV para planilha em português: BOM, ";" e sem deixar célula virar fórmula (plano, 7).
export function csv(linhas: string[][]) {
  const celula = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  return `﻿${linhas.map((l) => `${l.map(celula).join(";")}\r\n`).join("")}`;
}

/** As quatro confirmações antes de ligar Escolar e pacientes (colunas de confirmacoes_escolar). */
export const CONFIRMACOES_ESCOLAR = {
  base_legal: "A entidade definiu a base legal.",
  aviso_publicado: "O aviso de privacidade foi publicado.",
  ripd_assinado: "O relatório de impacto foi assinado.",
  encarregado_indicado: "O encarregado de dados foi indicado.",
} as const;
