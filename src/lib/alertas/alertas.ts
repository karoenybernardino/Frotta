// Alertas da central (T05): calculados do que já existe, sem tabela de alerta. Sem banco.
// Os limites abaixo são fixos nesta etapa; os configuráveis (regras_alerta) são os do abastecimento, aplicados no lançamento.
import { ALERTAS, type AlertaCodigo } from "@/lib/abastecimento/alertas";

export const DIAS_VENCIMENTO = 30;
export const DIAS_VENCIMENTO_GRAVE = 7;
export const DIAS_OS = 15;
export const DIAS_OS_GRAVE = 30;
/** CNH vencendo: 3 meses antes (requisitos). */
export const DIAS_CNH = 90;
export const TIPOS_ALERTA = ["Abastecimento", "Contrato", "Documento", "Multa", "Peça", "Sinistro", "Manutenção", "Presença no posto", "Frota ao vivo", "Tanque", "Veículo"] as const;

export type Alerta = {
  chave: string;
  tipo: (typeof TIPOS_ALERTA)[number];
  gravidade: "Grave" | "Atenção";
  titulo: string;
  texto: string;
  placa: string | null;
  secretaria: string;
  /** AAAA-MM-DD */
  quando: string;
  href: string | null;
};

const CODIGOS: Record<AlertaCodigo, [Alerta["gravidade"], string]> = {
  hodometro_repetido: ["Grave", "Hodômetro repetido"],
  duplicado: ["Grave", "Abastecimento duplicado"],
  preco_impossivel: ["Grave", "Preço impossível"],
  preco_contrato: ["Atenção", "Preço acima do contratado"],
  intervalo: ["Atenção", "Intervalo curto entre abastecimentos"],
};

const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
/** Dias de `de` até `ate` (negativo se `ate` é antes). */
export const diasEntre = (de: string, ate: string) => Math.round((dia(ate) - dia(de)) / 86_400_000);

type Veiculo = { placa: string; secretaria: string } | undefined;
export type Entrada = {
  hoje: string;
  veiculo: (id: string | null) => Veiculo;
  abastecimentos: { id: string; data: string; veiculo_id: string; alertas: string[] }[];
  /** Vencimentos de contrato (fornecedor), locação e termo de cessão. `veiculo_id` falta no contrato do fornecedor. */
  vencimentos: { chave: string; rotulo: string; fim: string; veiculo_id: string | null; href: string }[];
  ordens: { id: string; numero: string; data_os: string; veiculo_id: string }[];
  /** Presenças no posto que não foram "dentro": longe do posto ou sem posição. */
  presencas?: { id: string; posto: string; motorista: string; situacao: "fora" | "sem_posicao"; distancia_m: number | null; dia: string }[];
  /** Veículos em viagem sem posição recente (Frota ao vivo). */
  semSinal?: { viagem_id: string; veiculo: string; motorista: string; dia: string }[];
  cnhs?: { id: string; nome: string; validade: string }[];
  /** Parado há mais de 2 meses (`dias`) ou manutenção no ano >= 30% do valor de mercado (`fracao`, em %). */
  parados?: { veiculo_id: string; dias: number }[];
  antieconomicos?: { veiculo_id: string; fracao: number }[];
  revisoes?: { id: string; veiculo_id: string; item: string; vencida: boolean }[];
  cotas?: { id: string; quem: string; veiculo_id: string | null; litros: number; consumido: number }[];
  ajustes?: { id: string; tanque: string; litros: number; dia: string; grave: boolean }[];
  /** Multas sem pagamento nem recurso: `prazo` é o dia-limite para indicar ou pagar. */
  multas?: { id: string; auto: string; veiculo_id: string; prazo: string; indicar: boolean }[];
  licencas?: { id: string; veiculo_id: string; rotulo: string; vence: string }[];
  inserviveis?: { id: string; codigo: string; veiculo_id: string; data: string }[];
  pecas?: { id: string; nome: string; saldo: number; minimo: number }[];
  /** Preço médio da semana acima da margem sobre a ANP. */
  precos?: { chave: string; texto: string; dia: string }[];
};

