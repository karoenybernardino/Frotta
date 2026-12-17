// Conteúdo do treinamento (T07, RF22): uma trilha por perfil, módulos com lições curtas em texto.
// O banco guarda só quem concluiu qual lição (código da lição); o texto vive aqui.

export type Licao = { id: string; titulo: string; passos: string[] };
export type Modulo = { id: string; titulo: string; licoes: Licao[] };
export type Trilha = { id: TrilhaId; perfil: string; modulos: Modulo[] };
export type TrilhaId = "gestor" | "operador" | "fiscal" | "motorista" | "controle";

export const TRILHAS: Trilha[] = [
  {
    id: "gestor",
    perfil: "Gestor geral da frota",
    modulos: [
      {
        id: "abastecimento",
        titulo: "Lançar abastecimento",
        licoes: [
          { id: "gestor-lancar", titulo: "Lançar um abastecimento", passos: ["Abra Combustível e escolha Lançar abastecimento.", "Escolha o veículo: o combustível aceito aparece na tela.", "Digite litros, preço, hodômetro e a nota fiscal.", "O sistema recusa hodômetro menor que o último e combustível que o veículo não usa."] },
          { id: "gestor-requisicao", titulo: "Exigir requisição do posto", passos: ["Em Requisições, ligue a regra de autorização da entidade.", "Com a regra ligada, o abastecimento só passa com uma requisição válida.", "A requisição vale por um uso e tem prazo."] },
        ],
      },
      {
        id: "sim",
        titulo: "Fechar o mês e gerar os arquivos do SIM",
        licoes: [
          { id: "gestor-conferir", titulo: "Conferir antes de fechar", passos: ["Em Fechamento, veja os erros por tabela (989 a 995).", "Erro de bloqueio impede o arquivo; corrija na origem, nunca no arquivo.", "Alertas não bloqueiam, mas pedem justificativa."] },
          { id: "gestor-gerar", titulo: "Gerar e guardar o pacote", passos: ["Com o mês limpo, feche e gere o pacote.", "Baixe e guarde o pacote enviado ao SIM.", "Para corrigir depois de fechado, use a retificação com justificativa."] },
        ],
      },
      {
        id: "alertas",
        titulo: "Tratar alertas",
        licoes: [{ id: "gestor-alertas", titulo: "Ler e tratar um alerta", passos: ["Abra Alertas e comece pelos de maior risco.", "Cada alerta mostra a regra e os dados que o provocaram.", "Trate com uma explicação: o tratamento fica na trilha de auditoria."] }],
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
          { id: "operador-solicitar", titulo: "Fazer um pedido de veículo", passos: ["Abra Solicitar veículo e informe data, saída, volta e destino.", "Pedido fora do expediente, no fim de semana ou fora do município precisa de autorização especial.", "Acompanhe a decisão na lista de solicitações."] },
          { id: "operador-garagem", titulo: "Registrar saída e entrada na garagem", passos: ["Na Garagem, escolha veículo, quem leva e o hodômetro.", "Quem guarda os veículos não registra a própria saída.", "A entrada pede o hodômetro final: ele nunca é menor que o da saída."] },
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
          { id: "fiscal-notas", titulo: "Conferir uma nota fiscal", passos: ["Compare a nota com os abastecimentos do período.", "Diferença de litro ou de preço vira alerta.", "Registre a conferência: ela fica na trilha."] },
          { id: "fiscal-contrato", titulo: "Acompanhar o saldo do contrato", passos: ["Em Contratos, veja o consumo e o saldo.", "Aditivos entram com data e valor.", "Saldo perto do fim gera alerta antes de acabar."] },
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
          { id: "motorista-hoje", titulo: "Ver a minha reserva", passos: ["Instale o app pelo navegador do celular.", "Em Hoje, veja o veículo, o horário e o destino.", "A saída e a entrada são registradas pelo guarda na garagem."] },
          { id: "motorista-ocorrencia", titulo: "Registrar uma ocorrência", passos: ["Em Ocorrência, escolha o veículo, o tipo e conte o que houve.", "Sem sinal, o aparelho guarda e envia depois, com a hora de agora.", "Veja o que ficou pendente em Envios pendentes."] },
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
          { id: "controle-trilha", titulo: "Ler a trilha de auditoria", passos: ["Em Auditoria, filtre por tabela, pessoa e período.", "Todo lançamento e toda mudança de cadastro aparece, com quem e quando.", "A trilha não se edita."] },
          { id: "controle-treinamento", titulo: "Conferir quem fez o treinamento", passos: ["Em Treinamento, a lista de certificados mostra quem concluiu cada trilha.", "O certificado tem código e data, e serve como comprovação."] },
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
};

export const trilhasDe = (papeis: string[]): Trilha[] => {
  const ids = new Set(papeis.flatMap((p) => (DO_PAPEL[p] ? [DO_PAPEL[p]] : [])));
  return TRILHAS.filter((t) => ids.has(t.id));
};
export const licoesDe = (t: Trilha) => t.modulos.flatMap((m) => m.licoes);
export const achar = (id: string) => TRILHAS.find((t) => t.id === id);
