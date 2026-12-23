/* eslint-disable @next/next/no-img-element -- imagens estáticas já no tamanho final. */
import type { Metadata } from "next";
import Link from "next/link";
import { ARTIGOS } from "@/lib/blog";
import { Icone, type NomeIcone } from "@/ui/Icone";
import { MapaDemo } from "./MapaDemo";
import { MenuSite } from "./MenuSite";
import { RodapeSite } from "./SiteBase";

// Só o que a Frota ao vivo faz de verdade (decisões 0008 e 0013).
const VANTAGENS = ["Só durante a viagem", "Sem rastreador no veículo", "Cada secretaria vê a sua", "Posições apagadas em 90 dias"];
const MAPA = [
  ["A garagem registra a saída", "O guarda anota o veículo, o motorista e o hodômetro. A viagem começa aí."],
  ["O celular envia a posição", "Só durante a viagem, com o app do FROTTA aberto e a tela ligada. O motorista vê o aviso na tela."],
  ["O gestor acompanha no mapa", "Atualiza a cada 15 segundos: andando, parado ou sem sinal há mais de 5 minutos. Cada responsável vê a sua secretaria."],
  ["A entrada encerra o envio", "Depois do retorno o sistema não recebe mais posição. As posições são apagadas em 90 dias."],
];

export const metadata: Metadata = {
  title: "FROTTA: gestão de frota para Prefeituras e Câmaras do Ceará",
  description: "Registre o dia a dia da frota e gere os arquivos de veículos que o TCE-CE exige no SIM, tabelas 989 a 995.",
};

const SECOES = [["topo", "Início"], ["como", "Como funciona"], ["diferenciais", "Diferenciais"], ["sim", "TCE-CE"], ["perfis", "Perfis"], ["contratar", "Módulos"], ["perguntas", "Perguntas"]];

// Avisos que aparecem sobre as telas de exemplo e a faixa que corre: enfeite, o conteúdo está no resto da página.
const AVISOS = ["QR conferido no posto", "Preço acima do contrato", "Arquivo 994 pronto"];
const FAIXA = ["Requisição com QR", "Tabelas 989 a 995", "Multas e prazos", "Manutenção planejada", "Trilha de auditoria", "Transporte escolar"];

const COMECO = [
  ["Entidade e órgãos", "Órgãos e unidades orçamentárias vêm da base pública do TCE-CE, sem digitar."],
  ["Frota que já existe", "A planilha do município entra de uma vez, uma linha por veículo."],
  ["Acessos por cargo", "Cada pessoa recebe o próprio código e senha, e vê só a parte dela."],
  ["Mês a mês", "Lança no dia em que acontece. No fechamento, saem os arquivos do SIM."],
];

const PERFIS: [NomeIcone, string, string][] = [
  ["frota", "Gestor da frota", "Cuida da frota inteira, resolve os avisos e fecha o mês do SIM."],
  ["uso", "Responsável da secretaria", "Organiza veículos, viagens e requisições de abastecimento da própria pasta."],
  ["doc", "Fiscal do contrato", "Acompanha contratos, compara o preço pago e confere a nota do posto."],
  ["lupa", "Controle interno", "Consulta tudo, audita pela trilha e não altera nenhum registro."],
  ["rel", "Prefeito ou presidente", "Vê no celular o custo, os veículos ociosos, os alertas graves e o prazo do SIM."],
  ["condutor", "Quem pede veículo", "Faz a solicitação ou a reserva e acompanha o pedido."],
  ["engr", "Administrador", "Cadastra usuários, órgãos e as regras da entidade."],
  ["chave", "Oficina", "Recebe o pedido de orçamento e responde com valor e prazo, sem ver o resto."],
];

const CAMINHO = [
  ["Requisição", "O responsável autoriza veículo, combustível e litros. Sai um QR que vale uma vez.", "REQ-2026-0152"],
  ["Posto", "O frentista lê o QR no mesmo app, vê o limite e confirma. O preço vem do contrato."],
  ["Provas", "Cupom e fotos da bomba e do hodômetro anexados ao lançamento. O motorista marca a presença no posto pelo celular."],
  ["Conferência", "Hodômetro, tanque, intervalo e preço são testados. O que não fecha é apontado."],
  ["Arquivo do mês", "No fechamento, o lançamento entra na tabela 994, pronto para a contabilidade.", "CV202611.VCL"],
];

