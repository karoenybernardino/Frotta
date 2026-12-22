import type { Metadata } from "next";
import Link from "next/link";
import { PaginaSite } from "../SiteBase";

export const metadata: Metadata = { title: "Termos de uso · FROTTA" };

const TERMOS: [string, string[]][] = [
  ["O serviço", ["O FROTTA é um sistema na internet para Prefeituras e Câmaras Municipais do Ceará registrarem o dia a dia da frota e gerarem os arquivos de veículos do SIM."]],
  ["Contratação", ["O uso depende de contrato com o órgão. Preço, prazo, suporte e penalidades são os do contrato, que prevalece sobre estes termos."]],
  ["Contas e acesso", ["Cada pessoa usa o próprio acesso e não compartilha senha.", "Perfis de mais acesso usam um segundo fator.", "Cada um responde pelo que registra com o seu acesso."]],
  ["Dados do órgão", ["Os dados lançados são do órgão, que é o controlador perante a LGPD. O FROTTA atua como operador.", "Ao fim do contrato, o órgão recebe o histórico e os anexos em formato aberto."]],
  ["Uso permitido", ["Não é permitido tentar ver dados de outra entidade, fraudar registros, burlar as travas ou atrapalhar o funcionamento do sistema. O uso indevido pode levar à suspensão do acesso."]],
  ["Arquivos do SIM", ["O FROTTA gera e confere os arquivos de veículos. O envio ao Tribunal e a veracidade do que foi lançado são de responsabilidade do órgão."]],
  ["Disponibilidade", ["Podem ocorrer paradas para manutenção ou por falha de fornecedores."]],
  ["Mudanças e lei aplicável", ["Mudanças importantes são avisadas dentro do sistema. Estes termos seguem as leis do Brasil."]],
];

export default function Termos() {
  return (
    <PaginaSite>
      <h1>Termos de uso</h1>
      <p role="note" className="aviso">Rascunho, ainda não vigente. Falta a revisão de um advogado e os dados da empresa.</p>
      {TERMOS.map(([titulo, paragrafos], i) => (
        <section key={titulo}>
          <h2>{i + 1}. {titulo}</h2>
          {paragrafos.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
      <p>Sobre dados pessoais, veja a <Link href="/privacidade">Política de privacidade</Link>.</p>
    </PaginaSite>
  );
}
