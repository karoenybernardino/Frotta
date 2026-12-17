import "server-only";
// Texto de cada ficha em PDF. Cada parte da frota acrescenta o seu tipo de dono.
import { precosEmTexto, TIPOS_FORNECEDOR } from "@/lib/frota/apoio";
import { dataHora } from "@/lib/auditoria/auditoria";
import { CAMPOS, cpfMascarado, type Campo, type TabelaCorrigivel } from "@/lib/correcao/correcao";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br, um } from "@/lib/frota/comum";
import { cnhPorFinal, COMBUSTIVEL_NIVEL, cpfPorMeio, CURSOS, ITENS, TIPOS_TRANSFERENCIA, VINCULOS } from "@/lib/condutores/condutores";
import { diaHoraLocal, ESPECIAIS, TIPOS_PEDIDO } from "@/lib/uso/uso";
import { TIPOS as TIPOS_CAIXA } from "@/lib/caixa/caixa";
import { prazoDeEnvio } from "@/lib/sim/prazo";
import { COMBUSTIVEIS, COMBUSTIVEIS_994, FINALIDADES, FORMAS_COBRANCA, MOTIVOS_BAIXA, PAGAMENTOS, SITUACOES, TIPOS_DOC, TIPOS_VEICULO, UNIDADES_MEDIDA, VINCULACOES } from "@/lib/sim/dominios";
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

type Destinado = { placa: string | null; marca: string; modelo: string };

async function destinacao(supabase: Banco, id: string): Promise<Ficha> {
  const { data: d } = await supabase
    .from("destinacoes")
    .select("*, veiculos(placa, marca, modelo), unidades_orcamentarias(codigo, nome, orgaos(codigo, nome))")
    .eq("id", id)
    .maybeSingle();
  if (!d) return null;
  const v = d.veiculos as Destinado;
  const u = d.unidades_orcamentarias as { codigo: string; nome: string; orgaos: { codigo: string; nome: string } };
  return {
    titulo: `Termo de destinação de ${v.placa ?? v.modelo}`,
    paragrafos: [
      `O veículo ${v.marca} ${v.modelo}, placa ${v.placa ?? "sem placa"}, fica destinado à unidade ${u.orgaos.codigo}.${u.codigo} ${u.nome}, do órgão ${u.orgaos.nome}.`,
      `Data de inclusão: ${br(d.data_inclusao)}. Exercício: ${d.exercicio}. Hodômetro: ${d.odometro.toLocaleString("pt-BR")} km.`,
      `Finalidade: ${FINALIDADES[d.finalidade as keyof typeof FINALIDADES]}.`,
    ],
  };
}

async function baixa(supabase: Banco, id: string): Promise<Ficha> {
  const { data: b } = await supabase
    .from("baixas")
    .select("*, veiculos(placa, marca, modelo), destinacoes(data_inclusao, unidades_orcamentarias(nome))")
    .eq("id", id)
    .maybeSingle();
  if (!b) return null;
  const v = b.veiculos as Destinado;
  const d = b.destinacoes as { data_inclusao: string; unidades_orcamentarias: { nome: string } };
  return {
    titulo: `Termo de baixa de ${v.placa ?? v.modelo}`,
    paragrafos: [
      `O veículo ${v.marca} ${v.modelo}, placa ${v.placa ?? "sem placa"}, deixa a destinação na unidade ${d.unidades_orcamentarias.nome}, iniciada em ${br(d.data_inclusao)}.`,
      `Data da baixa: ${br(b.data)}. Motivo: ${MOTIVOS_BAIXA[b.motivo as keyof typeof MOTIVOS_BAIXA]}. Hodômetro: ${b.odometro.toLocaleString("pt-BR")} km.`,
    ],
  };
}

