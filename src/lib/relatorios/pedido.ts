import "server-only";
// Qual relatório a pessoa pediu, quem pode ver e como montar. A tela e o download usam o mesmo caminho.
import { hoje } from "@/lib/entidade/regras";
import { mesPedido } from "@/lib/fechamento/fechamento";
import { ultimosMeses } from "@/lib/painel/painel";
import type { clienteSessao } from "@/lib/supabase/servidor";
import { relatorioAbastecimento, relatorioSim, type Relatorio } from "./dados";
import { relatorioCondutores, relatorioEmpenho, relatorioFornecedores, relatorioFrota, relatorioManutencoes, relatorioNotas, relatorioTanque, relatorioTrilha, relatorioUso } from "./completos";
import { relatorioEscolar } from "./escolar";
import { relatorioPrecos, relatorioScore } from "./desempenho";
import { relatorioDespesas, relatorioMultas, relatorioPecas, relatorioSinistros, relatorioVencimentos } from "./operacao";
import { relatorioAlertas, relatorioCusto, relatorioOciosos, relatorioPortal } from "./gestao";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;

const EQUIPE_GESTAO = ["gestor_geral", "controle_interno"];
const COM_PREFEITO = [...EQUIPE_GESTAO, "prefeito"];
const COM_FISCAL = [...EQUIPE_GESTAO, "fiscal_contrato"];

export const RELATORIOS = {
  abast: { nome: "Relatório de abastecimento", arquivo: "abastecimento", papeis: EQUIPE_GESTAO, filtros: ["mes", "secretaria", "veiculo"] },
  sim: { nome: "Arquivos SIM do mês", arquivo: "arquivos-sim", papeis: EQUIPE_GESTAO, filtros: ["mes"] },
  custo: { nome: "Custo por veículo", arquivo: "custo-por-veiculo", papeis: COM_PREFEITO, filtros: ["de", "mes", "secretaria", "veiculo"] },
  ociosos: { nome: "Ociosos e antieconômicos", arquivo: "ociosos", papeis: COM_PREFEITO, filtros: ["secretaria", "veiculo"] },
  alertas: { nome: "Alertas e irregularidades", arquivo: "alertas", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "secretaria", "veiculo"] },
  multas: { nome: "Multas", arquivo: "multas", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "secretaria", "veiculo", "condutor"] },
  vencimentos: { nome: "Licenciamento e seguro", arquivo: "vencimentos", papeis: EQUIPE_GESTAO, filtros: ["secretaria", "veiculo"] },
  sinistros: { nome: "Sinistros", arquivo: "sinistros", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "secretaria", "veiculo"] },
  despesas: { nome: "Outras despesas do veículo", arquivo: "outras-despesas", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "secretaria", "veiculo"] },
  pecas: { nome: "Estoque de peças", arquivo: "estoque-de-pecas", papeis: EQUIPE_GESTAO, filtros: [] },
  precos: { nome: "Preço pago × ANP", arquivo: "preco-anp", papeis: [...EQUIPE_GESTAO, "fiscal_contrato"], filtros: ["de", "mes"] },
  score: { nome: "Score de motoristas", arquivo: "score-motoristas", papeis: [...EQUIPE_GESTAO, "responsavel_transporte"], filtros: ["de", "mes", "secretaria"] },
  escolar: { nome: "Transporte escolar", arquivo: "transporte-escolar", papeis: [...EQUIPE_GESTAO, "responsavel_transporte"], filtros: ["de", "mes"] },
  frota: { nome: "Relação da frota", arquivo: "relacao-da-frota", papeis: EQUIPE_GESTAO, filtros: ["secretaria", "veiculo"] },
  notas: { nome: "Conferência de nota fiscal", arquivo: "conferencia-de-notas", papeis: COM_FISCAL, filtros: ["de", "mes", "fornecedor"] },
  uso: { nome: "Mapa diário e histórico de uso", arquivo: "uso-dos-veiculos", papeis: [...EQUIPE_GESTAO, "responsavel_transporte"], filtros: ["de", "mes", "secretaria", "veiculo", "condutor"] },
  manutencoes: { nome: "Manutenções", arquivo: "manutencoes", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "secretaria", "veiculo", "fornecedor"] },
  condutores: { nome: "Condutores", arquivo: "condutores", papeis: EQUIPE_GESTAO, filtros: ["secretaria", "condutor"] },
  fornecedores: { nome: "Fornecedores e contratos", arquivo: "fornecedores-e-contratos", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "fornecedor"] },
  tanque: { nome: "Estoque de tanque próprio", arquivo: "tanque", papeis: COM_FISCAL, filtros: ["de", "mes"] },
  trilha: { nome: "Trilha de auditoria", arquivo: "trilha-de-auditoria", papeis: ["controle_interno", "administrador"], filtros: ["de", "mes"] },
  empenho: { nome: "Gasto por empenho e por posto", arquivo: "gasto-por-empenho", papeis: EQUIPE_GESTAO, filtros: ["de", "mes", "fornecedor"] },
  portal: { nome: "Decisões do Portal da Transparência", arquivo: "portal-transparencia", papeis: COM_PREFEITO, filtros: [] },
} as const;

