import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { Botao } from "@/ui/Botao";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Exportar tudo · FROTTA" };

export default async function Exportar() {
  await exigirPapel("administrador");
  return (
    <>
      <Cabecalho titulo="Exportar tudo" texto="Leva os dados da entidade em CSV e JSON, com um termo de entrega em PDF, num arquivo ZIP. A exportação fica na trilha de auditoria." />
      <Painel aria-label="Exportação" className="p-5">
        <form action="/administracao/exportar/zip" method="post" className="grid gap-4">
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Campo rotulo="Quem recebe" name="quem" required minLength={5} maxLength={80} />
            <Campo rotulo="Cargo" name="cargo" required minLength={3} maxLength={80} />
          </div>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="ciente" required />
            <span>Estou ciente de que o arquivo tem dados pessoais e deve ser guardado com segurança.</span>
          </label>
          <div>
            <Botao type="submit">Gerar exportação</Botao>
          </div>
        </form>
      </Painel>
    </>
  );
}