async function abastecimento(supabase: Banco, id: string): Promise<Ficha> {
  const { data: a } = await supabase
    .from("abastecimentos")
    .select("*, quantidade::text, preco_unitario::text, valor_total::text, veiculos(placa, marca, modelo), fornecedores(nome, tipo_doc, documento)")
    .eq("id", id)
    .maybeSingle();
  if (!a) return null;
  const v = a.veiculos as Destinado;
  const f = um(a.fornecedores as { nome: string; tipo_doc: string; documento: string } | { nome: string; tipo_doc: string; documento: string }[]);
  const reais = (n: string) => `R$ ${n.replace(".", ",")}`;
  return {
    titulo: `Comprovante de abastecimento de ${v.placa ?? v.modelo}`,
    paragrafos: [
      `Veículo: ${v.marca} ${v.modelo}, placa ${v.placa ?? "sem placa"}. Data: ${br(a.data)}${a.hora ? ` às ${String(a.hora).slice(0, 5)}` : ""}. Hodômetro: ${a.odometro.toLocaleString("pt-BR")} km.`,
      `${COMBUSTIVEIS_994[a.combustivel as keyof typeof COMBUSTIVEIS_994]}: ${a.quantidade.replace(".", ",")} ${UNIDADES_MEDIDA[a.unidade_medida as keyof typeof UNIDADES_MEDIDA]}, a ${reais(a.preco_unitario)}. Valor total: ${reais(a.valor_total)}.`,
      `Pagamento: ${PAGAMENTOS[a.tipo_pagamento as keyof typeof PAGAMENTOS]}. Fornecedor: ${f?.nome ?? "não informado"}.`,
      // CPF só com os três dígitos do meio: o documento circula fora do sistema.
      `Servidor que abasteceu: ${a.nome_responsavel}, CPF ***.${a.cpf_responsavel.slice(3, 6)}.***-**.${a.empenho ? ` Empenho: ${a.empenho}.` : ""}`,
      ...(a.cancelado_em ? [`Lançamento cancelado: ${a.motivo_cancelamento}.`] : []),
    ],
  };
}

async function ordemServico(supabase: Banco, id: string): Promise<Ficha> {
  const [o, linhas] = await Promise.all([
    supabase.from("ordens_servico").select("*, fornecedores(nome, tipo_doc, documento)").eq("id", id).maybeSingle(),
    supabase
      .from("os_veiculos")
      .select("odometro, valor_total::text, descricao, veiculos(placa, marca, modelo)")
      .eq("os_id", id)
      .is("cancelado_em", null)
      .order("criado_em"),
  ]);
  if (!o.data) return null;
  const d = o.data;
  const f = um(d.fornecedores as { nome: string; tipo_doc: string; documento: string } | { nome: string; tipo_doc: string; documento: string }[] | null);
  const reais = (n: string) => `R$ ${n.replace(".", ",")}`;
  const veiculos = (linhas.data ?? []) as unknown as { odometro: number; valor_total: string; descricao: string; veiculos: Destinado | Destinado[] }[];
  return {
    titulo: `Ordem de serviço ${d.numero}`,
    paragrafos: [
      `Data da ordem: ${br(d.data_os)}. Situação: ${d.situacao === "concluida" ? `concluída em ${br(d.data_conclusao)}` : d.situacao === "cancelada" ? "cancelada" : "aberta"}.`,
      `Oficina: ${f?.nome ?? "não informada"}. Nota de empenho ${d.empenho_numero}, de ${br(d.empenho_data)}.`,
      ...veiculos.map((l) => {
        const v = um(l.veiculos)!;
        return `${v.marca} ${v.modelo}, placa ${v.placa ?? "sem placa"}, hodômetro ${l.odometro.toLocaleString("pt-BR")} km: ${l.descricao} Valor: ${reais(l.valor_total)}.`;
      }),
      // CPF só com os três dígitos do meio: o documento circula fora do sistema.
      `Responsável: ${d.nome_responsavel}, CPF ***.${d.cpf_responsavel.slice(3, 6)}.***-**.`,
      ...(d.cancelado_em ? [`Ordem cancelada: ${d.motivo_cancelamento}.`] : []),
    ],
  };
}

async function fechamento(supabase: Banco, id: string): Promise<Ficha> {
  const [f, pacotes] = await Promise.all([
    supabase.from("fechamentos").select("referencia, situacao, resumo, fechado_em, recebedor_nome, entrega_data").eq("id", id).maybeSingle(),
    supabase.from("pacotes_sim").select("nome, sha256, gerado_em").eq("fechamento_id", id).order("gerado_em", { ascending: false }).limit(5),
  ]);
  const d = f.data;
  if (!d) return null;
  const mes = String(d.referencia);
  const resumo = d.resumo as { tabela: string; registros: number; sha256: string }[];
  return {
    titulo: `Relatório de conferência de ${nomeMes(mes)}`,
    paragrafos: [
      `Mês: ${nomeMes(mes)}. Situação: ${d.situacao === "entregue" ? `entregue à contabilidade em ${br(d.entrega_data!)}, recebido por ${d.recebedor_nome}` : "fechado, aguardando a entrega"}.`,
      `Fechado em ${dataHora(d.fechado_em)}. Prazo da remessa ao SIM: ${br(prazoDeEnvio(mes))}.`,
      ...(resumo.length ? resumo.map((r) => `Tabela ${r.tabela}: ${r.registros} ${r.registros === 1 ? "registro" : "registros"}. SHA-256: ${r.sha256}.`) : ["Nenhum registro da frota neste mês."]),
      ...(pacotes.data ?? []).map((p) => `Arquivo ${p.nome} gerado em ${dataHora(p.gerado_em)}. SHA-256: ${p.sha256}.`),
      "O FROTTA entrega os arquivos da frota; a contabilidade junta à remessa do mês e envia pelo SIMWEB.",
    ],
  };
}

