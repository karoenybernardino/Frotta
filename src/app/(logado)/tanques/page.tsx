import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { br } from "@/lib/frota/comum";
import { salvarTanque } from "@/lib/tanques/acoes";
import { COMBUSTIVEIS_TANQUE, situacaoTanque, TIPOS_MOVIMENTO } from "@/lib/tanques/tanques";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL, LINK_PRINCIPAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Tanques e saldo · FROTTA" };

const litros = (v: number | string) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export default async function Tanques() {
  const pessoa = await exigirPapel("gestor_geral", "fiscal_contrato", "controle_interno", "administrador");
  const supabase = (await clienteSessao())!;
  const [saldos, movimentos] = await Promise.all([
    supabase.rpc("saldos_tanques"),
    supabase
      .from("movimentos_tanque")
      .select("id, tanque_id, tipo, data, litros, nota_fiscal, justificativa, acima_de_2pct, criado_em")
      .order("criado_em", { ascending: false })
      .limit(30),
  ]);
  if (saldos.error || movimentos.error) throw new Error("Não foi possível carregar os tanques.");
  const tanques = (saldos.data ?? []) as { id: string; nome: string; local: string; combustivel: string; capacidade: number; minimo: number; saldo: number; ativo: boolean }[];
  const nome = new Map(tanques.map((t) => [t.id, t.nome]));
  const pode = pessoa.papeis.includes("gestor_geral");

  return (
    <>
      <Cabecalho titulo="Tanques e saldo" texto="Combustível do posto da Prefeitura. O saldo muda em cada entrada, saída e ajuste.">
        {pode && (
          <div className="flex flex-wrap gap-2">
            <Link href="/tanques/entrada" className={LINK_PRINCIPAL}>
              Entrada por compra
            </Link>
            <Link href="/tanques/saida" className={LINK_NORMAL}>
              Saída e transferência
            </Link>
            <Link href="/tanques/ajuste" className={LINK_NORMAL}>
              Ajustar estoque
            </Link>
          </div>
        )}
      </Cabecalho>

      {pode && (
        <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
          <h2 id="t-novo" className="text-lg">
            Novo tanque
          </h2>
          <Formulario acao={salvarTanque} botao="Salvar tanque" variante="destaque" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Campo rotulo="Nome" name="nome" required maxLength={60} />
              <Campo rotulo="Local" name="local" maxLength={80} />
              <Escolha rotulo="Combustível" name="combustivel" required>
                <option value="">Escolha</option>
                {Object.entries(COMBUSTIVEIS_TANQUE).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Capacidade (L)" name="capacidade" inputMode="decimal" required />
              <Campo rotulo="Estoque mínimo (L)" name="minimo" inputMode="decimal" dica="Abaixo disso o tanque aparece como estoque baixo." />
            </div>
          </Formulario>
        </Painel>
      )}

      <Painel aria-labelledby="t-saldos">
        <h2 id="t-saldos" className="border-b border-border p-4 text-lg">
          Saldo por tanque
        </h2>
        {tanques.length === 0 ? (
          <p className="p-5 text-muted">Nenhum tanque cadastrado.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de saldos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Tanque</th>
                  <th scope="col">Local</th>
                  <th scope="col">Combustível</th>
                  <th scope="col">Saldo (L)</th>
                  <th scope="col">Capacidade (L)</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {tanques.map((t) => {
                  const s = situacaoTanque(Number(t.saldo), Number(t.minimo));
                  return (
                    <tr key={t.id}>
                      <td>{t.nome}</td>
                      <td>{t.local || "-"}</td>
                      <td>{COMBUSTIVEIS_TANQUE[t.combustivel as keyof typeof COMBUSTIVEIS_TANQUE]}</td>
                      <td className="tabular-nums">{litros(t.saldo)}</td>
                      <td className="tabular-nums">{litros(t.capacidade)}</td>
                      <td>
                        <Situacao nivel={s.nivel} texto={s.rotulo} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>

      <Painel aria-labelledby="t-mov">
        <h2 id="t-mov" className="border-b border-border p-4 text-lg">
          Últimos movimentos
        </h2>
        {movimentos.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum movimento ainda.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de movimentos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Dia</th>
                  <th scope="col">Tanque</th>
                  <th scope="col">Movimento</th>
                  <th scope="col">Litros</th>
                  <th scope="col">Registrado</th>
                </tr>
              </thead>
              <tbody>
                {movimentos.data.map((m) => (
                  <tr key={m.id}>
                    <td className="tabular-nums">{br(m.data)}</td>
                    <td>{nome.get(m.tanque_id)}</td>
                    <td>
                      {TIPOS_MOVIMENTO[m.tipo as keyof typeof TIPOS_MOVIMENTO]}
                      {m.nota_fiscal ? `, nota ${m.nota_fiscal}` : ""}
                      {m.acima_de_2pct ? " (diferença acima de 2%)" : ""}
                    </td>
                    <td className="tabular-nums">{litros(m.litros)}</td>
                    <td className="tabular-nums">{dataHora(m.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
      <p className="text-xs text-muted">A saída de tanque próprio ainda não entra no arquivo 994 do SIM: falta a resposta do TCE-CE sobre fornecedor e preço.</p>
    </>
  );
}
