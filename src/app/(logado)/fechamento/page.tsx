import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { fecharMes, reabrirMes, registrarEntrega } from "@/lib/fechamento/acoes";
import { conferirMes } from "@/lib/fechamento/dados";
import { CODIGOS, diasParaPrazo, mesPedido, mesTerminou, nomeMes, TABELAS_FROTA } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { prazoDeEnvio } from "@/lib/sim/prazo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Fechamento do mês · FROTTA" };

const Passo = ({ n, titulo, texto, estado }: { n: number; titulo: string; texto: string; estado: "feito" | "agora" | "depois" }) => (
  <li className="grid grid-cols-[28px_1fr] gap-3">
    <span
      aria-hidden="true"
      className={`grid size-7 place-items-center rounded-full border text-xs font-semibold ${estado === "feito" ? "border-sucesso text-sucesso" : estado === "agora" ? "border-accent bg-accent text-accent-contraste" : "border-border text-muted"}`}
    >
      {estado === "feito" ? "✓" : n}
    </span>
    <div>
      <h3 className="text-sm">
        {titulo}
        {estado === "feito" && <span className="sr-only"> (feito)</span>}
      </h3>
      <p className="text-xs text-muted">{texto}</p>
    </div>
  </li>
);

export default async function Fechamento({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const mes = mesPedido((await searchParams).mes, hoje());
  const supabase = (await clienteSessao())!;
  const conferido = await conferirMes(supabase, mes);
  if (!conferido) throw new Error("Não foi possível carregar o fechamento.");
  const { pacote, erros, fechamento } = conferido;

  const terminou = mesTerminou(mes, hoje());
  const dias = diasParaPrazo(mes, hoje());
  const situacao = fechamento?.situacao;
  const passo1 = erros.length === 0 ? "feito" : "agora";
  const aberto = new Set(erros.slice(0, 1).map((e) => e.tabela));
  const total = CODIGOS.reduce((s, c) => s + (pacote.lote[c]?.length ?? 0), 0);

  return (
    <>
      <Cabecalho
        titulo={`Fechamento de ${nomeMes(mes)}`}
        texto={
          dias >= 0
            ? `Prazo da remessa: ${br(prazoDeEnvio(mes))}, ${dias === 0 ? "é hoje" : `faltam ${dias} dias`}.`
            : `Prazo da remessa: ${br(prazoDeEnvio(mes))}, passou há ${-dias} dias. Envie o quanto antes.`
        }
      >
        <div className="flex flex-wrap items-end gap-2">
          <form className="flex items-end gap-2" role="search">
            <Campo rotulo="Mês" type="month" name="mes" defaultValue={`${mes.slice(0, 4)}-${mes.slice(4)}`} />
            <Botao type="submit" className="min-h-[42px]">
              Ver
            </Botao>
          </form>
          <Link href="/fechamento/arquivos" className={LINK_NORMAL}>
            Arquivos e meses anteriores
          </Link>
        </div>
      </Cabecalho>

      <div className="grid items-start gap-4 min-[960px]:grid-cols-[1fr_340px]">
        <Painel aria-labelledby="t-tabelas">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
            <h2 id="t-tabelas" className="text-lg">
              Tabelas do SIM
            </h2>
            {erros.length ? <Situacao nivel="erro" texto={`${erros.length} erros para corrigir`} /> : <Situacao nivel="ok" texto="Tudo conferido" />}
            {erros.length > 0 && (
              <Link href={`/fechamento/erros?mes=${mes}`} className={LINK_NORMAL}>
                Ver todos os erros
              </Link>
            )}
          </header>
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabelas do SIM do mês">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Tabela</th>
                  <th scope="col">Conteúdo</th>
                  <th scope="col">Registros</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {CODIGOS.map((c) => {
                  const registros = pacote.lote[c]?.length ?? 0;
                  const doCodigo = erros.filter((e) => e.tabela === c);
                  return (
                    <tr key={c}>
                      <td className="tabular-nums">{c}</td>
                      <td>
                        {TABELAS_FROTA[c].nome}
                        <br />
                        <span className="text-xs text-muted">{TABELAS_FROTA[c].conteudo}</span>
                      </td>
                      <td className="tabular-nums">{registros}</td>
                      <td>
                        {doCodigo.length ? (
                          <details open={aberto.has(c)}>
                            <summary className="cursor-pointer">
                              <Situacao nivel="erro" texto={`${doCodigo.length} ${doCodigo.length > 1 ? "erros" : "erro"}`} />
                            </summary>
                            <ul className="mt-2 grid gap-2 text-[13px]">
                              {doCodigo.slice(0, 5).map((e, i) => (
                                <li key={i} className="grid gap-0.5">
                                  <span>
                                    <span className="font-semibold">{e.placa}</span>: {e.mensagem}
                                  </span>
                                  {e.href && (
                                    <Link href={e.href} className="underline">
                                      Corrigir
                                    </Link>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : registros ? (
                          <Situacao nivel="ok" texto="Conferido" />
                        ) : (
                          <Situacao nivel="neutro" texto="Nada no mês" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Painel>

        <Painel aria-labelledby="t-entrega" className="grid gap-4 p-5">
          <h2 id="t-entrega" className="text-lg">
            Entrega
          </h2>
          <ol className="grid gap-4">
            <Passo n={1} titulo="Conferir" texto={erros.length ? `${erros.length} erros impedem o fechamento` : "Nenhum erro"} estado={passo1} />
            <Passo
              n={2}
              titulo="Fechar o mês"
              texto={fechamento ? `Fechado em ${dataHora(fechamento.fechado_em)}` : `Trava novos lançamentos em ${mes.slice(4)}/${mes.slice(0, 4)}`}
              estado={fechamento ? "feito" : passo1 === "feito" ? "agora" : "depois"}
            />
            <Passo
              n={3}
              titulo="Gerar os arquivos"
              texto="Os .VCL e o relatório de conferência"
              estado={fechamento ? (situacao === "entregue" ? "feito" : "agora") : "depois"}
            />
            <Passo
              n={4}
              titulo="Registrar a entrega"
              texto={fechamento?.entregue_em ? `Entregue em ${br(fechamento.entrega_data!)} a ${fechamento.recebedor_nome}` : "Quem recebeu na contabilidade e quando"}
              estado={situacao === "entregue" ? "feito" : "depois"}
            />
          </ol>

          {!terminou && <p className="text-[13px] text-muted">Este mês ainda não terminou. Feche depois do último dia.</p>}
          {gestor && !fechamento && (
            <Formulario acao={fecharMes} botao="Fechar o mês" variante="destaque">
              <input type="hidden" name="mes" value={mes} />
              {(erros.length > 0 || !terminou) && (
                <p className="text-[13px] text-muted">O botão confere de novo e só fecha sem erro, depois do último dia do mês.</p>
              )}
            </Formulario>
          )}
          {fechamento && (
            <form method="get" action="/fechamento/pacote" className="grid gap-2">
              <input type="hidden" name="mes" value={mes} />
              <Botao type="submit" variante="destaque" disabled={!gestor || total === 0}>
                Gerar arquivos do SIM
              </Botao>
              {total === 0 && <p className="text-xs text-muted">Nada a enviar neste mês.</p>}
            </form>
          )}
          <p className="text-xs leading-5 text-muted">
            O FROTTA entrega os arquivos da frota. A contabilidade junta à remessa do mês e envia pelo SIMWEB. Depois de entregue, correção só por requerimento ao TCE.
          </p>
        </Painel>
      </div>

      {gestor && fechamento && situacao === "fechado" && (
        <Painel aria-labelledby="t-registrar" className="grid gap-3 p-5">
          <h2 id="t-registrar" className="text-lg">
            Registrar a entrega
          </h2>
          <p className="text-[13px] text-muted">Depois de entregar os arquivos à contabilidade, registre quem recebeu e quando. O mês fica entregue e não reabre mais.</p>
          <Formulario acao={registrarEntrega} botao="Registrar entrega" variante="normal">
            <input type="hidden" name="mes" value={mes} />
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Campo rotulo="Quem recebeu na contabilidade" name="recebedor" required maxLength={60} />
              <Campo rotulo="Data da entrega" name="data" type="date" required defaultValue={hoje()} max={hoje()} />
            </div>
          </Formulario>
        </Painel>
      )}

      {gestor && fechamento && situacao === "fechado" && (
        <Painel aria-labelledby="t-reabrir" className="grid gap-3 p-5">
          <h2 id="t-reabrir" className="text-lg">
            Reabrir o mês
          </h2>
          <p className="text-[13px] text-muted">Só antes da entrega. Volta a aceitar lançamentos; o motivo fica na trilha de auditoria.</p>
          <Formulario acao={reabrirMes} botao="Reabrir o mês" variante="normal">
            <input type="hidden" name="mes" value={mes} />
            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} dica="Mínimo de 10 letras." />
          </Formulario>
        </Painel>
      )}

      {fechamento && (
        <>
          <Documentos dono="fechamento" donoId={fechamento.id} podeGerar={gestor} titulo="Relatório de conferência" />
          <Anexos dono="fechamento" donoId={fechamento.id} podeEnviar={gestor} />
          <Historico ids={[fechamento.id]} />
        </>
      )}
    </>
  );
}