const TRAVAS = [
  ["Hodômetro menor que o anterior", "O número informado é comparado com os registros do veículo.", true],
  ["Litros acima da capacidade do tanque", "Não dá para lançar mais do que o veículo carrega.", true],
  ["QR já usado", "A mesma requisição não abastece duas vezes.", true],
  ["Preço acima do contrato", "O litro cobrado é comparado com o contrato do posto.", false],
  ["Abastecimento repetido", "Lançamentos quase iguais do mesmo veículo são apontados.", false],
  ["Abastecimento longe do posto", "A presença marcada no celular não bate com o endereço do posto.", false],
] as const;

const CONTROLE: [NomeIcone, string, string][] = [
  ["bomba", "Abastecimento com QR", "Cada requisição vale um abastecimento. O posto confirma no celular, sem cartão e sem vale de papel."],
  ["chave", "Manutenção planejada e corretiva", "Revisão por quilometragem, hora ou prazo, e ordem de serviço aprovada antes de o carro entrar na oficina."],
  ["multa", "Multas sem perder prazo", "Infração ligada ao veículo e a quem dirigia, com as datas de indicação, recurso e pagamento."],
  ["doc", "Fornecedores e contratos", "Postos e oficinas com vigência, preço contratado, saldo e aviso antes de vencer."],
  ["rel", "Relatórios que respondem", "Custo e consumo por veículo, motorista, secretaria ou fornecedor."],
  ["lupa", "Rastro de cada registro", "Quem fez, quando e o que mudou. Dá para reconstituir qualquer lançamento."],
];

const TABELAS = [
  [989, "Veículos municipais", "Entrada ou mudança de dado"],
  [990, "Veículos locados", "Contrato de locação"],
  [991, "Veículos cedidos por terceiros", "Termo de cessão"],
  [992, "Destinação de veículos", "Janeiro e a cada mudança"],
  [993, "Baixa na destinação", "Fim ou troca de destinação"],
  [994, "Controle de abastecimento", "Todo mês"],
  [995, "Controle de manutenção", "Mês da ordem de serviço"],
] as const;

const LEIS = [
  ["TCE-CE, SIM", "Arquivos de veículos conferidos", "Tabelas 989 a 995 geradas a partir do que foi lançado no mês, com os erros apontados antes da entrega."],
  ["Lei 14.133/2021", "Contratos acompanhados", "Contratos de combustível e oficina com vigência, preço e saldo no sistema."],
  ["Lei 12.527/2011", "Acesso à informação", "Resposta a pedidos com dados filtrados e sem dados pessoais, e Portal da Transparência que o prefeito liga quando quiser."],
  ["Lei 13.709/2018", "Proteção de dados", "Cada perfil vê só o necessário, CPF e CNH mascarados e registro de quem consultou."],
  ["Fim do contrato", "Os dados são do órgão", "Histórico em CSV e JSON, com a lista dos anexos e termo de entrega. Os arquivos se baixam no sistema."],
];

const DIFERENCIAIS: [string, [string, string][]][] = [
  ["Contra o desperdício", [
    ["Preço comparado com a ANP", "O litro pago ao lado da média da pesquisa no município ou no estado."],
    ["Veículo que dá prejuízo", "Aviso quando a manutenção do ano pesa demais sobre o valor do veículo, e quando ele fica parado."],
    ["Fora do lugar", "Abastecimento marcado longe do posto é apontado."],
    ["Máquina por hora", "Revisão de trator e retroescavadeira controlada pelo horímetro."],
    ["Do pátio ao leilão", "Laudo, avaliação, leilão e baixa do patrimônio no mesmo registro."],
  ]],
  ["Na hora da auditoria", [
    ["Pacote de defesa", "Um PDF por veículo ou período com lançamentos, fotos, notas e a trilha de quem fez."],
    ["Pedido de informação", "Os dados saem filtrados e sem dados pessoais, para responder pela Lei de Acesso."],
    ["Assinatura com conferência", "Assina com a senha do sistema. Qualquer pessoa confere o documento pelo código."],
    ["Papel timbrado da entidade", "Os documentos saem com o brasão, o cabeçalho e o rodapé que o órgão já usa."],
    ["Controle Interno só consulta", "Acesso de leitura para auditar sem alterar nada."],
  ]],
  ["No dia a dia do município", [
    ["Transporte escolar e de pacientes", "Rotas, alunos, custo por rota e agenda de viagens de TFD."],
    ["Painel do prefeito", "Poucos números no celular: custo, ociosos, alertas graves e o prazo do SIM."],
    ["Portal do fornecedor", "Posto e oficina têm acesso próprio e veem só o que é deles."],
    ["Dados do próprio TCE-CE", "Órgãos e unidades orçamentárias vêm da base pública do Tribunal, sem digitar."],
    ["Suporte e treinamento", "Conversa com a equipe e treinamento dentro do sistema."],
  ]],
];