async function correcao(supabase: Banco, id: string): Promise<Ficha> {
  const { data: c } = await supabase.from("correcoes_sim").select("*, veiculos(placa, marca, modelo)").eq("id", id).maybeSingle();
  if (!c) return null;
  const v = c.veiculos as Destinado;
  const tabela = c.tabela as TabelaCorrigivel;
  const antes = c.antes as Record<string, unknown>;
  const depois = c.depois as Record<string, unknown>;
  const mostra = (campo: Campo, valor: unknown) => {
    const t = String(valor ?? "");
    return campo.tipo === "cpf" ? cpfMascarado(t) : campo.tipo === "data" ? br(t) : t.replace(".", ",");
  };
  const mudancas = CAMPOS[tabela].filter((k) => String(antes[k.nome]) !== String(depois[k.nome]));
  return {
    titulo: `Requerimento de correção da tabela ${c.tabela}`,
    paragrafos: [
      `Ao Tribunal de Contas do Estado do Ceará. Requeremos a correção de dado já enviado pelo SIM, tabela ${c.tabela}, remessa de ${nomeMes(String(c.referencia))}, veículo ${v.marca} ${v.modelo}, placa ${v.placa ?? "sem placa"}.`,
      ...mudancas.map((k) => `${k.rotulo}: enviado ${mostra(k, antes[k.nome])}; correto ${mostra(k, depois[k.nome])}.`),
      `Motivo: ${c.motivo}`,
      "O lançamento original não foi apagado nem alterado no FROTTA; este requerimento fica ligado a ele. Como a correção entra na remessa depende da orientação do TCE.",
      ...(c.protocolo_tce ? [`Protocolo no TCE: ${c.protocolo_tce}, em ${br(c.protocolo_data)}.`] : []),
      "Assinatura do responsável: ______________________________",
    ],
  };
}

// Nunca traz CPF, RG nem número completo da CNH: o PDF circula fora do sistema.
async function condutor(supabase: Banco, id: string): Promise<Ficha> {
  const { data: c } = await supabase
    .from("condutores")
    .select("nome, matricula, vinculo, cpf_meio, cnh_final, cnh_categoria, primeira_habilitacao, cnh_validade, cursos, termo_assinado_em, ativo, unidades(nome)")
    .eq("id", id)
    .maybeSingle();
  if (!c) return null;
  const un = um(c.unidades as { nome: string } | { nome: string }[] | null);
  return {
    titulo: `Ficha do condutor ${c.nome}`.slice(0, 200),
    paragrafos: [
      `Secretaria: ${un?.nome ?? "não informada"}. Matrícula ${c.matricula}. Vínculo: ${VINCULOS[c.vinculo as keyof typeof VINCULOS]}. Situação: ${c.ativo ? "ativo" : "desativado"}.`,
      `CPF ${cpfPorMeio(c.cpf_meio)}. CNH categoria ${c.cnh_categoria}, final ${cnhPorFinal(c.cnh_final).slice(-4)}, primeira habilitação em ${br(c.primeira_habilitacao)}, válida até ${br(c.cnh_validade)}.`,
      `Cursos especiais: ${c.cursos.map((k: string) => CURSOS[k as keyof typeof CURSOS]).join(", ") || "nenhum"}.`,
      `Termo de responsabilidade: ${c.termo_assinado_em ? `assinado em ${dataHora(c.termo_assinado_em)}` : "ainda não assinado"}.`,
    ],
  };
}

async function transferencia(supabase: Banco, id: string): Promise<Ficha> {
  const { data: t } = await supabase
    .from("transferencias")
    .select("*, veiculos(placa, marca, modelo), de:unidades!transferencias_de_unidade_id_entidade_id_fkey(nome), para:unidades!transferencias_para_unidade_id_entidade_id_fkey(nome), recebedor:usuarios!transferencias_recebedor_id_entidade_id_fkey(nome)")
    .eq("id", id)
    .maybeSingle();
  if (!t) return null;
  const v = um(t.veiculos as Destinado | Destinado[]) as Destinado;
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome ?? "não informado";
  return {
    titulo: `Termo de transferência ${String(t.numero).padStart(4, "0")}/${t.ano}`,
    paragrafos: [
      `Veículo ${v.marca} ${v.modelo}, placa ${v.placa ?? "sem placa"}, passa de ${nome(t.de)} para ${nome(t.para)} em ${br(t.data)}. Transferência ${TIPOS_TRANSFERENCIA[t.tipo as keyof typeof TIPOS_TRANSFERENCIA].toLowerCase()}${t.volta_em ? `, com volta em ${br(t.volta_em)}` : ""}.`,
      `Ato que autoriza: ${t.ato}. Motivo: ${t.motivo}`,
      `Estado na entrega: hodômetro ${t.odometro.toLocaleString("pt-BR")} km, tanque ${COMBUSTIVEL_NIVEL[t.combustivel as keyof typeof COMBUSTIVEL_NIVEL].toLowerCase()}. Itens: ${t.itens.map((k: string) => ITENS[k as keyof typeof ITENS]).join(", ") || "nenhum"}.`,
      `Avarias: ${t.avarias}`,
      `Quem recebe: ${nome(t.recebedor)}. ${t.situacao === "concluida" ? `Recebimento confirmado em ${dataHora(t.recebido_em)}.` : t.situacao === "cancelada" ? `Termo cancelado: ${t.cancelado_motivo}.` : "Aguardando a confirmação de quem recebe."}`,
      "Assinatura de quem entrega: ______________________________",
      "Assinatura de quem recebe: ______________________________",
    ],
  };
}

