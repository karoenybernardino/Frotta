// Trilha de auditoria (T100): filtros, rótulos e o que mudou. Sem acesso ao banco.
import { z } from "zod";

export type Registro = {
  id: number;
  usuario_id: string | null;
  acao: string;
  alvo_tabela: string | null;
  alvo_id: string | null;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
  ip: string | null;
  criado_em: string;
};

// Opção do filtro -> rótulo. "insert" e "update" valem para qualquer tabela.
export const ACOES = {
  insert: "Criou",
  update: "Alterou",
  "sessao.entrada": "Entrou",
  "sessao.saida": "Saiu",
  "sessao.inatividade": "Saiu por inatividade",
  "login.falha": "Falha ao entrar",
  "senha.trocada": "Trocou a senha",
  "mfa.ativado": "Ativou o segundo fator",
  "suporte.consulta": "Consultou pelo suporte",
  "acesso.redefinido": "Gerou novo acesso",
  "cpf.consultado": "Consultou o CPF",
  "entidade.situacao": "Mudou a situação",
  "relatorio.exportado": "Baixou relatório",
} as const;

type Acao = keyof typeof ACOES;

export const esquemaFiltros = z.object({
  acao: z.enum(Object.keys(ACOES) as [Acao, ...Acao[]]).optional().catch(undefined),
  nome: z.string().trim().max(100).catch(""),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
});

// O que o LIKE do banco procura na coluna "acao".
export const padraoAcao = (acao: Acao) => (acao === "insert" || acao === "update" ? `%.${acao}` : acao);

// Busca por trecho do nome: % _ e \ digitados valem como texto.
export const padraoNome = (nome: string) => `%${nome.replace(/[\\%_]/g, "\\$&")}%`;

export function rotuloAcao(acao: string) {
  const chave = /\.(insert|update)$/.exec(acao)?.[1] ?? acao;
  return ACOES[chave as Acao] ?? acao;
}

const CAMPOS: Record<string, string> = {
  nome: "Nome",
  ativo: "Ativo",
  ativa: "Ativa",
  papel: "Perfil",
  usuario_id: "Usuário",
  unidade_id: "Unidade",
  codigo_acesso: "Código de acesso",
  troca_senha_obrigatoria: "Precisa trocar a senha",
  municipio_codigo: "Município (código)",
  tipo: "Tipo",
  cnpj: "CNPJ",
  sigla: "Sigla",
  situacao: "Situação",
  modo_entrega: "Modo de entrega",
  modulo: "Módulo",
  motivo: "Motivo",
  numero: "Número do contrato",
  processo: "Licitação ou dispensa",
  inicio: "Início",
  fim: "Fim",
  valor_mensal: "Valor por mês",
  endereco: "Endereço",
  habitantes: "Habitantes",
  expira_em: "Vale até",
  encerrada_em: "Encerrada em",
  autorizado_por: "Autorizada por",
  segundo_fator_apagado: "Segundo fator apagado",
  ve_clientes: "Vê dados de clientes",
  codigo_sim: "Código no SIM",
  responsavel_cargo: "Cargo do responsável",
  portaria_numero: "Portaria",
  portaria_data: "Data da portaria",
  modelo: "Modelo do timbrado",
  linha2: "Segunda linha",
  rodape: "Rodapé",
  categoria: "Categoria",
  motivo_remocao: "Motivo da remoção",
  protocolo: "Protocolo",
  exercicio: "Ano",
  codigo: "Código",
  origem: "Origem",
  tipo_adm: "Administração",
  precos: "Preços",
  fim_anterior: "Fim anterior",
  fim_novo: "Fim novo",
  justificativa: "Justificativa",
  limites: "Limites",
  cancelado_em: "Cancelado em",
  motivo_cancelamento: "Motivo do cancelamento",
  quantidade: "Quantidade",
  preco_unitario: "Preço unitário",
  valor_total: "Valor total",
  tipo_pagamento: "Pagamento",
  alertas: "Alertas",
  renavam: "RENAVAM",
  placa: "Placa",
  chassi: "Chassi",
  marca: "Marca",
  cor: "Cor",
  ano_fabricacao: "Ano de fabricação",
  ano_modelo: "Ano do modelo",
  combustivel: "Combustível",
  tipo_veiculo: "Tipo de veículo",
  vinculacao: "Vínculo",
  tombo: "Tombo",
  adesivado: "Adesivado",
  medidor: "Medidor",
  odometro: "Hodômetro",
  data_entrada: "Entrada na frota",
  ja_no_sim: "Já no TCE",
  data_inclusao: "Data de inclusão",
  data_contrato: "Data do contrato",
  forma_cobranca: "Forma de cobrança",
  custo_unitario: "Custo unitário",
  franquia_km: "Franquia de km",
  data_termo: "Data do termo",
  fim_previsto: "Fim previsto",
  objeto: "Objeto",
  finalidade: "Finalidade",
  versao: "Versão",
};

const VALORES: Record<string, Record<string, string>> = {
  papel: {
    administrador: "Administrador",
    gestor_geral: "Gestor geral",
    responsavel_transporte: "Responsável pelo transporte",
    fiscal_contrato: "Fiscal de contrato",
    controle_interno: "Controle interno",
    implantacao: "Implantação",
    suporte: "Suporte",
    financeiro: "Financeiro",
  },
  modulo: {
    combustivel: "Combustível",
    manutencao: "Manutenção",
    multas_sinistros: "Multas e sinistros",
    escolar_pacientes: "Escolar e pacientes",
  },
  tipo: { P: "Prefeitura", C: "Câmara" },
  situacao: { implantacao: "Em implantação", ativa: "Ativa", suspensa: "Suspensa" },
  modo_entrega: { contabilidade: "Contabilidade", remessa: "Remessa" },
};