export type IdRelatorio = keyof typeof RELATORIOS;
export type Filtros = { rel: IdRelatorio; mes: string; de: string; secretaria: string; veiculo: string; condutor: string; fornecedor: string };

export const podeVer = (rel: IdRelatorio, papeis: string[]) => RELATORIOS[rel].papeis.some((p) => papeis.includes(p));
export const primeiroDe = (papeis: string[]) => (Object.keys(RELATORIOS) as IdRelatorio[]).find((r) => podeVer(r, papeis));

export function lerFiltros(p: Record<string, string | undefined>, padrao: IdRelatorio = "abast"): Filtros {
  const rel = p.rel && Object.hasOwn(RELATORIOS, p.rel) ? (p.rel as IdRelatorio) : padrao;
  const dia = hoje();
  const mes = mesPedido(p.mes, dia);
  // Alertas olham três meses; o custo, o mês. "de" depois do "até" volta para o "até".
  const de = p.de ? mesPedido(p.de, dia) : ["alertas", "precos", "score"].includes(rel) ? ultimosMeses(mes, 3)[0]! : mes;
  const filtros = RELATORIOS[rel].filtros as readonly string[];
  return {
    rel,
    mes,
    de: de > mes ? mes : de,
    secretaria: filtros.includes("secretaria") ? (p.secretaria ?? "") : "",
    veiculo: filtros.includes("veiculo") ? (p.veiculo ?? "") : "",
    condutor: filtros.includes("condutor") ? (p.condutor ?? "") : "",
    fornecedor: filtros.includes("fornecedor") ? (p.fornecedor ?? "") : "",
  };
}

/** Os filtros como endereço, só com o que o relatório usa. */
export function consulta(f: Filtros): string {
  const usa = RELATORIOS[f.rel].filtros as readonly string[];
  const mes = (m: string) => `${m.slice(0, 4)}-${m.slice(4)}`;
  return new URLSearchParams({
    rel: f.rel,
    ...(usa.includes("mes") ? { mes: mes(f.mes) } : {}),
    ...(usa.includes("de") ? { de: mes(f.de) } : {}),
    ...(f.secretaria ? { secretaria: f.secretaria } : {}),
    ...(f.veiculo ? { veiculo: f.veiculo } : {}),
    ...(f.condutor ? { condutor: f.condutor } : {}),
    ...(f.fornecedor ? { fornecedor: f.fornecedor } : {}),
  }).toString();
}

export function montar(supabase: Banco, f: Filtros): Promise<Relatorio | null> {
  if (f.rel === "sim") return relatorioSim(supabase, f.mes);
  if (f.rel === "custo") return relatorioCusto(supabase, f);
  if (f.rel === "ociosos") return relatorioOciosos(supabase, f);
  if (f.rel === "alertas") return relatorioAlertas(supabase, f);
  if (f.rel === "multas") return relatorioMultas(supabase, f);
  if (f.rel === "vencimentos") return relatorioVencimentos(supabase, f);
  if (f.rel === "sinistros") return relatorioSinistros(supabase, f);
  if (f.rel === "despesas") return relatorioDespesas(supabase, f);
  if (f.rel === "pecas") return relatorioPecas(supabase);
  if (f.rel === "precos") return relatorioPrecos(supabase, f);
  if (f.rel === "score") return relatorioScore(supabase, f);
  if (f.rel === "escolar") return relatorioEscolar(supabase, f);
  if (f.rel === "frota") return relatorioFrota(supabase, f);
  if (f.rel === "notas") return relatorioNotas(supabase, f);
  if (f.rel === "uso") return relatorioUso(supabase, f);
  if (f.rel === "manutencoes") return relatorioManutencoes(supabase, f);
  if (f.rel === "condutores") return relatorioCondutores(supabase, f);
  if (f.rel === "fornecedores") return relatorioFornecedores(supabase, f);
  if (f.rel === "tanque") return relatorioTanque(supabase, f);
  if (f.rel === "trilha") return relatorioTrilha(supabase, f);
  if (f.rel === "empenho") return relatorioEmpenho(supabase, f);
  if (f.rel === "portal") return relatorioPortal(supabase);
  return relatorioAbastecimento(supabase, f.mes, f.secretaria, f.veiculo);
}