async function solicitacao(supabase: Banco, id: string): Promise<Ficha> {
  const { data: s } = await supabase.from("solicitacoes").select("*, unidades(nome)").eq("id", id).maybeSingle();
  if (!s) return null;
  const un = um(s.unidades as { nome: string } | { nome: string }[] | null);
  return {
    titulo: `Solicitação de veículo ${String(s.numero).padStart(4, "0")}`,
    paragrafos: [
      `Secretaria: ${un?.nome ?? "não informada"}. Finalidade: ${s.finalidade}. Veículo pedido: ${TIPOS_PEDIDO[s.tipo_veiculo as keyof typeof TIPOS_PEDIDO].toLowerCase()}.`,
      `Saída: ${diaHoraLocal(s.saida_em)}, de ${s.origem}. Volta: ${diaHoraLocal(s.volta_em)}. Percurso: ${s.percurso} (cerca de ${s.km_estimado} km).`,
      `Passageiros: ${s.passageiros}. Recebe no destino: ${s.responsavel_destino}.${s.carga ? ` Carga: ${s.carga}.` : ""}`,
      `Justificativa: ${s.justificativa}`,
      ...(s.especial.length ? [`Autorização especial (${s.especial.map((k: string) => ESPECIAIS[k as keyof typeof ESPECIAIS]).join("; ")}): ${s.autorizada === null ? "aguardando" : s.autorizada ? `concedida. ${s.autorizacao_obs}` : `negada. ${s.autorizacao_obs}`}`] : []),
      `Situação: ${s.situacao === "aprovada" ? "aprovada" : s.situacao === "recusada" ? `recusada. ${s.recusa_motivo}` : s.situacao === "cancelada" ? `cancelada. ${s.cancelado_motivo}` : "em análise"}.`,
      // A lista de nomes dos passageiros fica só na tela: o PDF circula fora do sistema.
    ],
  };
}

async function pedido(supabase: Banco, id: string): Promise<Ficha> {
  const [{ data: p }, { data: movimentos }] = await Promise.all([
    supabase
      .from("pedidos")
      .select("*, de:usuarios!pedidos_de_id_entidade_id_fkey(nome), para:usuarios!pedidos_para_id_entidade_id_fkey(nome), unidade:unidades!pedidos_para_unidade_id_entidade_id_fkey(nome)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("pedido_movimentos").select("acao, comentario, criado_em, de:usuarios!pedido_movimentos_de_id_entidade_id_fkey(nome)").eq("pedido_id", id).order("criado_em"),
  ]);
  if (!p) return null;
  const nome = (x: unknown) => um(x as { nome: string } | { nome: string }[] | null)?.nome ?? "";
  return {
    titulo: `Pedido ${String(p.numero).padStart(4, "0")}/${p.ano}: ${p.assunto}`.slice(0, 200),
    paragrafos: [
      `${TIPOS_CAIXA[p.tipo as keyof typeof TIPOS_CAIXA]}, prioridade ${p.prioridade}. De ${nome(p.de)} para ${nome(p.para) || `a secretaria ${nome(p.unidade)}`}.`,
      p.detalhes,
      `Prazo: ${p.prazo ? br(p.prazo) : "sem prazo"}. Precisa atÃ©: ${p.precisa_ate ? br(p.precisa_ate) : "sem data"}.`,
      ...(movimentos ?? []).map((m) => `${dataHora(m.criado_em)}: ${nome(m.de)}, ${m.acao}.${m.comentario ? ` ${m.comentario}` : ""}`),
    ],
  };
}

export const FICHAS = { fornecedor, veiculo, locacao, cessao, destinacao, baixa, abastecimento, ordem_servico: ordemServico, fechamento, correcao, condutor, transferencia, solicitacao, pedido };
export type DonoFicha = keyof typeof FICHAS;
