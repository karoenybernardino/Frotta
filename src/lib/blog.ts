// Textos do blog do site. Só fatos conferidos em docs/tce-ce-sim-frota.md e no que o sistema faz hoje.
export type Artigo = { slug: string; categoria: string; data: string; titulo: string; resumo: string; corpo: [string, string[]][] };

export const ARTIGOS: Artigo[] = [
  {
    slug: "sete-tabelas-de-frota-do-sim",
    categoria: "TCE-CE e SIM",
    data: "22/12/2026",
    titulo: "As sete tabelas de veículos do SIM, da 989 à 995",
    resumo: "O que cada tabela leva e quando ela vai para o Tribunal.",
    corpo: [
      ["O que são", ["O Sistema de Informações Municipais (SIM) do TCE-CE recebe os dados da frota em sete tabelas, cada uma em um arquivo próprio."]],
      ["Cadastro dos veículos", ["989: veículos municipais, quando o veículo entra ou muda um dado.", "990: veículos locados, ao celebrar o contrato de locação.", "991: veículos cedidos por terceiros, ao firmar o termo de cessão."]],
      ["Uso e gasto", ["992: destinação de veículos, todo janeiro e a cada nova destinação.", "993: baixa na destinação, quando ela muda ou termina.", "994: abastecimentos, todo mês.", "995: manutenção, no mês da ordem de serviço."]],
    ],
  },
  {
    slug: "prazo-do-sim-todo-mes",
    categoria: "TCE-CE e SIM",
    data: "22/12/2026",
    titulo: "Prazo do SIM: a frota precisa estar pronta antes do dia 30",
    resumo: "A remessa vai até o dia 30 do mês seguinte, junto com a contabilidade.",
    corpo: [
      ["O prazo", ["A remessa do mês é enviada até o dia 30 do mês seguinte, pelo SimWeb.", "Os arquivos da frota seguem no mesmo pacote dos arquivos da contabilidade."]],
      ["Como não correr no fim", ["Lance o abastecimento no dia em que ele acontece.", "Confira os avisos durante o mês, não só no fechamento.", "Entregue os arquivos à contabilidade com folga para corrigir o que for apontado."]],
    ],
  },
  {
    slug: "abastecimento-com-requisicao-e-qr",
    categoria: "Gestão da frota",
    data: "22/12/2026",
    titulo: "Do vale de papel à requisição com QR",
    resumo: "Como autorizar, abastecer e conferir sem perder o comprovante.",
    corpo: [
      ["O problema do papel", ["O vale pode ser perdido, usado duas vezes ou preenchido depois. Na hora de prestar contas, falta a prova."]],
      ["Com a requisição", ["O responsável autoriza veículo, combustível e litros. Sai um QR que vale uma vez.", "O posto confirma no celular e o preço vem do contrato.", "Hodômetro, tanque, intervalo e preço são conferidos, e o que não fecha é apontado."]],
    ],
  },
  {
    slug: "lgpd-na-frota-publica",
    categoria: "LGPD",
    data: "22/12/2026",
    titulo: "LGPD na frota pública: o que proteger",
    resumo: "CPF, CNH e localização do motorista pedem cuidado.",
    corpo: [
      ["Quais dados aparecem", ["A frota guarda nome, CPF, CNH, viagens, multas e, em alguns casos, a localização do motorista."]],
      ["Cuidados práticos", ["Cada pessoa vê só o que o cargo dela exige.", "CPF e CNH aparecem mascarados para quem não precisa ver.", "A localização só é coletada em serviço, com aviso na tela, e tem prazo para ser apagada."]],
    ],
  },
];