export function montarAlertas(e: Entrada): Alerta[] {
  const lista: Alerta[] = [];
  for (const a of e.abastecimentos) {
    const v = e.veiculo(a.veiculo_id);
    for (const codigo of a.alertas) {
      const [gravidade, titulo] = CODIGOS[codigo as AlertaCodigo] ?? ["Atenção", codigo];
      lista.push({
        chave: `abastecimento:${a.id}:${codigo}`.toLowerCase(),
        tipo: "Abastecimento",
        gravidade,
        titulo,
        texto: ALERTAS[codigo as AlertaCodigo] ?? "Alerta do abastecimento.",
        placa: v?.placa ?? null,
        secretaria: v?.secretaria ?? "",
        quando: a.data,
        href: `/abastecimentos/${a.id}`,
      });
    }
  }
  for (const p of e.precos ?? []) {
    lista.push({ chave: p.chave, tipo: "Abastecimento", gravidade: "Atenção", titulo: "Preço acima da ANP", texto: p.texto, placa: null, secretaria: "", quando: p.dia, href: "/abastecimentos/preco-anp" });
  }
  for (const c of e.vencimentos) {
    const dias = diasEntre(e.hoje, c.fim);
    if (dias > DIAS_VENCIMENTO) continue;
    const v = e.veiculo(c.veiculo_id);
    lista.push({
      chave: c.chave,
      tipo: "Contrato",
      gravidade: dias <= DIAS_VENCIMENTO_GRAVE ? "Grave" : "Atenção",
      titulo: dias < 0 ? `Vencido há ${-dias} ${-dias === 1 ? "dia" : "dias"}` : dias === 0 ? "Vence hoje" : `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}`,
      texto: c.rotulo,
      placa: v?.placa ?? null,
      secretaria: v?.secretaria ?? "",
      quando: c.fim,
      href: c.href,
    });
  }
  for (const o of e.ordens) {
    const dias = diasEntre(o.data_os, e.hoje);
    if (dias <= DIAS_OS) continue;
    const v = e.veiculo(o.veiculo_id);
    lista.push({
      chave: `os:${o.id}`,
      tipo: "Manutenção",
      gravidade: dias > DIAS_OS_GRAVE ? "Grave" : "Atenção",
      titulo: `Ordem ${o.numero} aberta há ${dias} dias`,
      texto: "Enquanto a ordem está aberta, o veículo não abastece. Conclua a ordem quando o serviço acabar.",
      placa: v?.placa ?? null,
      secretaria: v?.secretaria ?? "",
      quando: o.data_os,
      href: `/ordens-servico/${o.id}`,
    });
  }
  for (const p of e.presencas ?? []) {
    lista.push({
      chave: `presenca:${p.id}`,
      tipo: "Presença no posto",
      gravidade: "Atenção",
      titulo: p.situacao === "fora" ? `Longe do posto${p.distancia_m === null ? "" : `, a ${p.distancia_m} m`}` : "Presença sem posição",
      texto: `${p.motorista}, ${p.posto}. ${p.situacao === "fora" ? "O aparelho indicou distância maior que o raio de 500 m." : "O motorista não deu a localização."} Confira com o motorista.`,
      placa: null,
      secretaria: "",
      quando: p.dia,
      href: "/presencas",
    });
  }
  for (const v of e.semSinal ?? []) {
    lista.push({
      chave: `sem_sinal:${v.viagem_id}`,
      tipo: "Frota ao vivo",
      gravidade: "Atenção",
      titulo: "Veículo sem sinal",
      texto: `${v.veiculo}, com ${v.motorista}. O celular não envia a posição há mais de 5 minutos. Ligue para o motorista se precisar.`,
      placa: null,
      secretaria: "",
      quando: v.dia,
      href: "/frota-ao-vivo",
    });
  }
  const novo = (a: Omit<Alerta, "placa" | "secretaria"> & { veiculo_id?: string | null }) => {
    const { veiculo_id, ...resto } = a;
    const v = e.veiculo(veiculo_id ?? null);
    lista.push({ ...resto, placa: v?.placa ?? null, secretaria: v?.secretaria ?? "" });
  };
  const ano = e.hoje.slice(0, 4);
  for (const c of e.cnhs ?? []) {
    const dias = diasEntre(e.hoje, c.validade);
    if (dias > DIAS_CNH) continue;
    novo({
      chave: `cnh:${c.id}:${c.validade}`, tipo: "Documento", gravidade: dias < 0 ? "Grave" : "Atenção",
      titulo: dias < 0 ? "CNH vencida" : "CNH vencendo", texto: `CNH de ${c.nome}, validade ${c.validade.split("-").reverse().join("/")}.`,
      quando: c.validade, href: `/condutores/${c.id}`,
    });
  }
  // A chave leva o ano: tratar em um ano não esconde o do ano seguinte.
  for (const p of e.parados ?? []) {
    novo({
      chave: `parado:${p.veiculo_id}:${ano}`, tipo: "Veículo", gravidade: "Atenção", titulo: `Parado há ${p.dias} dias`,
      texto: "Sem abastecer, viajar ou entrar em ordem de serviço. Avalie remanejar.", quando: e.hoje, href: "/ociosos", veiculo_id: p.veiculo_id,
    });
  }
  for (const a of e.antieconomicos ?? []) {
    novo({
      chave: `antieconomico:${a.veiculo_id}:${ano}`, tipo: "Veículo", gravidade: "Grave", titulo: "Antieconômico",
      texto: `A manutenção no ano chegou a ${a.fracao}% do valor de mercado.`, quando: e.hoje, href: "/ociosos", veiculo_id: a.veiculo_id,
    });
  }
  for (const r of e.revisoes ?? []) {
    novo({
      chave: `revisao:${r.id}:${ano}`, tipo: "Manutenção", gravidade: r.vencida ? "Grave" : "Atenção",
      titulo: r.vencida ? "Revisão vencida" : "Revisão perto de vencer", texto: r.item, quando: e.hoje, href: "/planos", veiculo_id: r.veiculo_id,
    });
  }
  for (const c of e.cotas ?? []) {
    if (c.consumido <= c.litros) continue;
    novo({
      chave: `cota:${c.id}:${e.hoje.slice(0, 7)}`, tipo: "Abastecimento", gravidade: "Atenção", titulo: "Cota do mês ultrapassada",
      texto: `${c.quem}: ${c.consumido.toLocaleString("pt-BR")} de ${c.litros.toLocaleString("pt-BR")} litros.`, quando: e.hoje, href: "/cotas", veiculo_id: c.veiculo_id,
    });
  }
  for (const a of e.ajustes ?? []) {
    novo({
      chave: `ajuste:${a.id}`, tipo: "Tanque", gravidade: a.grave ? "Grave" : "Atenção", titulo: "Ajuste de estoque no tanque",
      texto: `${a.tanque}: ${a.litros.toLocaleString("pt-BR")} litros.`, quando: a.dia, href: "/tanques",
    });
  }
  for (const m of e.multas ?? []) {
    const dias = diasEntre(e.hoje, m.prazo);
    if (dias > DIAS_VENCIMENTO) continue;
    novo({
      chave: `multa:${m.id}:${m.indicar ? "indicar" : "pagar"}`, tipo: "Multa", gravidade: dias <= DIAS_VENCIMENTO_GRAVE ? "Grave" : "Atenção",
      titulo: dias < 0 ? "Prazo da multa vencido" : m.indicar ? "Indicar o condutor" : "Pagar ou recorrer",
      texto: `Auto ${m.auto}, prazo ${m.prazo.split("-").reverse().join("/")}.`, quando: m.prazo, href: `/multas/${m.id}`, veiculo_id: m.veiculo_id,
    });
  }
  for (const l of e.licencas ?? []) {
    const dias = diasEntre(e.hoje, l.vence);
    if (dias > DIAS_VENCIMENTO) continue;
    novo({
      chave: `vencimento:${l.id}`, tipo: "Documento", gravidade: dias <= DIAS_VENCIMENTO_GRAVE ? "Grave" : "Atenção",
      titulo: dias < 0 ? `${l.rotulo} vencido` : `${l.rotulo} vencendo`, texto: `Vence em ${l.vence.split("-").reverse().join("/")}.`,
      quando: l.vence, href: "/licenciamento", veiculo_id: l.veiculo_id,
    });
  }
  for (const s of e.inserviveis ?? []) {
    novo({
      chave: `inservivel:${s.id}`, tipo: "Sinistro", gravidade: "Grave", titulo: "Reparo pode não compensar",
      texto: `${s.codigo}: sem seguro, o menor orçamento passa de 40% do valor de mercado.`, quando: s.data, href: `/sinistros/${s.id}`, veiculo_id: s.veiculo_id,
    });
  }
  for (const p of e.pecas ?? []) {
    novo({
      chave: `peca:${p.id}:${e.hoje.slice(0, 7)}`, tipo: "Peça", gravidade: "Atenção", titulo: "Peça abaixo do mínimo",
      texto: `${p.nome}: saldo ${p.saldo.toLocaleString("pt-BR")}, mínimo ${p.minimo.toLocaleString("pt-BR")}.`, quando: e.hoje, href: "/pecas",
    });
  }
  // Grave primeiro, depois o mais recente.
  return lista.sort((a, b) => Number(b.gravidade === "Grave") - Number(a.gravidade === "Grave") || b.quando.localeCompare(a.quando) || a.chave.localeCompare(b.chave));
}

/** Soma `n` dias a uma data AAAA-MM-DD. */
export const somarDias = (iso: string, n: number) => new Date(dia(iso) + n * 86_400_000).toISOString().slice(0, 10);
