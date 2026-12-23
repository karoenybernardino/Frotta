import Link from "next/link";
import { pedirInformacao } from "@/lib/portal/acoes";
import { entidadeDoPortal } from "@/lib/portal/dados";
import { ASSUNTOS } from "@/lib/portal/regras";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

const PERGUNTAS = [
  ["Quem pode usar este portal?", "Qualquer pessoa. Não precisa de cadastro nem de senha."],
  ["Por que não aparece o nome do motorista?", "É dado pessoal. A Lei Geral de Proteção de Dados (Lei 13.709/2018) limita a publicação."],
  ["Os valores batem com o Portal da Transparência do município?", "Este portal mostra o controle da frota. Empenho e pagamento oficiais estão no portal da contabilidade do município."],
  ["Não achei o que procurava.", "Faça um pedido de acesso à informação nesta página. A resposta sai em até 20 dias, prorrogáveis por mais 10."],
];
const GLOSSARIO = [
  ["Empenho", "Reserva do dinheiro antes de comprar ou contratar."],
  ["Posse", "Se o veículo é da entidade (próprio), alugado (locado) ou emprestado (cedido)."],
  ["km/L", "Quantos quilômetros o veículo roda com um litro."],
  ["Fiscal do contrato", "Servidor designado para acompanhar a execução."],
];

// W06: pedido de acesso à informação, atendimento, perguntas, glossário e dados abertos.
export default async function Informacao({ params }: { params: Promise<{ cnpj: string }> }) {
  const { cnpj } = await params;
  const entidade = await entidadeDoPortal(cnpj);
  if (!entidade) return null;

  return (
    <>
      <Cabecalho titulo="Pedir informação e ajuda" texto="Serviço de Informação ao Cidadão, perguntas frequentes e como usar os dados." />
      <Painel aria-labelledby="t-pedido" className="grid gap-4 p-5">
        <h2 id="t-pedido" className="text-lg">
          Pedido de acesso à informação
        </h2>
        <Formulario acao={pedirInformacao} botao="Enviar pedido" limpar>
          <input type="hidden" name="cnpj" value={cnpj} />
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Campo rotulo="Seu nome" name="nome" autoComplete="name" required minLength={3} maxLength={80} />
            <Campo rotulo="CPF ou CNPJ" name="documento" inputMode="numeric" required maxLength={18} />
            <Campo rotulo="E-mail para a resposta" name="email" type="email" autoComplete="email" required maxLength={120} />
            <Escolha rotulo="Assunto" name="assunto">
              {ASSUNTOS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </Escolha>
            <Campo rotulo="O que você quer saber" name="descricao" required minLength={20} maxLength={1000} className="min-[700px]:col-span-2" />
          </div>
          <p className="text-xs text-muted">
            Não precisa dizer o motivo do pedido. Usamos seu nome, documento e e-mail só para responder ao pedido.{" "}
            <Link href={`/privacidade/${cnpj}`} className="underline">
              Veja a política de privacidade.
            </Link>
          </p>
        </Formulario>
      </Painel>
      <Painel aria-labelledby="t-atendimento" className="grid gap-2 p-5">
        <h2 id="t-atendimento" className="text-lg">
          Atendimento
        </h2>
        <p>{entidade.rodape || "Procure a ouvidoria da prefeitura ou câmara."}</p>
        <p className="text-muted">Se negarem ou não responderem, cabe recurso em até 10 dias à autoridade superior.</p>
      </Painel>
      <Painel aria-labelledby="t-perguntas" className="grid gap-2 p-5">
        <h2 id="t-perguntas" className="text-lg">
          Perguntas frequentes
        </h2>
        {PERGUNTAS.map(([p, resposta]) => (
          <details key={p}>
            <summary className="cursor-pointer font-medium">{p}</summary>
            <p className="pt-1 text-muted">{resposta}</p>
          </details>
        ))}
      </Painel>
      <Painel aria-labelledby="t-glossario" className="grid gap-2 p-5">
        <h2 id="t-glossario" className="text-lg">
          Glossário
        </h2>
        <dl className="grid gap-2">
          {GLOSSARIO.map(([termo, significado]) => (
            <div key={termo}>
              <dt className="font-medium">{termo}</dt>
              <dd className="text-muted">{significado}</dd>
            </div>
          ))}
        </dl>
      </Painel>
      <Painel aria-labelledby="t-dados" className="grid gap-2 p-5">
        <h2 id="t-dados" className="text-lg">
          Dados abertos e acessibilidade
        </h2>
        <p>Formatos: CSV (separado por ponto e vírgula, UTF-8), ODS, JSON e PDF.</p>
        <p className="break-all">
          Acesso por outros sistemas, em JSON e sem senha: /transparencia/{cnpj}/dados/ seguido de veiculos, fornecedores, gastos, abastecimentos, manutencoes, locacoes ou contratos. Os registros
          aceitam ?mes=AAAA-MM.
        </p>
        <p className="text-muted">Contraste conferido, uso por teclado, leitor de tela e tema claro ou escuro. Não publicamos nome de motorista nem CPF ou endereço de pessoa física.</p>
      </Painel>
    </>
  );
}
