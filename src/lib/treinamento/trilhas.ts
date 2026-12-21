// Treinamento (T07, RF22): perguntas e respostas de "como fazer", por perfil. Só texto, sem progresso nem certificado.

export type Licao = { id: string; titulo: string; passos: string[] };
export type Modulo = { id: string; titulo: string; licoes: Licao[] };
export type Trilha = { id: TrilhaId; perfil: string; modulos: Modulo[] };
export type TrilhaId = "gestor" | "operador" | "fiscal" | "motorista" | "controle" | "posto" | "oficina" | "prefeito";

export const TRILHAS: Trilha[] = [
  {
    id: "gestor",
    perfil: "Gestor geral da frota",
    modulos: [
      {
        id: "abastecimento",
        titulo: "Lançar abastecimento",
        licoes: [
          { id: "gestor-lancar", titulo: "Como lançar um abastecimento?", passos: ["Abra Combustível e escolha Lançar abastecimento.", "Escolha o veículo: o combustível aceito aparece na tela.", "Digite litros, preço, hodômetro e a nota fiscal.", "O sistema recusa hodômetro menor que o último e combustível que o veículo não usa."] },
          { id: "gestor-requisicao", titulo: "Como exigir requisição do posto?", passos: ["Em Requisições, ligue a regra de autorização da entidade.", "Com a regra ligada, o abastecimento só passa com uma requisição válida.", "A requisição vale por um uso e tem prazo."] },
        ],
      },
      {
        id: "sim",
        titulo: "Fechar o mês e gerar os arquivos do SIM",
        licoes: [
          { id: "gestor-conferir", titulo: "Como conferir o mês antes de fechar?", passos: ["Em Fechamento, veja os erros por tabela (989 a 995).", "Erro de bloqueio impede o arquivo; corrija na origem, nunca no arquivo.", "Alertas não bloqueiam, mas pedem justificativa."] },
          { id: "gestor-gerar", titulo: "Como gerar e guardar o pacote do SIM?", passos: ["Com o mês limpo, feche e gere o pacote.", "Baixe e guarde o pacote enviado ao SIM.", "Para corrigir depois de fechado, use a retificação com justificativa."] },
        ],
      },
      {
        id: "alertas",
        titulo: "Tratar alertas",
        licoes: [{ id: "gestor-alertas", titulo: "Como ler e tratar um alerta?", passos: ["Abra Alertas e comece pelos de maior risco.", "Cada alerta mostra a regra e os dados que o provocaram.", "Trate com uma explicação: o tratamento fica na trilha de auditoria."] }],
      },
    ],
  },
  {
    id: "operador",
    perfil: "Responsável pelo transporte, solicitante e guarda",
    modulos: [
      {
        id: "pedido",
        titulo: "Pedir e reservar veículo",
        licoes: [
          { id: "operador-solicitar", titulo: "Como pedir um veículo?", passos: ["Abra Solicitar veículo e informe data, saída, volta e destino.", "Pedido fora do expediente, no fim de semana ou fora do município precisa de autorização especial.", "Acompanhe a decisão na lista de solicitações."] },
          { id: "operador-garagem", titulo: "Como registrar saída e entrada na garagem?", passos: ["Na Garagem, escolha veículo, quem leva e o hodômetro.", "Quem guarda os veículos não registra a própria saída.", "A entrada pede o hodômetro final: ele nunca é menor que o da saída."] },
        ],
      },
    ],
  },
  {
    id: "fiscal",
    perfil: "Fiscal do contrato",
    modulos: [
      {
        id: "notas",
        titulo: "Conferir notas e contratos",
        licoes: [
          { id: "fiscal-notas", titulo: "Como conferir uma nota fiscal?", passos: ["Compare a nota com os abastecimentos do período.", "Diferença de litro ou de preço vira alerta.", "Registre a conferência: ela fica na trilha."] },
          { id: "fiscal-contrato", titulo: "Como acompanhar o saldo do contrato?", passos: ["Em Contratos, veja o consumo e o saldo.", "Aditivos entram com data e valor.", "Saldo perto do fim gera alerta antes de acabar."] },
        ],
      },
    ],
  },
  {
    id: "motorista",
    perfil: "Motorista",
    modulos: [
      {
        id: "dia",
        titulo: "O dia do motorista",
        licoes: [
          { id: "motorista-hoje", titulo: "Como ver a minha reserva?", passos: ["Instale o app pelo navegador do celular.", "Em Hoje, veja o veículo, o horário e o destino.", "A saída e a entrada são registradas pelo guarda na garagem."] },
          { id: "motorista-ocorrencia", titulo: "Como registrar uma ocorrência?", passos: ["Em Ocorrência, escolha o veículo, o tipo e conte o que houve.", "Sem sinal, o aparelho guarda e envia depois, com a hora de agora.", "Veja o que ficou pendente em Envios pendentes."] },
        ],
      },
    ],
  },
  {
    id: "posto",
    perfil: "Posto de combustível",
    modulos: [
      {
        id: "posto-dia",
        titulo: "O abastecimento no posto",
        licoes: [
          { id: "posto-requisicao", titulo: "Como abastecer com uma requisição?", passos: ["Abra o portal do posto e leia o QR da requisição com a câmera, ou digite o código.", "Confira o veículo, o combustível e o limite de litros que a requisição autoriza.", "Informe hodômetro, litros, preço, CPF e nome de quem recebeu e confirme.", "O código vale uma vez só: depois de confirmado, não abastece de novo."] },
          { id: "posto-nota", titulo: "Como ver o que já abasteci?", passos: ["Em Histórico do posto, veja os abastecimentos confirmados por dia e por mês.", "A nota fiscal do mês é conferida pelo gestor contra esta lista."] },
        ],
      },
    ],
  },
  {
    id: "oficina",
    perfil: "Oficina",
    modulos: [
      {
        id: "oficina-dia",
        titulo: "Orçamentos",
        licoes: [
          { id: "oficina-orcar", titulo: "Como enviar um orçamento?", passos: ["Em Pedidos de orçamento, abra o pedido e leia o problema descrito.", "Informe o valor e o prazo em dias e envie.", "A Prefeitura escolhe uma oficina; quem for escolhida vê o aviso na mesma tela."] },
          { id: "oficina-concluir", titulo: "Como concluir o serviço?", passos: ["Com o orçamento escolhido, faça o serviço.", "Na tela do pedido, use Concluir serviço. A conclusão fica registrada com a data."] },
        ],
      },
    ],
  },
  {
    id: "prefeito",
    perfil: "Prefeito ou Presidente",
    modulos: [
      {
        id: "painel",
        titulo: "Acompanhar a frota",
        licoes: [
          { id: "prefeito-painel", titulo: "O que o painel mostra?", passos: ["Em Painel, veja o custo da frota no mês, por secretaria, e quantos veículos estão em uso ou ociosos.", "Alertas graves e o envio ao SIM trazem a data em que o gestor conferiu."] },
          { id: "prefeito-portal", titulo: "Como ligar ou desligar o Portal da Transparência?", passos: ["No fim do Painel, escreva o motivo e use Ligar ou Desligar.", "A decisão fica no histórico, com data e nome, e não se apaga."] },
        ],
      },
    ],
  },
  {
    id: "controle",
    perfil: "Controle interno",
    modulos: [
      {
        id: "auditoria",
        titulo: "Acompanhar e comprovar",
        licoes: [
          { id: "controle-trilha", titulo: "Como ler a trilha de auditoria?", passos: ["Em Auditoria, filtre por tabela, pessoa e período.", "Todo lançamento e toda mudança de cadastro aparece, com quem e quando.", "A trilha não se edita."] },
          { id: "controle-uso", titulo: "Como saber se o sistema está sendo usado?", passos: ["Em Auditoria, filtre por período e veja quem lançou e quando.", "Poucos lançamentos num mês com frota em uso indicam que o registro está atrasado.", "Cobre a secretaria pelo Caixa de entrada: o pedido fica registrado."] },
        ],
      },
    ],
  },
];

/** Trilha de cada papel do sistema. Quem tem mais de um papel recebe todas as trilhas. */
const DO_PAPEL: Record<string, TrilhaId> = {
  gestor_geral: "gestor",
  administrador: "gestor",
  responsavel_transporte: "operador",
  solicitante: "operador",
  guarda: "operador",
  fiscal_contrato: "fiscal",
  motorista: "motorista",
  controle_interno: "controle",
  posto: "posto",
  oficina: "oficina",
  prefeito: "prefeito",
};

export const trilhasDe = (papeis: string[]): Trilha[] => {
  const ids = new Set(papeis.flatMap((p) => (DO_PAPEL[p] ? [DO_PAPEL[p]] : [])));
  return TRILHAS.filter((t) => ids.has(t.id));
};
export const licoesDe = (t: Trilha) => t.modulos.flatMap((m) => m.licoes);
export const achar = (id: string) => TRILHAS.find((t) => t.id === id);
