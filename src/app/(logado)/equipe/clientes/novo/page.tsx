import type { Metadata } from "next";
import Link from "next/link";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { criarCliente } from "@/lib/equipe/acoes";
import { MODULOS, TIPOS_ENTIDADE } from "@/lib/equipe/regras";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposCliente, CamposModulos, GRADE } from "../CamposCliente";

export const metadata: Metadata = { title: "Cadastrar cliente · FROTTA" };

const LEGENDA = "mb-2 font-titulo text-lg font-semibold";

export default async function NovoCliente() {
  await exigirEquipe("clientes");
  return (
    <>
      <Cabecalho titulo="Cadastrar cliente" texto="A entidade, o contrato, os módulos e quem vai administrar.">
        <Link href="/equipe/clientes" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-label="Cadastro do cliente" className="p-5">
        <Formulario acao={criarCliente} botao="Cadastrar e criar o acesso" limpar>
          <fieldset className={GRADE}>
            <legend className={LEGENDA}>Identificação no SIM</legend>
            <Escolha rotulo="Tipo" name="tipo" required defaultValue="P">
              {Object.entries(TIPOS_ENTIDADE).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Código do município no TCE-CE" name="municipio_codigo" required inputMode="numeric" maxLength={3} />
            <Campo rotulo="Nome do município" name="municipio_nome" required maxLength={100} />
            <Campo rotulo="Sigla do código de acesso" name="sigla" required autoCapitalize="characters" maxLength={3} dica="3 letras. Os códigos saem como SVE-4821." />
          </fieldset>
          <CamposCliente />
          {/* Escolar e pacientes só liga depois das confirmações, na ficha do cliente. */}
          <CamposModulos modulos={Object.fromEntries(Object.entries(MODULOS).filter(([m]) => m !== "escolar_pacientes"))} />
          <fieldset className={GRADE}>
            <legend className={LEGENDA}>Acesso</legend>
            <Campo rotulo="Primeiro administrador" name="admin_nome" required maxLength={200} dica="O sistema cria o código e uma senha provisória, mostrados uma vez." />
          </fieldset>
        </Formulario>
      </Painel>
    </>
  );
}