const SEGURANCA: [NomeIcone, string, string][] = [
  ["lupa", "Trilha de auditoria", "Toda mudança fica registrada com autor, data e o valor anterior."],
  ["condutor", "Acesso por perfil", "Cada pessoa faz só a sua parte. Quem entra para fiscalizar não altera."],
  ["entrar", "Acesso de cada um", "Código próprio e senha, com segundo fator para os perfis de mais acesso. Cada entidade vê somente os próprios dados."],
  ["certo", "Dados pessoais", "CPF e CNH aparecem mascarados para quem não precisa ver. A consulta a dados pessoais é registrada."],
  ["doc", "Documentos", "Pedidos, requisições e cotações viram PDF com protocolo, assinaturas e código de conferência."],
  ["frota", "Local só em serviço", "Não há rastreador no veículo. O celular informa o local durante a viagem e no posto, com aviso na tela. Nada é coletado com o app fechado."],
];

const MODULOS: [NomeIcone, string, string[]][] = [
  ["frota", "Base", ["Veículos, locados e cedidos", "Arquivos do SIM", "Condutores, escala e garagem", "Fornecedores e contratos", "Relatórios e auditoria"]],
  ["bomba", "Combustível", ["Requisição com QR", "Posto confirma no celular", "Anexos e presença no posto", "Preço contra a ANP", "Tanque próprio"]],
  ["chave", "Manutenção", ["Ordem de serviço", "Cotação entre oficinas", "Preventiva por km, prazo ou hora", "Pneus e peças", "Veículo substituto"]],
  ["multa", "Multas e sinistros", ["Multa por condutor", "Prazos de recurso", "Licenciamento e seguro", "Sinistro com fotos", "Outras despesas"]],
  ["escola", "Escolar e pacientes", ["Rotas e alunos", "Custo por rota", "Viagens de TFD", "Só os dados necessários", "Prestação de contas"]],
];

const PERGUNTAS = [
  ["Precisa instalar algum equipamento no veículo?", "Não. O FROTTA funciona no navegador e no celular. Durante a viagem, usa o local do celular do motorista."],
  ["O motorista consegue usar sem internet?", "Em parte. A ocorrência fica guardada no aparelho e é enviada quando o sinal volta, com a tela já aberta. Saída, retorno e abastecimento precisam de internet."],
  ["O FROTTA envia os arquivos ao Tribunal?", "Ele gera e confere os arquivos de veículos. Quem envia é a contabilidade, pelo SimWeb, junto com a remessa do mês."],
  ["Atende outros Tribunais de Contas?", "Não. O sistema é feito para o SIM do TCE-CE."],
  ["Serve para Câmara Municipal?", "Sim. Prefeituras e Câmaras do Ceará."],
  ["Se o contrato acabar, os dados ficam presos?", "Não. O administrador exporta o histórico em CSV e JSON, com a lista dos anexos e termo de entrega. Os arquivos se baixam no sistema."],
  ["A frota que já temos precisa ser digitada de novo?", "Não. Dá para importar a planilha de veículos do município, uma linha por veículo."],
  ["De quem são os dados, pela LGPD?", "Do órgão, que é o controlador. O FROTTA é o operador e trata os dados seguindo as instruções dele."],
  ["Precisa de certificado digital para assinar?", "A assinatura com a senha do sistema não usa certificado. Ato de Prefeito ou de Presidente de Câmara pede certificado ICP-Brasil, que o FROTTA não oferece."],
];

