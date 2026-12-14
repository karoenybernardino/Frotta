import "server-only";
// Texto de cada ficha em PDF. Cada parte da frota acrescenta o seu tipo de dono.
import { precosEmTexto, TIPOS_FORNECEDOR } from "@/lib/frota/apoio";
import { br } from "@/lib/frota/comum";
import { COMBUSTIVEIS, FORMAS_COBRANCA, SITUACOES, TIPOS_DOC, TIPOS_VEICULO, VINCULACOES } from "@/lib/sim/dominios";
import type { clienteSessao } from "@/lib/supabase/servidor";

type Banco = NonNullable<Awaited<ReturnType<typeof clienteSessao>>>;
type Ficha = { titulo: string; paragrafos: string[] } | null;

async function fornecedor(supabase: Banco, id: string): Promise<Ficha> {
  const [f, contratos] = await Promise.all([
    supabase.from("fornecedores").select("*").eq("id", id).maybeSingle(),
    supabase.from("contratos").select("numero, inicio, fim, precos").eq("fornecedor_id", id).order("inicio"),
  ]);
  if (!f.data) return null;
  const d = f.data;
  return {
    titulo: `Ficha do fornecedor ${d.nome}`.slice(0, 200),
    paragrafos: [
      `Tipo: ${TIPOS_FORNECEDOR[d.tipo as keyof typeof TIPOS_FORNECEDOR]}`,
      `${TIPOS_DOC[d.tipo_doc as "1" | "2"]}: ${d.documento}`,
      `Contato: ${d.contato || "não informado"}. Telefone: ${d.telefone || "não informado"}. E-mail: ${d.email || "não informado"}.`,
      `Situação: ${d.ativo ? "ativo" : "desativado"}`,
      ...(d.observacao ? [`Observações: ${d.observacao}`] : []),
      ...(contratos.data ?? []).map((c) => `Contrato ${c.numero}: de ${br(c.inicio)} a ${br(c.fim)}. ${precosEmTexto(c.precos)}.`),
    ],
  };
}

async function veiculo(supabase: Banco, id: string): Promise<Ficha> {
  const [cadastro, situacao] = await Promise.all([
    supabase.from("veiculos").select("*").eq("id", id).maybeSingle(),
    supabase.from("veiculos_situacao").select("situacao, uo_nome, ultima_leitura").eq("id", id).maybeSingle(),
  ]);
  const v = cadastro.data;
  if (!v) return null;
  const s = situacao.data;
  return {
    titulo: `Ficha do veículo ${v.placa ?? v.modelo}`,
    paragrafos: [
      `${v.marca} ${v.modelo}, ${v.ano_fabricacao}/${v.ano_modelo}, ${TIPOS_VEICULO[v.tipo_veiculo as keyof typeof TIPOS_VEICULO]}, cor ${v.cor || "não informada"}.`,
      `Placa: ${v.placa ?? "sem placa"}. RENAVAM: ${v.renavam ?? "sem RENAVAM"}. Chassi: ${v.chassi || "não informado"}.`,
      `Combustível: ${COMBUSTIVEIS[v.combustivel as keyof typeof COMBUSTIVEIS]}. Vínculo: ${VINCULACOES[v.vinculacao as keyof typeof VINCULACOES]}.`,
      `Proprietário: ${v.nome_proprietario || "não informado"} (${TIPOS_DOC[v.tipo_doc_proprietario as "1" | "2"]} ${v.doc_proprietario || "não informado"}).`,
      `Tombo: ${v.tombo || "não informado"}. Entrou na frota em ${br(v.data_entrada)}.`,
      `Situação: ${s?.situacao ? SITUACOES[s.situacao as keyof typeof SITUACOES] : "sem destinação"}. Secretaria: ${s?.uo_nome ?? "nenhuma"}.`,
      `Última leitura do hodômetro: ${(s?.ultima_leitura ?? v.odometro).toLocaleString("pt-BR")} km.`,
    ],
  };
}

const sim = (b: boolean) => (b ? "sim" : "não");
const placaDe = (v: unknown) => (v as { placa: string | null } | null)?.placa ?? "sem placa";

async function locacao(supabase: Banco, id: string): Promise<Ficha> {
  const { data: l } = await supabase.from("locacoes").select("*, veiculos(placa)").eq("id", id).maybeSingle();
  if (!l) return null;
  return {
    titulo: `Contrato de locação ${l.numero}`,
    paragrafos: [
      `Veículo: ${placaDe(l.veiculos)}. Data do contrato: ${br(l.data_contrato)}.${l.fim ? ` Vale até ${br(l.fim)}.` : ""}`,
      `Locador: ${l.nome_locador} (${TIPOS_DOC[l.tipo_doc_locador as "1" | "2"]} ${l.doc_locador}).`,
      `Cobrança: R$ ${Number(l.custo_unitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ${FORMAS_COBRANCA[l.forma_cobranca as keyof typeof FORMAS_COBRANCA]}.`,
      `Franquia: ${l.franquia_km ? `${l.franquia_km.toLocaleString("pt-BR")} km por mês` : "sem franquia"}.`,
      `Inclui manutenção: ${sim(l.inclui_manutencao)}. Motorista: ${sim(l.inclui_motorista)}. Combustível: ${sim(l.inclui_combustivel)}.`,
    ],
  };
}

async function cessao(supabase: Banco, id: string): Promise<Ficha> {
  const { data: c } = await supabase.from("cessoes").select("*, veiculos(placa)").eq("id", id).maybeSingle();
  if (!c) return null;
  return {
    titulo: `Termo de cessão ${c.numero}`,
    paragrafos: [
      `Veículo: ${placaDe(c.veiculos)}. Data do termo: ${br(c.data_termo)}.`,
      `Quem cedeu: ${c.quem_cedeu}. Vigência de ${br(c.inicio)} a ${br(c.fim_previsto)}.`,
      `Responsável pelo recebimento: ${c.nome_cessionario}.`,
      `Objeto: ${c.objeto}`,
    ],
  };
}

export const FICHAS = { fornecedor, veiculo, locacao, cessao };
export type DonoFicha = keyof typeof FICHAS;
