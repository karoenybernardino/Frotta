import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { registrarCorrecao } from "@/lib/correcao/acoes";
import { SITUACOES_CORRECAO } from "@/lib/correcao/correcao";
import { nomeMes } from "@/lib/fechamento/fechamento";
import { br, um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Correção de dado enviado · FROTTA" };

type Veiculo = { placa: string | null; modelo: string };
const nomeVeiculo = (v: Veiculo | Veiculo[] | null) => um(v)?.placa ?? um(v)?.modelo ?? "Sem placa";
const virgula = (v: string) => v.replace(".", ",");

export default async function Correcao({ searchParams }: { searchParams: Promise<{ lancamento?: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const supabase = (await clienteSessao())!;
  const { lancamento = "" } = await searchParams;
  const [tabela, id] = lancamento.split(":");
  const escolhido = (tabela === "994" || tabela === "995") && /^[0-9a-f-]{36}$/.test(id ?? "") ? { tabela, id: id! } : null;

  const entregues = await supabase.from("fechamentos").select("referencia").eq("situacao", "entregue");
  if (entregues.error) throw new Error("Não foi possível carregar os meses entregues.");
  const meses = entregues.data.map((e) => e.referencia);
  // O que já foi enviado: mês entregue, ou veio da importação como enviado.
  const filtro = meses.length ? `ja_no_sim.eq.true,referencia.in.(${meses.join(",")})` : "ja_no_sim.eq.true";
  // shortcut: os 100 lançamentos enviados mais recentes de cada tabela; para mais, a busca por placa fica para a 9d.
  const [abastecimentos, linhas, correcoes, atual] = await Promise.all([
    supabase.from("abastecimentos").select("id, data, odometro, referencia, veiculos(placa, modelo)").is("cancelado_em", null).or(filtro).order("data", { ascending: false }).limit(100),
    supabase.from("os_veiculos").select("id, data, referencia, ordens_servico(numero), veiculos(placa, modelo)").is("cancelado_em", null).or(filtro).order("data", { ascending: false }).limit(100),
    supabase.from("correcoes_sim").select("id, tabela, referencia, situacao, criado_em, veiculos(placa, modelo)").order("criado_em", { ascending: false }).limit(50),
    escolhido?.tabela === "994"
      ? supabase.from("abastecimentos").select("id, data, odometro, referencia, quantidade::text, preco_unitario::text, valor_total::text, cpf_responsavel, nome_responsavel, fornecedores(nome), veiculos(placa, modelo)").eq("id", escolhido.id).maybeSingle()
      : escolhido
        ? supabase.from("os_veiculos").select("id, data, odometro, referencia, valor_total::text, descricao, ordens_servico(numero, fornecedores(nome)), veiculos(placa, modelo)").eq("id", escolhido.id).maybeSingle()
        : Promise.resolve(null),
  ]);
  if (abastecimentos.error || linhas.error || correcoes.error || atual?.error) throw new Error("Não foi possível carregar os lançamentos enviados.");
  const o = (atual?.data ?? null) as Record<string, unknown> | null;
  const nada = abastecimentos.data.length + linhas.data.length === 0;

  return (
    <>
      <Cabecalho titulo="Correção de dado já enviado" texto="A correção cria um registro novo, ligado ao original. O original nunca é apagado nem alterado.">
        <Link href="/fechamento/arquivos" className={LINK_NORMAL}>
          Arquivos gerados
        </Link>
      </Cabecalho>

      {gestor && (
        <Painel aria-labelledby="t-escolher" className="grid gap-3 p-5">
          <h2 id="t-escolher" className="text-lg">
            Lançamento enviado
          </h2>
          {nada ? (
            <p className="text-muted">Nenhum lançamento enviado ainda. O mês precisa estar entregue à contabilidade (Fechamento do mês).</p>
          ) : (
            <form className="flex flex-wrap items-end gap-3" role="search">
              <Escolha rotulo="Lançamento" name="lancamento" defaultValue={lancamento} required>
                <option value="">Escolha</option>
                {abastecimentos.data.map((a) => (
                  <option key={a.id} value={`994:${a.id}`}>
                    994, {nomeVeiculo(a.veiculos as never)}, {br(a.data)}, remessa de {nomeMes(String(a.referencia))}
                  </option>
                ))}
                {linhas.data.map((l) => (
                  <option key={l.id} value={`995:${l.id}`}>
                    995, {nomeVeiculo(l.veiculos as never)}, OS {um(l.ordens_servico as never as { numero: string } | null)?.numero}, {br(l.data)}, remessa de {nomeMes(String(l.referencia))}
                  </option>
                ))}
              </Escolha>
              <Botao type="submit" className="min-h-[42px]">
                Corrigir este
              </Botao>
            </form>
          )}
        </Painel>
      )}

      {gestor && o && escolhido && (
        <Painel aria-labelledby="t-corrigir" className="grid gap-4 p-5">
          <h2 id="t-corrigir" className="text-lg">
            Corrigir {escolhido.tabela === "994" ? "o abastecimento" : "a ordem de serviço"} de {nomeVeiculo(o.veiculos as never)}
          </h2>
          <Formulario acao={registrarCorrecao} botao="Criar registro de correção" variante="destaque">
            <input type="hidden" name="tabela" value={escolhido.tabela} />
            <input type="hidden" name="id" value={escolhido.id} />
            {escolhido.tabela === "994" ? (
              <div className="grid gap-4 min-[700px]:grid-cols-3">
                <Campo rotulo="Data do abastecimento" name="data" type="date" required defaultValue={String(o.data)} />
                <Campo rotulo="Hodômetro (km)" name="odometro" required inputMode="numeric" maxLength={6} defaultValue={String(o.odometro)} />
                <Campo rotulo="Litros" name="quantidade" required inputMode="decimal" defaultValue={virgula(String(o.quantidade))} />
                <Campo rotulo="Preço por litro (R$)" name="preco_unitario" required inputMode="decimal" defaultValue={virgula(String(o.preco_unitario))} />
                <Campo rotulo="Valor total (R$)" name="valor_total" required inputMode="decimal" defaultValue={virgula(String(o.valor_total))} />
                <Campo rotulo="CPF do servidor" name="cpf_responsavel" required inputMode="numeric" defaultValue={String(o.cpf_responsavel)} />
                <Campo rotulo="Nome do servidor" name="nome_responsavel" required maxLength={60} defaultValue={String(o.nome_responsavel)} />
                <Campo
                  rotulo="Fornecedor"
                  value={um(o.fornecedores as { nome: string } | { nome: string }[] | null)?.nome ?? ""}
                  readOnly
                  disabled
                  dica="Fornecedor só muda por requerimento ao TCE, direto com o tribunal."
                />
              </div>
            ) : (
              <div className="grid gap-4 min-[700px]:grid-cols-3">
                <Campo rotulo="Hodômetro (km)" name="odometro" required inputMode="numeric" maxLength={6} defaultValue={String(o.odometro)} />
                <Campo rotulo="Valor total (R$)" name="valor_total" required inputMode="decimal" defaultValue={virgula(String(o.valor_total))} />
                <Campo rotulo="Serviço feito" name="descricao" required maxLength={255} defaultValue={String(o.descricao)} />
                <Campo
                  rotulo="Oficina"
                  value={um(um(o.ordens_servico as { fornecedores: { nome: string } | { nome: string }[] | null } | null)?.fornecedores ?? null)?.nome ?? ""}
                  readOnly
                  disabled
                  dica="A oficina só muda por requerimento ao TCE, direto com o tribunal."
                />
              </div>
            )}
            <Campo rotulo="Por que está corrigindo" name="motivo" required minLength={20} maxLength={500} dica="Fica na trilha de auditoria, com seu nome e a data. Mínimo de 20 letras." />
          </Formulario>
          <p className="text-xs text-muted">
            Depois de enviado, o TCE só aceita mudar campo com cadeado por requerimento. Como a correção entra na remessa está em aberto com o TCE.
          </p>
        </Painel>
      )}

      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Requerimentos
        </h2>
        {correcoes.data.length === 0 ? (
          <p className="p-5 text-muted">Nenhum requerimento ainda.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de requerimentos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Tabela</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Remessa</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Registrado em</th>
                </tr>
              </thead>
              <tbody>
                {correcoes.data.map((c) => {
                  const [nivel, rotulo] = SITUACOES_CORRECAO[c.situacao as keyof typeof SITUACOES_CORRECAO];
                  return (
                    <tr key={c.id}>
                      <td className="tabular-nums">
                        <Link href={`/fechamento/correcao/${c.id}`} className="underline" aria-label={`Abrir o requerimento da tabela ${c.tabela} de ${nomeVeiculo(c.veiculos as never)}`}>
                          {c.tabela}
                        </Link>
                      </td>
                      <td>{nomeVeiculo(c.veiculos as never)}</td>
                      <td>{nomeMes(String(c.referencia))}</td>
                      <td>
                        <Situacao nivel={nivel} texto={rotulo} />
                      </td>
                      <td className="tabular-nums">{dataHora(c.criado_em)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}
