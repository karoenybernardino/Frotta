import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { tratarAlerta } from "@/lib/alertas/acoes";
import { TIPOS_ALERTA, type Alerta } from "@/lib/alertas/alertas";
import { carregarAlertas, type AlertaTratado } from "@/lib/alertas/dados";
import { linkWhatsapp } from "@/lib/alertas/whatsapp";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Exportar } from "@/ui/Exportar";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Central de alertas · FROTTA" };

type Filtros = { s?: string; tipo?: string; gravidade?: string; secretaria?: string };

export default async function Alertas({ searchParams }: { searchParams: Promise<Filtros> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno");
  const gestor = pessoa.papeis.includes("gestor_geral");
  const f = await searchParams;
  const tratadosAba = f.s === "tratados";
  const alertas = await carregarAlertas((await clienteSessao())!, hoje());
  if (!alertas) throw new Error("Não foi possível carregar os alertas.");

  const base: (Alerta & Partial<AlertaTratado>)[] = tratadosAba ? alertas.tratados : alertas.abertos;
  const secretarias = [...new Set([...alertas.abertos, ...alertas.tratados].map((a) => a.secretaria).filter(Boolean))].sort();
  const lista = base.filter(
    (a) => (!f.tipo || a.tipo === f.tipo) && (!f.gravidade || a.gravidade === f.gravidade) && (!f.secretaria || a.secretaria === f.secretaria),
  );
  const aba = (s: string) => `/alertas?${new URLSearchParams({ s, ...(f.tipo ? { tipo: f.tipo } : {}), ...(f.gravidade ? { gravidade: f.gravidade } : {}), ...(f.secretaria ? { secretaria: f.secretaria } : {}) })}`;

  return (
    <>
      <Cabecalho titulo="Central de alertas" texto="Tudo o que caiu nas regras de alerta. Para encerrar um alerta, escreva o que foi feito: a justificativa fica na trilha de auditoria.">
        <Exportar consulta="rel=alertas" />
      </Cabecalho>
      <Painel aria-labelledby="t-alertas">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <h2 id="t-alertas" className="text-lg">
            Alertas
          </h2>
          <span className="text-xs text-muted" role="status">
            {lista.length} {lista.length === 1 ? "alerta" : "alertas"}
          </span>
        </header>
        <div className="grid gap-3 p-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Situação">
            <Link href={aba("abertos")} aria-current={!tratadosAba ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2`}>
              Abertos ({alertas.abertos.length})
            </Link>
            <Link href={aba("tratados")} aria-current={tratadosAba ? "true" : undefined} className={`${LINK_NORMAL} aria-[current=true]:bg-surface-2`}>
              Tratados ({alertas.tratados.length})
            </Link>
          </div>
          <form className="flex flex-wrap items-end gap-3" role="search">
            <input type="hidden" name="s" value={tratadosAba ? "tratados" : "abertos"} />
            <Escolha rotulo="Tipo" name="tipo" defaultValue={f.tipo ?? ""}>
              <option value="">Todos os tipos</option>
              {TIPOS_ALERTA.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Escolha>
            <Escolha rotulo="Gravidade" name="gravidade" defaultValue={f.gravidade ?? ""}>
              <option value="">Todas as gravidades</option>
              <option>Grave</option>
              <option>Atenção</option>
            </Escolha>
            <Escolha rotulo="Secretaria" name="secretaria" defaultValue={f.secretaria ?? ""}>
              <option value="">Todas as secretarias</option>
              {secretarias.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Escolha>
            <Botao type="submit" className="min-h-[42px]">
              Filtrar
            </Botao>
          </form>
        </div>
        {lista.length === 0 ? (
          <div className="grid gap-1 border-t border-border p-5">
            <b>Nenhum alerta aqui</b>
            <span className="text-muted">Mude os filtros para ver outros.</span>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-border" tabIndex={0} role="group" aria-label="Tabela de alertas">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Gravidade</th>
                  <th scope="col">Alerta</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Secretaria</th>
                  <th scope="col">Quando</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((a) => (
                  <tr key={a.chave}>
                    <td>
                      <Situacao nivel={a.gravidade === "Grave" ? "erro" : "aviso"} texto={a.gravidade} />
                    </td>
                    <td className="max-w-[420px]">
                      <b>{a.titulo}</b>
                      <br />
                      <span className="text-xs text-muted">{a.texto}</span>
                      {a.justificativa && a.tratado_em && (
                        <p className="mt-1 text-xs">
                          Tratado por {a.por} em {dataHora(a.tratado_em)}: {a.justificativa}
                        </p>
                      )}
                    </td>
                    <td>{a.placa ?? <span className="text-muted">Não se aplica</span>}</td>
                    <td>{a.secretaria || "—"}</td>
                    <td className="tabular-nums">{br(a.quando)}</td>
                    <td className="min-w-[220px]">
                      {!tratadosAba && (
                        <div className="grid gap-2">
                          {a.href && (
                            <Link href={a.href} className="underline" aria-label={`Abrir: ${a.titulo}`}>
                              Abrir
                            </Link>
                          )}
                          <a href={linkWhatsapp(a)} target="_blank" rel="noopener noreferrer" className="text-[13px] underline" aria-label={`Enviar por WhatsApp: ${a.titulo}`}>
                            Enviar por WhatsApp
                          </a>
                          {gestor && (
                            <details>
                              <summary className="cursor-pointer text-[13px] underline">Tratar</summary>
                              <div className="mt-2">
                                <Formulario acao={tratarAlerta} botao="Marcar como tratado" variante="normal">
                                  <input type="hidden" name="chave" value={a.chave} />
                                  <Campo rotulo="O que foi feito" name="justificativa" required minLength={15} maxLength={300} dica="Escreva o motivo ou a providência. Mínimo de 15 letras." />
                                </Formulario>
                              </div>
                            </details>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </>
  );
}
