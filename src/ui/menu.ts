import type { NomeIcone } from "./Icone";

// Sem `href`, a tela ainda não existe: o item aparece como "em breve", sem link.
// `papeis`: quem pode abrir a tela (o mesmo que a página exige; menu.test.ts confere). Sem ele, todos.
export type ItemMenu = { nome: string; href?: string; papeis?: string[] };
export type Entrada = ItemMenu & { icone: NomeIcone; itens?: ItemMenu[] };

// Ordem e nomes do quadro aprovado (docs/telas/moldura.js).
export const MENU: Entrada[] = [
  { icone: "inicio", nome: "Início", href: "/inicio" },
  { icone: "sino", nome: "Alertas", href: "/alertas", papeis: ["gestor_geral", "controle_interno"] },
  { icone: "certo", nome: "Assinaturas", href: "/assinaturas" },
  { icone: "frota", nome: "Frota", itens: [{ nome: "Veículos", href: "/veiculos" }, { nome: "Locados", href: "/locados" }, { nome: "Cedidos", href: "/cedidos" }, { nome: "Destinação e baixa", href: "/destinacao" }, { nome: "Transferências", href: "/transferencias" }, { nome: "Ociosos e antieconômicos", href: "/ociosos", papeis: ["gestor_geral", "controle_interno", "prefeito"] }, { nome: "Baixa e leilão", href: "/leilao", papeis: ["gestor_geral", "controle_interno", "administrador"] }] },
  { icone: "condutor", nome: "Condutores", itens: [{ nome: "Lista de condutores", href: "/condutores", papeis: ["gestor_geral", "responsavel_transporte", "controle_interno", "guarda"] }, { nome: "Score de motoristas", href: "/condutores/score", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte"] }] },
  { icone: "uso", nome: "Uso dos veículos", itens: [{ nome: "Solicitações", href: "/uso/solicitacoes", papeis: ["solicitante", "responsavel_transporte", "gestor_geral", "controle_interno"] }, { nome: "Escala", href: "/uso/escala" }, { nome: "Mapa diário", href: "/uso/mapa" }, { nome: "Garagem", href: "/uso/garagem", papeis: ["guarda", "responsavel_transporte", "gestor_geral"] }, { nome: "Reservas", href: "/uso/reservas", papeis: ["solicitante", "responsavel_transporte", "gestor_geral"] }, { nome: "Frota ao vivo", href: "/frota-ao-vivo", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte"] }] },
  { icone: "bomba", nome: "Abastecimento", itens: [{ nome: "Lançamentos", href: "/abastecimentos" }, { nome: "Na estrada", href: "/abastecimentos/estrada", papeis: ["gestor_geral", "controle_interno"] }, { nome: "Requisições", href: "/requisicoes", papeis: ["gestor_geral", "responsavel_transporte", "controle_interno", "administrador", "fiscal_contrato"] }, { nome: "Notas fiscais", href: "/notas-posto", papeis: ["fiscal_contrato", "gestor_geral", "controle_interno", "administrador"] }, { nome: "Cotas", href: "/cotas", papeis: ["gestor_geral", "administrador", "controle_interno"] }, { nome: "Presenças no posto", href: "/presencas", papeis: ["gestor_geral", "controle_interno"] }, { nome: "Preço pago × ANP", href: "/abastecimentos/preco-anp", papeis: ["gestor_geral", "controle_interno", "fiscal_contrato"] }] },
  { icone: "chave", nome: "Manutenção", itens: [{ nome: "Ordens de serviço", href: "/ordens-servico" }, { nome: "Solicitações e cotações", href: "/manutencao/pedidos", papeis: ["gestor_geral", "responsavel_transporte", "controle_interno", "administrador"] }, { nome: "Planos preventivos", href: "/planos", papeis: ["gestor_geral", "responsavel_transporte", "controle_interno", "administrador"] }, { nome: "Pneus", href: "/pneus", papeis: ["gestor_geral", "responsavel_transporte", "controle_interno", "administrador"] }, { nome: "Veículo substituto", href: "/substituicoes", papeis: ["gestor_geral", "responsavel_transporte", "controle_interno", "administrador"] }, { nome: "Estoque de peças", href: "/pecas", papeis: ["gestor_geral", "fiscal_contrato", "controle_interno", "administrador"] }] },
  { icone: "multa", nome: "Multas, licenças e sinistros", itens: [{ nome: "Multas", href: "/multas", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte", "administrador"] }, { nome: "Licenciamento e seguro", href: "/licenciamento", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte", "administrador"] }, { nome: "Sinistros", href: "/sinistros", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte", "administrador"] }, { nome: "Outras despesas", href: "/despesas", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte", "administrador"] }] },
  { icone: "tanque", nome: "Combustível próprio", itens: [{ nome: "Tanques e saldo", href: "/tanques", papeis: ["gestor_geral", "fiscal_contrato", "controle_interno", "administrador"] }, { nome: "Entrada por compra", href: "/tanques/entrada", papeis: ["gestor_geral"] }, { nome: "Saída e transferência", href: "/tanques/saida", papeis: ["gestor_geral"] }, { nome: "Ajuste de estoque", href: "/tanques/ajuste", papeis: ["gestor_geral"] }] },
  { icone: "escola", nome: "Transporte escolar e TFD", itens: [{ nome: "Rotas escolares", href: "/escolar/rotas", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte"] }, { nome: "Alunos por rota", href: "/escolar/alunos", papeis: ["gestor_geral", "responsavel_transporte"] }, { nome: "Custo por rota", href: "/escolar/custos", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte"] }, { nome: "Viagens TFD", href: "/escolar/tfd", papeis: ["gestor_geral", "controle_interno", "responsavel_transporte"] }] },
  { icone: "doc", nome: "Fornecedores e contratos", href: "/fornecedores", papeis: ["administrador", "gestor_geral", "controle_interno", "fiscal_contrato"] },
  { icone: "sim", nome: "Prestação de contas (SIM)", itens: [{ nome: "Fechamento do mês", href: "/fechamento", papeis: ["gestor_geral", "controle_interno"] }, { nome: "Arquivos gerados", href: "/fechamento/arquivos", papeis: ["gestor_geral", "controle_interno"] }, { nome: "Correção de dado enviado", href: "/fechamento/correcao", papeis: ["gestor_geral", "controle_interno"] }] },
  { icone: "rel", nome: "Relatórios", itens: [{ nome: "Central de relatórios", href: "/relatorios" }, { nome: "Pacote de defesa", href: "/relatorios/defesa", papeis: ["gestor_geral", "controle_interno"] }, { nome: "Pedido LAI", href: "/relatorios/lai", papeis: ["gestor_geral", "controle_interno"] }] },
];

// Portal de fora (posto e oficina): só a própria tela.
/** Só o que o perfil abre: item sem permissão voltava calado para o Início. */
export function menuPara(menu: Entrada[], papeis: string[]): Entrada[] {
  const pode = (i: ItemMenu) => !i.papeis || i.papeis.some((p) => papeis.includes(p));
  return menu.flatMap((e) => {
    if (!e.itens) return pode(e) ? [e] : [];
    const itens = e.itens.filter(pode);
    return itens.length ? [{ ...e, itens }] : [];
  });
}

export const MENU_POSTO: Entrada[] = [
  { icone: "bomba", nome: "Abastecer por requisição", href: "/posto" },
  { icone: "doc", nome: "Histórico do posto", href: "/posto/historico" },
];
export const MENU_OFICINA: Entrada[] = [{ icone: "chave", nome: "Pedidos de orçamento", href: "/oficina" }];
// App do motorista (celular): só o que ele faz.
export const MENU_MOTORISTA: Entrada[] = [
  { icone: "inicio", nome: "Hoje", href: "/m" },
  { icone: "multa", nome: "Ocorrência", href: "/m/ocorrencia" },
  { icone: "condutor", nome: "Meu cadastro", href: "/m/cadastro" },
];

// Prefeito (ou presidente da Câmara): só consulta.
export const MENU_PREFEITO: Entrada[] = [
  { icone: "inicio", nome: "Painel", href: "/prefeito" },
  { icone: "frota", nome: "Ociosos", href: "/ociosos" },
  { icone: "rel", nome: "Relatórios", href: "/relatorios" },
];

// Guarda da garagem no celular: só a garagem.
export const MENU_GUARDA: Entrada[] = [{ icone: "chave", nome: "Garagem", href: "/uso/garagem" }];

// Área da equipe FROTTA (docs/telas/equipe.js). 
export const MENU_EQUIPE: Entrada[] = [
  { icone: "inicio", nome: "Painel", href: "/equipe/painel" },
  { icone: "condutor", nome: "Clientes", href: "/equipe/clientes" },
  { icone: "ajuda", nome: "Suporte ao vivo", href: "/equipe/suporte" },
  { icone: "rel", nome: "Faturamento", href: "/equipe/faturamento" },
  { icone: "bomba", nome: "Preços da ANP", href: "/equipe/anp" },
  { icone: "sim", nome: "Envios ao SIM", href: "/equipe/envios" },
  { icone: "sino", nome: "Comunicados", href: "/equipe/comunicados" },
  { icone: "engr", nome: "Nossa equipe", href: "/equipe/pessoas" },
  { icone: "doc", nome: "Registros", href: "/equipe/registros" },
];
