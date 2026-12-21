import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { entrarPeca, sairPeca, salvarPeca } from "@/lib/ocorrencias/acoes";
import { CATEGORIAS_PECA, UNIDADES_PECA } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Estoque de peças · FROTTA" };

type Saldo = { id: string; nome: string; codigo: string; categoria: string; minimo: number; local: string; saldo: number };

export default async function Pecas() {
  const pessoa = await exigirPapel("gestor_geral", "fiscal_contrato", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [saldos, fornecedores, ordens] = await Promise.all([
    supabase.rpc("saldos_pecas"),
    supabase.from("fornecedores").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("ordens_servico").select("id, numero, exercicio").neq("situacao", "cancelada").order("data_os", { ascending: false }).limit(200),
  ]);
  if (saldos.error || fornecedores.error || ordens.error) throw new Error("Não foi possível carregar o estoque.");
  const pecas = (saldos.data ?? []) as Saldo[];
  const gestor = pessoa.papeis.includes("gestor_geral");
  const dia = hoje();
  const opcoes = pecas.map((p) => (
    <option key={p.id} value={p.id}>
      {p.nome}, {p.codigo}
    </option>
  ));

  return (
    <>
      <Cabecalho titulo="Estoque de peças" texto="Primeiro cadastre a peça. Depois dê entrada pela nota fiscal. A saída é sempre numa ordem de serviço.">
        <Exportar consulta="rel=pecas" />
      </Cabecalho>

      <Tabela
        titulo="Peças"
        colunas={["Peça", "Código", "Saldo", "Mínimo", "Situação"]}
        vazio="Nenhuma peça cadastrada."
        linhas={pecas.map((p) => ({
          id: p.id,
          celulas: [
            <Link key="n" href={`/pecas/${p.id}`} className="text-accent-text underline">
              {p.nome}
            </Link>,
            p.codigo,
            decimal2(p.saldo),
            decimal2(p.minimo),
            Number(p.saldo) < Number(p.minimo) ? <Situacao key="s" nivel="aviso" texto="Abaixo do mínimo" /> : <Situacao key="s" nivel="ok" texto="Em dia" />,
          ],
        }))}
      />

      {gestor && (
        <>
          <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
            <h2 id="t-nova" className="text-lg">
              Cadastrar peça
            </h2>
            <Formulario acao={salvarPeca} botao="Salvar peça" limpar>
              <div className="grid gap-4 min-[700px]:grid-cols-3">
                <Campo rotulo="Nome da peça" name="nome" required maxLength={60} />
                <Campo rotulo="Código ou referência" name="codigo" required maxLength={30} />
                <Escolha rotulo="Categoria" name="categoria" required>
                  <option value="">Escolha</option>
                  {Object.entries(CATEGORIAS_PECA).map(([k, r]) => (
                    <option key={k} value={k}>
                      {r}
                    </option>
                  ))}
                </Escolha>
                <Escolha rotulo="Unidade" name="unidade" required>
                  {Object.entries(UNIDADES_PECA).map(([k, r]) => (
                    <option key={k} value={k}>
                      {r}
                    </option>
                  ))}
                </Escolha>
                <Campo rotulo="Saldo mínimo" name="minimo" inputMode="decimal" />
                <Campo rotulo="Marca (opcional)" name="marca" maxLength={40} />
                <Campo rotulo="Onde fica guardada" name="local" maxLength={40} />
              </div>
            </Formulario>
          </Painel>
          <Painel aria-labelledby="t-entrada" className="grid gap-4 p-5">
            <h2 id="t-entrada" className="text-lg">
              Entrada por nota
            </h2>
            <Formulario acao={entrarPeca} botao="Registrar entrada" limpar>
              <div className="grid gap-4 min-[700px]:grid-cols-3">
                <Escolha rotulo="Peça que chegou" name="peca" required>
                  <option value="">Escolha</option>
                  {opcoes}
                </Escolha>
                <Campo rotulo="Quantidade recebida" name="quantidade" inputMode="decimal" required />
                <Campo rotulo="Valor unitário (R$)" name="valor" inputMode="decimal" required />
                <Campo rotulo="Nota fiscal" name="nota" required maxLength={30} />
                <Escolha rotulo="Fornecedor" name="fornecedor" required>
                  <option value="">Escolha</option>
                  {fornecedores.data.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nome}
                    </option>
                  ))}
                </Escolha>
                <Campo rotulo="Data da nota" name="data" type="date" max={dia} defaultValue={dia} required />
              </div>
            </Formulario>
          </Painel>
          <Painel aria-labelledby="t-saida" className="grid gap-4 p-5">
            <h2 id="t-saida" className="text-lg">
              Saída para ordem de serviço
            </h2>
            <Formulario acao={sairPeca} botao="Registrar saída" limpar>
              <div className="grid gap-4 min-[700px]:grid-cols-4">
                <Escolha rotulo="Peça que sai" name="peca" required>
                  <option value="">Escolha</option>
                  {opcoes}
                </Escolha>
                <Campo rotulo="Quantidade retirada" name="quantidade" inputMode="decimal" required />
                <Escolha rotulo="Ordem de serviço" name="os" required>
                  <option value="">Escolha</option>
                  {ordens.data.map((o) => (
                    <option key={o.id} value={o.id}>
                      OS {o.numero}/{o.exercicio}
                    </option>
                  ))}
                </Escolha>
                <Campo rotulo="Quem retirou" name="retirado" required maxLength={60} />
              </div>
            </Formulario>
          </Painel>
        </>
      )}
    </>
  );
}
