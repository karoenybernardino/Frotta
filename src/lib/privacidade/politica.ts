// Política de privacidade: texto, versão e o que falta para ela valer. Origem: anexo da revisão jurídica (IA, sem advogado).

export const VERSAO = "1.0";
export const DATA = "22/12/2026";
// Enquanto é rascunho. Quando o texto passar a valer, a versão muda e cada pessoa confirma de novo, uma vez.
export const VERSAO_RASCUNHO = "0.1";
export const VERSAO_TERMOS = VERSAO_RASCUNHO;

export type Empresa = { razao: string; cnpj: string; email: string };
export type Entidade = { nome: string; cnpj: string; escolar: boolean; encarregado: { nome: string; email: string; telefone: string } | null };

/** Dados da empresa do FROTTA: só aqui (variáveis de ambiente). Vazios até a usuária informar. */
export const empresa = (): Empresa => ({
  razao: process.env.FROTTA_RAZAO_SOCIAL ?? "",
  cnpj: process.env.FROTTA_CNPJ ?? "",
  email: process.env.FROTTA_EMAIL_PRIVACIDADE ?? "",
});

export const empresaCompleta = (e: Empresa) => !!(e.razao && e.cnpj && e.email);

export function pendencias(e: Empresa, entidade?: Entidade | null): string[] {
  return [
    ...(empresaCompleta(e) ? [] : ["Faltam razão social, CNPJ ou e-mail de privacidade do FROTTA."]),
    ...(entidade && !entidade.encarregado ? ["Falta o encarregado de dados da entidade."] : []),
  ];
}

/** Só a política completa de uma entidade vale e pede ciência. */
export const vigente = (e: Empresa, entidade: Entidade | null | undefined) => !!entidade && pendencias(e, entidade).length === 0;

export const cnpjFormatado = (c: string) => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

export type Secao = { titulo: string; paragrafos?: string[]; lista?: string[]; tabela?: { colunas: string[]; linhas: string[][] } };

/** Versão da política que a pessoa confirma: rascunho até ter os dados da empresa e o encarregado. */
export const versaoPolitica = (e: Empresa, temEncarregado: boolean) => (empresaCompleta(e) && temEncarregado ? VERSAO : VERSAO_RASCUNHO);

const FALTA = "a definir";

