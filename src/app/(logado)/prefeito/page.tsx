import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { diasParaPrazo, mesPedido, nomeMes } from "@/lib/fechamento/fechamento";
import { br } from "@/lib/frota/comum";
import { definirPortal } from "@/lib/gestao/acoes";
import { custosVeiculos, fimDoMes, inicioDoMes } from "@/lib/gestao/dados";
import { antieconomico, diasParado, naFrota, ocioso, somaTotal, total } from "@/lib/gestao/gestao";
import { decimal1, porSecretaria, reaisInteiros, ultimosMeses, variacao } from "@/lib/painel/painel";
import { relatorioPortal } from "@/lib/relatorios/gestao";
import { prazoDeEnvio } from "@/lib/sim/prazo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Campo } from "@/ui/Campo";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Painel do prefeito · FROTTA" };

type Sim = {
  situacao: string | null;
  tabelas_prontas: number | null;
  correcoes: number | null;
  alertas: { placa: string; titulo: string; secretaria: string }[] | null;
  total_graves: number | null;
  conferido_em: string | null;
};

export default async function Prefeito() {
  await exigirPapel("prefeito");
  const supabase = (await clienteSessao())!;
  const dia = hoje();
  const mes = mesPedido(undefined, dia);
  const meses = ultimosMeses(mes);
  // Seis chamadas fixas, uma por coluna do gráfico, não crescem com a frota.
  const [porMes, sim, portal, { data: propria }] = await Promise.all([
    Promise.all(meses.map((m) => custosVeiculos(supabase, inicioDoMes(m), fimDoMes(m)))),
    supabase.rpc("painel_sim", { p_referencia: Number(mes) }),
    relatorioPortal(supabase),
    supabase.from("entidades").select("cnpj").maybeSingle(),
  ]);
  if (porMes.some((m) => !m) || sim.error || !portal) throw new Error("Não foi possível carregar o painel.");

  const frota = porMes.at(-1)!;
  const totais = porMes.map((m) => somaTotal(m!));
  const custo = totais.at(-1)!;
  const delta = variacao(String(custo), String(totais.at(-2)!));
  const ativos = frota.filter(naFrota);
  const soma = (campo: "combustivel" | "manutencao" | "locacao" | "despesas") => frota.reduce((t, l) => t + Number(l[campo]), 0);
  const km = frota.reduce((t, l) => t + Number(l.km), 0);
  const nome = (l: (typeof frota)[number]) => `${l.placa ?? l.modelo} · ${l.secretaria ?? "Sem secretaria"}`;
  const caros = [...frota].filter((l) => total(l) > 0).sort((a, b) => total(b) - total(a)).slice(0, 5);
  const parados = frota.filter((l) => ocioso(l, dia)).sort((a, b) => diasParado(b, dia) - diasParado(a, dia));
  const leilao = frota.filter(antieconomico);
  const s = (sim.data as Sim[])[0];
  const secretarias = porSecretaria(frota.map((l) => ({ secretaria: l.secretaria ?? "", valor: total(l).toFixed(2) })));
  const maior = Math.max(...totais, 1);
  const dias = diasParaPrazo(mes, dia);
  const prazo = br(prazoDeEnvio(mes));
  const entregue = s?.situacao === "entregue";
  const ligado = portal.linhas[0]?.[1] === "Ligado";
  const cnpj = propria?.cnpj;

  return (
    <>
      <header className="grid gap-1">
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Frota em {nomeMes(mes)}</h1>
        <p className="text-muted">Valores de todas as secretarias: combustível, manutenção e locação. Os números são só para consulta.</p>
      </header>

      <dl className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        {[
          ["Custo da frota", `R$ ${reaisInteiros(String(custo))}`, delta === null ? nomeMes(mes) : `${decimal1(Math.abs(delta))}% ${delta < 0 ? "menos" : "mais"} que no mês anterior`],
          ["Veículos em uso", `${ativos.filter((l) => l.situacao === "1").length} de ${ativos.length}`, "da frota"],
          ["Ociosos", String(parados.length), "sem uso há mais de 30 dias"],
          ["Alertas graves", s?.total_graves == null ? "sem dado" : String(s.total_graves), s?.conferido_em ? `em ${br(s.conferido_em)}` : "o gestor ainda não conferiu"],
          ["Combustível", `R$ ${reaisInteiros(String(soma("combustivel")))}`, nomeMes(mes)],
          ["Manutenção", `R$ ${reaisInteiros(String(soma("manutencao")))}`, nomeMes(mes)],
          ["Locação e outras despesas", `R$ ${reaisInteiros(String(soma("locacao") + soma("despesas")))}`, nomeMes(mes)],
          ["Custo por km", km > 0 ? `R$ ${(custo / km).toFixed(2).replace(".", ",")}` : "sem dado", `${reaisInteiros(String(km))} km rodados`],
        ].map(([rotulo, numero, nota]) => (
          <div key={rotulo} className="grid min-w-0 gap-1 rounded-[14px] border border-border bg-surface p-4">
            <dt className="text-xs font-semibold text-muted">{rotulo}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{numero}</dd>
            <dd className="text-xs text-muted">{nota}</dd>
          </div>
        ))}
      </dl>

      <Painel aria-labelledby="t-sim">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <h2 id="t-sim" className="text-lg">
            Envio ao SIM
          </h2>
          {entregue ? (
            <Situacao nivel="ok" texto="Enviado" />
          ) : dias < 0 ? (
            <Situacao nivel="erro" texto="Em atraso" />
          ) : (
            <Situacao nivel={s?.correcoes ? "erro" : "aviso"} texto={s?.correcoes ? "Com erros" : `Faltam ${dias} ${dias === 1 ? "dia" : "dias"}`} />
          )}
        </header>
        <div className="grid gap-1 p-4">
          <p>
            {nomeMes(mes)}:{" "}
            {entregue
              ? "arquivos entregues."
              : s?.tabelas_prontas == null
                ? `ainda sem conferência. O prazo é ${prazo}.`
                : `${s.tabelas_prontas} das 7 tabelas prontas, ${s.correcoes} ${s.correcoes === 1 ? "correção pendente" : "correções pendentes"}. O prazo é ${prazo}.`}
          </p>
          <p className="text-xs text-muted">
            O fechamento é feito pelo gestor geral da frota.{s?.conferido_em ? ` Conferido em ${dataHora(s.conferido_em)}.` : ""}
          </p>
        </div>
      </Painel>

      <div className="grid items-start gap-4 min-[960px]:grid-cols-2">
        <Painel aria-labelledby="t-secretaria">
          <header className="flex items-center justify-between border-b border-border p-4">
            <h2 id="t-secretaria" className="text-lg">
              Custo por secretaria
            </h2>
            <span className="text-xs text-muted">{nomeMes(mes)}</span>
          </header>
          <div className="grid gap-3 p-5 text-[13px]">
            {custo === 0 ? (
              <p className="text-muted">Nenhum custo lançado em {nomeMes(mes)}.</p>
            ) : (
              secretarias.map((x) => (
                <div key={x.nome} className="grid gap-1">
                  <div className="flex justify-between gap-3">
                    <span>{x.nome}</span>
                    <b className="tabular-nums">R$ {reaisInteiros(String(x.total))}</b>
                  </div>
                  <i className="block h-2 rounded bg-accent" style={{ width: `${x.largura}%` }} />
                </div>
              ))
            )}
          </div>
        </Painel>

        <Painel aria-labelledby="t-graves">
          <h2 id="t-graves" className="border-b border-border p-4 text-lg">
            Alertas graves
          </h2>
          {s?.alertas?.length ? (
            <ul>
              {s.alertas.map((a, i) => (
                <li key={i} className="grid gap-0.5 border-b border-border p-3 last:border-0">
                  <b>{a.placa || "Sem veículo"}</b>
                  <span>{a.titulo}</span>
                  <span className="text-xs text-muted">{a.secretaria}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-muted">{s?.conferido_em ? "Nenhum alerta grave." : "Aparecem depois que o gestor abrir o Início."}</p>
          )}
        </Painel>
      </div>

      <div className="grid items-start gap-4 min-[960px]:grid-cols-3">
        {[
          { id: "t-caros", titulo: "Veículos que mais custam", vazio: "Nenhum custo lançado no mês.", itens: caros.map((l) => [nome(l), `R$ ${reaisInteiros(String(total(l)))}`]) },
          { id: "t-parados", titulo: "Parados há mais tempo", vazio: "Nenhum veículo ocioso.", itens: parados.slice(0, 5).map((l) => [nome(l), `${diasParado(l, dia)} dias`]) },
          { id: "t-leilao", titulo: "Gastando demais em conserto", vazio: "Nenhum veículo antieconômico.", itens: leilao.slice(0, 5).map((l) => [nome(l), `R$ ${reaisInteiros(String(l.manutencao_ano))} no ano`]) },
        ].map((q) => (
          <Painel key={q.id} aria-labelledby={q.id}>
            <h2 id={q.id} className="border-b border-border p-4 text-lg">
              {q.titulo}
            </h2>
            {q.itens.length === 0 ? (
              <p className="p-5 text-muted">{q.vazio}</p>
            ) : (
              <ul className="text-[13px]">
                {q.itens.map(([rotulo, valor]) => (
                  <li key={rotulo} className="flex justify-between gap-3 border-b border-border p-3 last:border-0">
                    <span>{rotulo}</span>
                    <b className="whitespace-nowrap tabular-nums">{valor}</b>
                  </li>
                ))}
              </ul>
            )}
          </Painel>
        ))}
      </div>

      <Painel aria-labelledby="t-evolucao">
        <header className="flex items-center justify-between border-b border-border p-4">
          <h2 id="t-evolucao" className="text-lg">
            Evolução mensal
          </h2>
          <span className="text-xs text-muted">Colunas em milhares de R$</span>
        </header>
        <div
          role="img"
          aria-label={`Custo em milhares de reais: ${meses.map((m, i) => `${nomeMes(m)} ${Math.round(totais[i]! / 1000)}`).join(", ")}`}
          className="grid h-40 grid-cols-6 items-end gap-2 p-5 text-center text-xs tabular-nums"
        >
          {meses.map((m, i) => (
            <div key={m} className="flex h-full flex-col justify-end gap-1">
              <span>{Math.round(totais[i]! / 1000)}</span>
              <i className={`block min-h-[2px] rounded-t ${m === mes ? "bg-accent" : "bg-border-forte"}`} style={{ height: `${Math.round((totais[i]! / maior) * 100)}%` }} />
              <span className="text-muted">{nomeMes(m).slice(0, 3)}</span>
            </div>
          ))}
        </div>
      </Painel>

      <Painel aria-labelledby="t-portal">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <h2 id="t-portal" className="text-lg">
            Portal da Transparência
          </h2>
          <Situacao nivel={ligado ? "ok" : "aviso"} texto={ligado ? "Ligado" : "Desligado"} />
        </header>
        <div className="grid gap-4 p-4">
          <p className="text-muted">
            {ligado
              ? "Veículos, gastos e contratos da frota ficam abertos a qualquer pessoa, sem dados pessoais. Desligado, a página pública sai do ar e nada é apagado."
              : "A página pública está fora do ar. Ligado, veículos, gastos e contratos da frota ficam abertos a qualquer pessoa, sem dados pessoais."}
          </p>
          {ligado && cnpj && (
            <Link href={`/transparencia/${cnpj}`} className="underline">
              Ver a página pública
            </Link>
          )}
          <div className="max-w-[480px] print:hidden">
            <Formulario key={String(ligado)} acao={definirPortal} botao={ligado ? "Desligar o portal" : "Ligar o portal"} variante="normal">
              <input type="hidden" name="ligar" value={ligado ? "nao" : "sim"} />
              <Campo rotulo="Motivo" name="motivo" required minLength={3} maxLength={120} />
            </Formulario>
          </div>
          <details>
            <summary className="cursor-pointer text-[13px] underline">Histórico</summary>
            <div className="mt-3 grid gap-3">
              <Exportar consulta="rel=portal" />
              {portal.linhas.length === 0 ? (
                <p className="text-muted">Nenhuma decisão ainda.</p>
              ) : (
                <ul className="grid gap-2 text-[13px]">
                  {portal.linhas.map(([quando, decisao, quem, motivo]) => (
                    <li key={quando}>
                      <b>{decisao}</b> por {quem}, em {quando}. Motivo: {motivo}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        </div>
      </Painel>
    </>
  );
}
