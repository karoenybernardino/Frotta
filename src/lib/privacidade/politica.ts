// Política de privacidade: texto, versão e o que falta para ela e os Termos valerem. Revisão feita por IA, sem advogado (docs/lgpd/revisao-termos-politica.md).

export const VERSAO = "1.0";
export const DATA = "23/12/2026";
// Enquanto é rascunho. Quando o texto passar a valer, a versão muda e cada pessoa confirma de novo, uma vez.
export const VERSAO_RASCUNHO = "0.1";

export type Empresa = { razao: string; cnpj: string; email: string };
export type Entidade = { nome: string; cnpj: string; escolar: boolean; encarregado: { nome: string; email: string; telefone: string } | null };

/** Dados da empresa do FROTTA: só aqui (variáveis de ambiente). Vazios até a usuária informar. */
export const empresa = (): Empresa => ({
  razao: process.env.FROTTA_RAZAO_SOCIAL ?? "",
  cnpj: process.env.FROTTA_CNPJ ?? "",
  email: process.env.FROTTA_EMAIL_PRIVACIDADE ?? "",
});

export const empresaCompleta = (e: Empresa) => !!(e.razao && e.cnpj && e.email);

/** Versão dos Termos que a pessoa confirma: rascunho até ter os dados da empresa. */
export const versaoTermos = (e: Empresa) => (empresaCompleta(e) ? VERSAO : VERSAO_RASCUNHO);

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
          ["Motorista", "Nome, matrícula, vínculo, CPF, RG, CNH e cursos; viagens, ocorrências, multas e nota", "Conferir a habilitação, registrar quem dirigiu e prestar contas", "Art. 7º, II e III, e art. 23"],
          ["Motorista", "Localização", "Ver a próxima seção", "Art. 7º, III, e art. 23"],
          ["Usuário do sistema (inclusive posto e oficina)", "Nome, CPF quando informado, código de acesso, perfil, IP, aparelho, horário e o que fez", "Entrar com segurança e registrar quem fez cada ação", "Art. 7º, II, e art. 46; Marco Civil, art. 15"],
          ["Quem pede, autoriza, recebe ou assina", "Nome, cargo, CPF de quem recebeu o combustível, nomes dos passageiros, texto dos pedidos e chamados, assinatura", "Controlar o uso do veículo, provar quem deu a autorização e prestar contas ao TCE-CE", "Art. 7º, II e III"],
          ["Responsável pelo envio ao Tribunal", "Nome, cargo, CPF, e-mail, telefone e portaria", "Cumprir o que o SIM exige", "Art. 7º, II"],
          ["Gestor e fiscal do contrato, e encarregado de dados", "Nome, cargo e contato", "Cumprir o contrato com o FROTTA e divulgar o contato do encarregado", "Art. 7º, II"],
          ["Quem aparece em documento anexado", "O que estiver no arquivo (portaria, CNH, comprovante)", "Comprovar o cadastro e o gasto", "Art. 7º, II"],
          ["Fornecedor pessoa física", "Nome, CPF e dados do contrato", "Controlar o gasto e prestar contas ao TCE-CE", "Art. 7º, II"],
          ["Cidadão que pede informação", "Nome, contato (e-mail ou telefone) e texto do pedido e do recurso", "Responder ao pedido (Lei 12.527)", "Art. 7º, II"],
          ["Quem pede um direito sobre os próprios dados", "Nome, tipo de pedido e resposta", "Atender o pedido", "Art. 7º, II"],
          ...(modulo
            ? [
                ["Aluno do transporte escolar", "Nome, série e parada", "Organizar as rotas, no melhor interesse da criança e do adolescente", "Arts. 7º, III, e 14"],
                ["Paciente em viagem de tratamento", "Código dado pela Secretaria, destino, data e hora", "Organizar o transporte", "Art. 11, II, b, e § 2º"],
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
        "Na viagem: entre a saída e o retorno, com a tela do FROTTA aberta, o celular usado na viagem envia a posição, a velocidade e a direção a cada 20 segundos, no máximo. Um aviso fica na tela enquanto isso acontece.",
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
        "TCE-CE: a entidade envia os arquivos do Sistema de Informações Municipais (SIM), com os dados que ele exige, como CPF de responsáveis por lançamentos e abastecimentos.",
        "Portal da frota e API, quando ligados: mostram veículos, gastos e contratos; o portal mostra também o nome de fornecedores e locadores, inclusive pessoa física. Não mostram motorista, CPF, aluno nem paciente.",
        "Posto e oficina: veem só as requisições e os pedidos deles.",
        "Conferência de documento: quem tem o código impresso vê o nome, o cargo e a data de quem assinou.",
        "Equipe do FROTTA: cuida do cadastro do cliente e dos chamados. Para entrar no ambiente da entidade, precisa da autorização do administrador, por até 24 horas, com registro.",
        "Empresas que hospedam o sistema: Supabase (banco de dados e arquivos, em São Paulo) e Vercel (hospedagem). São empresas estrangeiras. O fundo de ruas do mapa vem do OpenFreeMap: o aparelho de quem abre a Frota ao vivo pede a ele os pedaços do mapa da área na tela, o que revela o IP e a área vista, sem nome, placa ou posição exata. Se houver acesso ou cópia fora do Brasil, valem o art. 33 da LGPD e a Resolução CD/ANPD 19/2024.",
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
                ["Aluno", "Até sair da rota ou acabar o ano letivo, na data que a entidade informar"],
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
        "a portabilidade, na forma da regulamentação da ANPD;",
        "a oposição a um uso que descumpra a lei;",
        "a revisão de decisão tomada só pelo sistema.",
        "Fale com o encarregado da entidade, no contato do início desta página. A confirmação e o acesso saem na hora, em formato simples, ou em até 15 dias, em declaração completa (art. 19). Os outros pedidos seguem os prazos das leis que regem o poder público (art. 23, § 3º); se não der para atender na hora, a resposta explica o motivo (art. 18, § 4º). Dado que a lei manda guardar não pode ser apagado a pedido (art. 16). Você também pode levar o caso à ANPD: https://www.gov.br/anpd",
      ],
    },
    {
      titulo: "Segurança e cookies",
      paragrafos: [
        "Cada pessoa vê só o que o cargo dela permite, e as ações ficam registradas. Se houver um incidente com risco ou dano relevante, o FROTTA avisa a entidade, e a entidade avisa você e a ANPD no prazo da regulamentação (hoje, 3 dias úteis; Resolução CD/ANPD 15/2024).",
        "O FROTTA usa só cookies necessários para manter o acesso e encerrar a sessão após 30 minutos sem uso. O aparelho guarda a escolha de tema e, sem sinal, o que ainda falta enviar. Não há cookie de propaganda nem de medição de visitas.",
      ],
    },
    { titulo: "Mudanças", paragrafos: [`Versão ${VERSAO}, de ${DATA}.`] },
  ];
}

/** Aviso curto do app do motorista, antes da primeira viagem. */
export const avisoLocalizacao = (entidade: string, email: string | undefined) =>
  `Entre a saída e o retorno, este celular envia a sua localização para ${entidade}, para o controle da frota. A posição é apagada em 90 dias. Dúvidas: ${email ?? "procure o gestor"}.`;