export function secoes(e: Empresa, entidade?: Entidade | null): Secao[] {
  const nome = entidade?.nome ?? "a Prefeitura ou Câmara que usa o sistema";
  const enc = entidade?.encarregado;
  const modulo = !!entidade?.escolar;
  return [
    {
      titulo: "Quem cuida dos seus dados",
      paragrafos: [
        `${entidade ? `${nome}, CNPJ ${cnpjFormatado(entidade.cnpj)},` : "A entidade (Prefeitura ou Câmara) que usa o sistema"} decide como os seus dados são usados. Ela é a controladora. ${e.razao || "A empresa do FROTTA (razão social a definir)"}, CNPJ ${e.cnpj || FALTA}, fornece o sistema FROTTA e trata os dados seguindo as instruções dela. É a operadora.`,
      ],
      lista: [
        `Encarregado de dados da entidade: ${enc ? `${enc.nome}, ${enc.email}, ${enc.telefone}` : FALTA}`,
        `Contato de privacidade do FROTTA: ${e.email || FALTA}`,
      ],
    },
    {
      titulo: "Que dados usamos e para quê",
      tabela: {
        colunas: ["De quem", "Dados", "Para quê", "Base na LGPD"],
        linhas: [
          ["Motorista", "Nome, CPF, RG, CNH, viagens, ocorrências, multas", "Conferir a habilitação, registrar quem dirigiu e prestar contas", "Art. 7º, II e III, e art. 23"],
          ["Motorista", "Localização", "Ver a próxima seção", "Art. 7º, III, e art. 23"],
          ["Usuário do sistema", "Nome, e-mail, cargo, IP, aparelho e horário de acesso", "Entrar com segurança e registrar quem fez cada ação", "Art. 7º, II, e art. 46"],
          ["Fornecedor pessoa física", "Nome, CPF e dados do contrato", "Controlar o gasto e prestar contas ao TCE-CE", "Art. 7º, II"],
          ["Cidadão que pede informação", "Nome, CPF ou CNPJ, e-mail e texto do pedido", "Responder ao pedido", "Art. 7º, II"],
          ...(modulo
            ? [
                ["Aluno do transporte escolar", "Nome, série e parada", "Organizar as rotas", "Arts. 7º, III, e 14"],
                ["Paciente em viagem de tratamento", "Código dado pela Secretaria, destino, data e hora", "Organizar o transporte", "Art. 11, II, b"],
              ]
            : []),
        ],
      },
      paragrafos: ["Por serem usados para cumprir a lei e executar serviço público, esses dados não dependem do seu consentimento."],
    },
    {
      titulo: "Localização do motorista",
      lista: [
        "No posto: quando você toca em \"Estou no posto\", o sistema lê a posição uma vez e guarda só a distância até o posto, a precisão e o resultado. A posição não é guardada.",
        "Na viagem: entre a saída e o retorno, com a tela do FROTTA aberta, o celular da entidade envia a posição, a velocidade e a direção a cada 20 segundos, no máximo. Um aviso fica na tela enquanto isso acontece.",
        "Quem vê: o gestor, o controle interno e o responsável pelo transporte da sua secretaria.",
        "Por quanto tempo: a posição da viagem é apagada depois de 90 dias.",
      ],
      paragrafos: ["Ficar sem sinal não é infração. Qualquer providência depende da análise de uma pessoa."],
    },
    {
      titulo: "Nota do motorista",
      paragrafos: ["O sistema calcula uma nota de 0 a 100 com multas, ocorrências, atrasos na devolução e consumo dos últimos 90 dias. Você vê a sua nota e o que tirou pontos. Ela serve para orientar e treinar. Se discordar, toque em \"Pedir revisão\". Uma pessoa vai analisar e responder."],
    },
    {
      titulo: "Com quem compartilhamos",
      lista: [
        "TCE-CE: recebe os dados que o Sistema de Informações Municipais exige, como nome e CPF do responsável pelo lançamento.",
        "Portal da frota, quando ligado: mostra veículos, gastos, contratos e fornecedores. Não mostra motorista, CPF, aluno nem paciente.",
        "Empresas que hospedam o sistema: Supabase (banco de dados e arquivos, em São Paulo) e Vercel (hospedagem). São empresas estrangeiras. Se houver acesso ou cópia fora do Brasil, valem as regras do art. 33 da LGPD.",
        "Autoridades: quando a lei ou uma ordem judicial obrigar.",
      ],
      paragrafos: ["Não vendemos dados nem os usamos para propaganda."],
    },
    {
      titulo: "Por quanto tempo guardamos",
      tabela: {
        colunas: ["Dado", "Prazo"],
        linhas: [
          ["Lançamentos, comprovantes e registro de ações", "Pelo menos 5 anos"],
          ["Registros de acesso", "Pelo menos 6 meses"],
          ["Posição durante a viagem", "90 dias"],
          ...(modulo
            ? [
                ["Aluno", "Até sair da rota ou acabar o ano letivo"],
                ["Código do paciente", "Até a entrega do mês da viagem na prestação de contas"],
              ]
            : []),
        ],
      },
      paragrafos: ["O prazo pode ser maior se a tabela de documentos da entidade ou o TCE-CE exigir."],
    },
    {
      titulo: "Seus direitos",
      paragrafos: ["Você pode pedir, sem custo:"],
      lista: [
        "a confirmação de que usamos os seus dados e o acesso a eles;",
        "a correção do que estiver errado ou incompleto;",
        "o bloqueio, a anonimização ou a eliminação do que for desnecessário ou irregular;",
        "a informação sobre com quem os dados foram compartilhados;",
        "a portabilidade, quando couber;",
        "a oposição a um uso que descumpra a lei;",
        "a revisão de decisão tomada só pelo sistema.",
        "Fale com o encarregado da entidade, no contato do início desta página. A resposta sai em até 15 dias. Dado que a lei manda guardar não pode ser apagado a pedido. Se não concordar com a resposta, você pode procurar a ANPD: https://www.gov.br/anpd",
      ],
    },
    {
      titulo: "Segurança e cookies",
      paragrafos: [
        "Cada pessoa vê só o que o cargo dela permite, e as ações ficam registradas. Se houver um incidente com risco relevante para você, a entidade avisará você e a ANPD.",
        "O FROTTA usa só cookies necessários para manter o acesso e encerrar a sessão após 30 minutos sem uso. Não há cookie de propaganda.",
      ],
    },
    { titulo: "Mudanças", paragrafos: [`Versão ${VERSAO}, de ${DATA}.`] },
  ];
}

/** Aviso curto do app do motorista, antes da primeira viagem. */
export const avisoLocalizacao = (entidade: string, email: string | undefined) =>
  `Entre a saída e o retorno, este celular envia a sua localização para ${entidade}, para o controle da frota. A posição é apagada em 90 dias. Dúvidas: ${email ?? "procure o gestor"}.`;