// Campos técnicos; cpf nunca aparece, mesmo que um dia entre no registro.
const OCULTOS = new Set(["id", "entidade_id", "criado_em", "criado_por", "cpf"]);

function texto(campo: string, valor: unknown, nomes: Map<string, string>): string {
  if (valor === null || valor === undefined) return campo === "unidade_id" ? "Todas" : "—";
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (typeof valor !== "string") return JSON.stringify(valor);
  if (campo.endsWith("_em")) return dataHora(valor);
  return nomes.get(valor) ?? VALORES[campo]?.[valor] ?? valor;
}

export function diferenca({ antes, depois }: Pick<Registro, "antes" | "depois">, nomes: Map<string, string>) {
  return Object.keys({ ...antes, ...depois })
    .filter((c) => !OCULTOS.has(c))
    .filter((c) => (antes ? JSON.stringify(antes[c]) !== JSON.stringify(depois?.[c]) : depois?.[c] != null))
    .map((c) => ({
      campo: CAMPOS[c] ?? c,
      antes: antes ? texto(c, antes[c], nomes) : "—",
      depois: texto(c, depois?.[c], nomes),
    }));
}

const texto1 = (v: unknown) => (typeof v === "string" ? v : "");

// Ids que precisam virar nome, para buscar tudo de uma vez.
export function idsParaNomes(registros: Registro[]) {
  const usuarios = new Set<string>();
  const unidades = new Set<string>();
  for (const r of registros) {
    if (r.usuario_id) usuarios.add(r.usuario_id);
    if (texto1(r.depois?.autorizado_por)) usuarios.add(texto1(r.depois?.autorizado_por));
    if (r.alvo_tabela === "usuarios" && r.alvo_id) usuarios.add(r.alvo_id);
    for (const dados of [r.antes, r.depois]) {
      if (texto1(dados?.usuario_id)) usuarios.add(texto1(dados?.usuario_id));
      if (texto1(dados?.unidade_id)) unidades.add(texto1(dados?.unidade_id));
    }
  }
  return { usuarios: [...usuarios], unidades: [...unidades] };
}

export function autor({ usuario_id, acao }: Pick<Registro, "usuario_id" | "acao">, nomes: Map<string, string>) {
  if (!usuario_id) return acao === "login.falha" ? "Não identificado" : "Sistema";
  // Quem não está em "usuarios" da entidade é da equipe FROTTA.
  return nomes.get(usuario_id) ?? "Equipe FROTTA";
}

export function item(r: Registro, nomes: Map<string, string>) {
  const dados = r.depois ?? {};
  const com = (rotulo: string, nome: string | undefined) => (nome ? `${rotulo} ${nome}` : rotulo);
  switch (r.alvo_tabela) {
    case null:
      if (r.acao === "relatorio.exportado") return `Relatório ${r.alvo_id ?? ""}`;
      return r.acao === "suporte.consulta" ? "Dados da entidade" : "Acesso ao sistema";
    case "usuarios":
      return com("Usuário", nomes.get(r.alvo_id ?? ""));
    case "vinculos":
      return com("Perfil de", nomes.get(texto1(dados.usuario_id)));
    case "unidades":
      return com("Unidade", texto1(dados.nome));
    case "entidades":
      return "Dados da entidade";
    case "entidade_modulos":
      return com("Módulo", VALORES.modulo?.[texto1(dados.modulo)]);
    case "equipe":
      return "Equipe FROTTA";
    case "entidade_contratos":
      return "Contrato";
    case "autorizacoes_suporte":
      return "Autorização de suporte";
    case "entidade_dados":
      return "Responsável pelo envio";
    case "entidade_timbrado":
      return "Papel timbrado";
    case "orgaos":
      return com("Órgão", texto1(dados.nome));
    case "unidades_orcamentarias":
      return com("Unidade orçamentária", texto1(dados.nome));
    case "fornecedores":
      return "Fornecedor";
    case "contratos":
      return com("Contrato", texto1(dados.numero));
    case "aditivos":
      return com("Aditivo", texto1(dados.numero));
    case "regras_alerta":
      return "Regras de alerta";
    case "veiculos":
      return com("Veículo", texto1(dados.placa) || texto1(dados.modelo));
    case "locacoes":
      return com("Locação", texto1(dados.numero));
    case "cessoes":
      return com("Cessão", texto1(dados.numero));
    case "leituras":
      return "Leitura do hodômetro";
    case "destinacoes":
      return "Destinação";
    case "baixas":
      return "Baixa";
    case "abastecimentos":
      return "Abastecimento";
    case "ordens_servico":
      return com("Ordem de serviço", texto1(dados.numero));
    case "os_veiculos":
      return "Veículo da ordem de serviço";
    case "anexos":
      return "Anexo";
    case "documentos":
      return com("Documento", texto1(dados.protocolo));
    default:
      return r.alvo_tabela;
  }
}

const formato = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Fortaleza",
  dateStyle: "short",
  timeStyle: "short",
});

export const dataHora = (iso: string) => formato.format(new Date(iso)).replace(",", "");