export default function Pagina() {
  // Contato comercial: sem as variáveis, a página não oferece demonstração.
  const email = process.env.FROTTA_CONTATO_EMAIL;
  const zap = process.env.FROTTA_CONTATO_WHATSAPP?.replace(/\D/g, "");
  const temContato = Boolean(email || zap);
  const temDemo = process.env.FROTTA_DEMO === "1"; // o mesmo que libera /demo (decisão 0012)
  const logo = <img src="/marca/frotta-logo-negativo.svg" alt="FROTTA" width={520} height={92} />;

  return (
    <div className="site">
      <header className="topo-s noite">
        <div className="in">
          <a href="#topo" aria-label="FROTTA, voltar ao começo">{logo}</a>
          <nav aria-label="Seções">
            {SECOES.map(([id, rotulo]) => <a key={id} href={`#${id}`}>{rotulo}</a>)}
          </nav>
          <div className="acoes">
            <a className="entrar" href="/entrar"><Icone nome="entrar" className="size-4" />Entrar</a>
            {temContato && <a className="bt des demo" href="#contato">Pedir demonstração</a>}
            <MenuSite secoes={SECOES} />
          </div>
        </div>
      </header>

      <main id="topo">
        <section className="capa noite" aria-labelledby="h-capa">
          <div className="in">
            <div>
              <h1 id="h-capa">A frota da prefeitura pronta para o <span className="realce">TCE-CE</span>.</h1>
              <p className="lead">O FROTTA registra cada saída, abastecimento e manutenção, confere o dado e gera os arquivos de veículos que o SIM exige. Para Prefeituras e Câmaras do Ceará.</p>
              <div className="chamadas">
                <a className="bt" href="#como">Ver como funciona</a>
                {temContato && <a className="bt des" href="#contato">Pedir demonstração</a>}
              </div>
              {temDemo && <a className="experimente" href="/demo">Experimentar sem senha, numa prefeitura fictícia</a>}
            </div>
            <div className="vitrine">
              <figure className="janela"><img src="/marca/site/site-inicio.jpg" width={1920} height={1200} alt="Tela inicial do FROTTA: a lista do que resolver no mês e a situação de cada tabela do SIM." /></figure>
              <figure className="fone"><img src="/marca/site/site-app.jpg" width={780} height={1560} alt="App do motorista: viagem em curso e reservas, com dados de exemplo." /></figure>
              {AVISOS.map((a) => <span key={a} className="aviso-vivo" aria-hidden="true"><Icone nome="certo" className="size-4" />{a}</span>)}
              <p className="legenda">Telas ilustrativas, com dados de exemplo.</p>
            </div>
          </div>
        </section>

        <div className="faixa noite" aria-hidden="true">
          <div>{[...FAIXA, ...FAIXA].map((t, i) => <span key={i}>{t}</span>)}</div>
        </div>

        <section className="sec luz" aria-labelledby="h-comeco">
          <div className="in">
            <p className="selo">Primeiros passos</p><h2 id="h-comeco">Do cadastro à <em>primeira remessa</em></h2>
            <p className="lead">Quatro passos para a entidade começar a usar.</p>
            <ol className="passos">
              {COMECO.map(([t, d]) => <li key={t} className="vidro salta"><h3>{t}</h3><p>{d}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="sec faixa-cor" id="como" aria-labelledby="h-como">
          <div className="in">
            <p className="selo">Como funciona</p><h2 id="h-como">Um abastecimento, do pedido ao <em>arquivo do SIM</em></h2>
            <p className="lead">O dado é digitado uma vez, por quem estava lá. Depois disso ele só anda.</p>
            <ol className="caminho">
              {CAMINHO.map(([t, d, codigo]) => <li key={t}><h3>{t}</h3><p>{d}</p>{codigo && <code>{codigo}</code>}</li>)}
            </ol>
          </div>
        </section>

        <section className="sec luz" id="mapa" aria-labelledby="h-mapa">
          <div className="in">
            <p className="selo">Frota ao vivo</p><h2 id="h-mapa">Veja onde a frota está, <em>enquanto ela roda</em></h2>
            <p className="lead">Demonstração com veículos inventados. No sistema, cada carro aparece onde o celular do motorista está.</p>
            <ul className="marcados">
              {VANTAGENS.map((v) => <li key={v}>{v}</li>)}
            </ul>
            <div className="dois meio mapa-bloco">
              <MapaDemo />
              <ol className="passos-mapa">
                {MAPA.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}
              </ol>
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="h-travas">
          <div className="in dois">
            <div>
              <p className="selo">Travas</p><h2 id="h-travas">O erro para <em>antes de virar achado</em> de auditoria</h2>
              <p className="lead">Algumas travas impedem de salvar, outras avisam quem fiscaliza. A mensagem diz o que houve e como corrigir.</p>
            </div>
            <ul className="travas">
              {TRAVAS.map(([t, d, bloqueia]) => (
                <li key={t}><b>{t}</b><span>{d}</span><em className={bloqueia ? "bloqueia" : "avisa"}>{bloqueia ? "Impede salvar" : "Avisa o fiscal"}</em></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="sec luz" aria-labelledby="h-ctl">
          <div className="in">
            <div className="centro"><p className="selo">Controle</p><h2 id="h-ctl">Controle completo para <em>frotas públicas</em></h2><p className="lead">Do abastecimento ao relatório, cada etapa deixa registro.</p></div>
            <ul className="controle">
              {CONTROLE.map(([i, t, d]) => <li key={t} className="vidro"><i><Icone nome={i} /></i><h3>{t}</h3><p>{d}</p></li>)}
            </ul>
          </div>
        </section>

        <section className="sec faixa-cor" id="sim" aria-labelledby="h-sim">
          <div className="in">
            <div className="dois">
              <div>
                <p className="selo">TCE-CE</p><h2 id="h-sim">As sete tabelas de veículos do SIM, <em>no mesmo lugar</em></h2>
                <p className="lead">O FROTTA mostra o que falta em cada tabela, aponta o registro com erro e gera os arquivos do mês.</p>
                <p className="nota-sim">O FROTTA entrega os arquivos da frota. A contabilidade junta à remessa do mês e envia pelo SimWeb.</p>
              </div>
              <table className="tabelas">
                <thead><tr><th scope="col">Tabela</th><th scope="col">Conteúdo</th><th scope="col">Quando vai</th></tr></thead>
                <tbody>{TABELAS.map(([n, c, q]) => <tr key={n}><td>{n}</td><th scope="row">{c}</th><td>{q}</td></tr>)}</tbody>
              </table>
            </div>
            <figure className="janela sim-tela"><img src="/marca/site/site-fechamento.jpg" width={1920} height={1200} loading="lazy" alt="Tela de fechamento do mês: as tabelas 989 a 995 com a quantidade de registros, os erros a corrigir e os passos da entrega." /></figure>
            <p className="legenda">Fechamento do mês, em tela ilustrativa.</p>
          </div>
        </section>

        <section className="sec" aria-labelledby="h-leis">
          <div className="in">
            <p className="selo">Leis</p><h2 id="h-leis">Feito para quem <em>presta contas</em></h2>
            <p className="lead">O que a lei e o Tribunal cobram, e o que o FROTTA entrega em cada caso.</p>
            <ul className="leis">{LEIS.map(([l, t, d]) => <li key={l}><b>{l}</b><h3>{t}</h3><p>{d}</p></li>)}</ul>
          </div>
        </section>

        <section className="sec difs noite" id="diferenciais" aria-labelledby="h-dif">
          <div className="in">
            <p className="selo">Diferenciais</p><h2 id="h-dif">O que o FROTTA tem <em>de diferente</em></h2>
            <p className="lead">Além do controle que se espera de um sistema de frota.</p>
            <div className="grupos">
              {DIFERENCIAIS.map(([grupo, itens]) => (
                <div key={grupo}><h3>{grupo}</h3><ul>{itens.map(([t, d]) => <li key={t}><b>{t}</b>{d}</li>)}</ul></div>
              ))}
            </div>
          </div>
        </section>

        <section className="sec faixa-cor" id="app" aria-labelledby="h-app">
          <div className="in dois meio">
            <div>
              <p className="selo">Aplicativo</p><h2 id="h-app">Um app para quem está <em>na rua e no posto</em></h2>
              <p className="lead">O código de acesso decide o que cada um vê.</p>
              <dl className="quem">
                <div><dt>Motorista</dt><dd>Vê a viagem e as reservas, mostra o QR ao posto, marca a presença e registra ocorrência.</dd></div>
                <div><dt>Guarda da garagem</dt><dd>Registra quem saiu e quem voltou, com hodômetro e hora.</dd></div>
                <div><dt>Posto</dt><dd>O frentista lê o QR e confirma os litros. O posto consulta o histórico das próprias requisições.</dd></div>
              </dl>
            </div>
            <div className="celulares">
              <figure className="fone"><img src="/marca/site/site-app-abastecer.jpg" width={780} height={1560} loading="lazy" alt="App do motorista: QR da requisição para mostrar ao posto, com dados de exemplo." /></figure>
              <figure className="fone"><img src="/marca/site/site-app.jpg" width={780} height={1560} loading="lazy" alt="App do motorista: viagem em curso e reservas, com dados de exemplo." /></figure>
            </div>
          </div>
        </section>

        <section className="sec luz" id="perfis" aria-labelledby="h-perfis">
          <div className="in">
            <p className="selo">Perfis</p><h2 id="h-perfis">Cada cargo entra e acha <em>o que é seu</em></h2>
            <p className="lead">O perfil decide o menu, os dados e o que a pessoa pode mudar.</p>
            <ul className="perfis">
              {PERFIS.map(([i, t, d]) => <li key={t} className="vidro salta"><i><Icone nome={i} /></i><h3>{t}</h3><p>{d}</p></li>)}
            </ul>
          </div>
        </section>

        <section className="sec faixa-cor" id="seguranca" aria-labelledby="h-seg">
          <div className="in">
            <p className="selo">Segurança</p><h2 id="h-seg">Segurança e LGPD: quem lançou, quando e <em>com que prova</em></h2>
            <p className="lead">É a pergunta que o controle interno e o Tribunal fazem. O sistema guarda a resposta.</p>
            <ul className="colunas">{SEGURANCA.map(([i, t, d]) => <li key={t} className="salta"><i><Icone nome={i} /></i><h3>{t}</h3><p>{d}</p></li>)}</ul>
            <p className="mais"><Link href="/privacidade">Ler a Política de privacidade</Link></p>
          </div>
        </section>

        <section className="sec contratar luz" id="contratar" aria-labelledby="h-cont">
          <div className="in">
            <div className="centro"><p className="selo">Módulos</p><h2 id="h-cont">Módulos <em>do FROTTA</em></h2><p className="lead">Use só o que a sua frota precisa.</p></div>
            <ul className="modulos">
              {MODULOS.map(([i, nome, itens]) => (
                <li key={nome} className="vidro"><i><Icone nome={i} /></i><h3>{nome}</h3><ul>{itens.map((x) => <li key={x}><Icone nome="certo" className="size-3.5" />{x}</li>)}</ul></li>
              ))}
            </ul>
            <div className="depois centro"><p className="fraco">O Portal da Transparência vai para toda entidade. O prefeito, ou o presidente da Câmara, decide se liga.</p></div>
          </div>
        </section>

        <section className="sec" id="perguntas" aria-labelledby="h-faq">
          <div className="in dois">
            <div className="faq-lado">
              <p className="selo">Dúvidas</p><h2 id="h-faq">Perguntas que a <em>prefeitura faz</em></h2>
              <p className="lead">Ficou outra dúvida? {temContato ? <a href="#contato">Fale com a gente</a> : <a href="/termos">Veja os Termos de uso</a>}.</p>
            </div>
            <div className="faq">{PERGUNTAS.map(([p, r]) => <details key={p} name="faq" className="vidro"><summary>{p}</summary><p>{r}</p></details>)}</div>
          </div>
        </section>

        <section className="sec faixa-cor" aria-labelledby="h-blog">
          <div className="in">
            <p className="selo">Blog</p><h2 id="h-blog">Para ler sobre <em>frota pública</em></h2>
            <ul className="artigos tres">
              {ARTIGOS.slice(0, 3).map((a) => (
                <li key={a.slug}><span>{a.categoria}</span><h3><Link href={`/blog/${a.slug}`}>{a.titulo}</Link></h3><p>{a.resumo}</p></li>
              ))}
            </ul>
            <p className="mais"><Link href="/blog">Ver todos os textos</Link></p>
          </div>
        </section>

        {temContato && (
          <section className="sec contato noite" id="contato" aria-labelledby="h-fale">
            <div className="in">
              <p className="selo">Contato</p><h2 id="h-fale">Veja o FROTTA com a <em>rotina da sua frota</em></h2>
              <p className="lead">Conte quantos veículos a entidade tem e como o controle é feito hoje.</p>
              <div className="chamadas">
                {zap && <a className="bt des" href={`https://wa.me/${zap}`}>Chamar no WhatsApp</a>}
                {email && <a className="bt" href={`mailto:${email}`}>{email}</a>}
              </div>
            </div>
          </section>
        )}
      </main>

      <RodapeSite />
    </div>
  );
}
