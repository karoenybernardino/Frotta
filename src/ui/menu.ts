import type { NomeIcone } from "./Icone";

// Sem `href`, a tela ainda não existe: o item aparece como "em breve", sem link.
export type ItemMenu = { nome: string; href?: string };
export type Entrada = ItemMenu & { icone: NomeIcone; itens?: ItemMenu[] };

const telas = (...nomes: string[]): ItemMenu[] => nomes.map((nome) => ({ nome }));

// Ordem e nomes do quadro aprovado (docs/telas/moldura.js).
export const MENU: Entrada[] = [
  { icone: "inicio", nome: "Início", href: "/inicio" },
  { icone: "sino", nome: "Alertas", href: "/alertas" },
  { icone: "certo", nome: "Assinaturas", href: "/assinaturas" },
  { icone: "frota", nome: "Frota", itens: [{ nome: "Veículos", href: "/veiculos" }, { nome: "Locados", href: "/locados" }, { nome: "Cedidos", href: "/cedidos" }, { nome: "Destinação e baixa", href: "/destinacao" }, { nome: "Transferências", href: "/transferencias" }, { nome: "Ociosos e antieconômicos", href: "/ociosos" }, { nome: "Baixa e leilão", href: "/leilao" }] },
  { icone: "condutor", nome: "Condutores", itens: [{ nome: "Lista de condutores", href: "/condutores" }, { nome: "Score de motoristas", href: "/condutores/score" }] },
  { icone: "uso", nome: "Uso dos veículos", itens: [{ nome: "Solicitações", href: "/uso/solicitacoes" }, { nome: "Escala", href: "/uso/escala" }, { nome: "Mapa diário", href: "/uso/mapa" }, { nome: "Garagem", href: "/uso/garagem" }, { nome: "Reservas", href: "/uso/reservas" }, { nome: "Frota ao vivo", href: "/frota-ao-vivo" }] },
  { icone: "bomba", nome: "Abastecimento", itens: [{ nome: "Lançamentos", href: "/abastecimentos" }, { nome: "Requisições", href: "/requisicoes" }, { nome: "Notas fiscais", href: "/notas-posto" }, { nome: "Cotas", href: "/cotas" }, { nome: "Presenças no posto", href: "/presencas" }, { nome: "Preço pago × ANP", href: "/abastecimentos/preco-anp" }] },
  { icone: "chave", nome: "Manutenção", itens: [{ nome: "Ordens de serviço", href: "/ordens-servico" }, { nome: "Solicitações e cotações", href: "/manutencao/pedidos" }, { nome: "Planos preventivos", href: "/planos" }, { nome: "Pneus", href: "/pneus" }, { nome: "Veículo substituto", href: "/substituicoes" }, { nome: "Estoque de peças", href: "/pecas" }] },
  { icone: "multa", nome: "Multas, licenças e sinistros", itens: [{ nome: "Multas", href: "/multas" }, { nome: "Licenciamento e seguro", href: "/licenciamento" }, { nome: "Sinistros", href: "/sinistros" }, { nome: "Outras despesas", href: "/despesas" }] },
  { icone: "tanque", nome: "Combustível próprio", itens: [{ nome: "Tanques e saldo", href: "/tanques" }, { nome: "Entrada por compra", href: "/tanques/entrada" }, { nome: "Saída e transferência", href: "/tanques/saida" }, { nome: "Ajuste de estoque", href: "/tanques/ajuste" }] },
  { icone: "escola", nome: "Transporte escolar e TFD", itens: [{ nome: "Rotas escolares", href: "/escolar/rotas" }, { nome: "Alunos por rota", href: "/escolar/alunos" }, { nome: "Custo por rota", href: "/escolar/custos" }, ...telas("Viagens TFD")] },
  { icone: "doc", nome: "Fornecedores e contratos", href: "/fornecedores" },
  { icone: "sim", nome: "Prestação de contas (SIM)", itens: [{ nome: "Fechamento do mês", href: "/fechamento" }, { nome: "Arquivos gerados", href: "/fechamento/arquivos" }, { nome: "Correção de dado enviado", href: "/fechamento/correcao" }] },
  { icone: "rel", nome: "Relatórios", itens: [{ nome: "Central de relatórios", href: "/relatorios" }, { nome: "Pacote de defesa", href: "/relatorios/defesa" }, { nome: "Pedido LAI", href: "/relatorios/lai" }] },
];

// Portal de fora (posto e oficina): só a própria tela.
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
