import type { Metadata } from "next";
import Link from "next/link";
import { DATA, VERSAO, empresa, empresaCompleta, type Empresa } from "@/lib/privacidade/politica";
import { PaginaSite } from "../SiteBase";

export const metadata: Metadata = { title: "Termos de uso · FROTTA" };

const termos = (e: Empresa): [string, string[]][] => [
  ["O serviço", [
    "O FROTTA é um sistema na internet para Prefeituras e Câmaras Municipais do Ceará registrarem o dia a dia da frota e gerarem os arquivos de veículos do SIM.",
    `Quem fornece: ${e.razao || "razão social a definir"}, CNPJ ${e.cnpj || "a definir"}. Contato de privacidade: ${e.email || "a definir"}.`,
  ]],
  ["Contratação", [
    "O uso depende de contrato com o órgão, regido pela Lei 14.133/2021. Preço, prazo, suporte, garantias e penalidades são os do contrato, que prevalece sobre estes termos.",
    "Estes termos valem para quem usa o sistema em nome do órgão, do posto ou da oficina. Não criam cobrança para essas pessoas nem tiram direito garantido em lei.",
  ]],
  ["Contas e acesso", [
    "Cada pessoa usa o próprio código de acesso e a própria senha, e não os empresta.",
    "Perfis de mais acesso usam um segundo fator. A sessão encerra após 30 minutos sem uso.",
    "Cada registro fica ligado ao acesso de quem o fez. Quem desconfiar de uso indevido do seu acesso avisa o administrador do órgão.",
  ]],
  ["Dados do órgão", [
    "Os dados lançados são do órgão, que é o controlador perante a LGPD. O FROTTA atua como operador: trata os dados seguindo as instruções do órgão (art. 39) e avisa o órgão sem demora se houver incidente de segurança.",
    "O banco de dados e a hospedagem são de empresas contratadas pelo FROTTA, indicadas na Política de privacidade.",
    "O administrador do órgão pode exportar o histórico em CSV e JSON, com termo de entrega em PDF. O pacote traz a lista dos anexos; os arquivos se baixam no sistema.",
    "Ao fim do contrato, a entrega dos dados e o que se faz depois com eles seguem o contrato e a lei (LGPD, arts. 15 e 16).",
  ]],
  ["Uso permitido", [
    "Não é permitido tentar ver dados de outra entidade, fraudar registros, burlar as travas, atrapalhar o funcionamento do sistema nem escrever dado pessoal onde o campo não pede.",
    "O uso indevido pode levar ao bloqueio do acesso da pessoa, com aviso ao órgão. A suspensão do órgão só ocorre nos casos e na forma do contrato e da lei.",
  ]],
  ["Arquivos do SIM", [
    "O FROTTA gera e confere os arquivos de veículos. A conferência do FROTTA não substitui a do Tribunal.",
    "O envio ao TCE-CE, no prazo dele, e a veracidade do que foi lançado são de responsabilidade do órgão.",
  ]],
  ["Assinatura no sistema", [
    "A assinatura com senha é uma assinatura eletrônica do próprio sistema, sem certificado ICP-Brasil. O órgão define em ato próprio o que aceita assinado assim (Lei 14.063/2020, art. 5º).",
    "Ato assinado por Prefeito ou Presidente de Câmara pede assinatura qualificada, com certificado ICP-Brasil, que o FROTTA não oferece.",
  ]],
  ["Transparência e pedidos de informação", [
    "O Portal da frota não substitui o portal oficial do órgão nem o Portal Nacional de Contratações Públicas.",
    "Publicar informações e responder aos pedidos com base na Lei 12.527/2011 é dever do órgão. O FROTTA é a ferramenta de apoio.",
  ]],
  ["Disponibilidade", ["Podem ocorrer paradas para manutenção ou por falha de fornecedores. Prazos e garantias de atendimento são os do contrato."]],
  ["Mudanças, lei e foro", [
    "Mudanças importantes são avisadas dentro do sistema e pedem nova confirmação de leitura. Elas não alteram o contrato.",
    "Estes termos seguem as leis do Brasil. O foro é o do contrato, na sede do órgão (Lei 14.133/2021, art. 92, § 1º).",
    `Versão ${VERSAO}, de ${DATA}.`,
  ]],
];

export default function Termos() {
  const e = empresa();
  return (
    <PaginaSite>
      <h1>Termos de uso</h1>
      {!empresaCompleta(e) && <p role="note" className="aviso">Rascunho, ainda não vigente. Faltam os dados da empresa.</p>}
      {termos(e).map(([titulo, paragrafos], i) => (
        <section key={titulo}>
          <h2>{i + 1}. {titulo}</h2>
          {paragrafos.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
      <p>Sobre dados pessoais, veja a <Link href="/privacidade">Política de privacidade</Link>.</p>
    </PaginaSite>
  );
}
