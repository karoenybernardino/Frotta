import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { situacaoCnh } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { um } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { cancelarReserva, reservarVeiculo } from "@/lib/uso/acoes";
import { opcoes } from "@/lib/uso/dados";
import { diaHoraLocal } from "@/lib/uso/uso";
import { SEM_PACIENTE } from "@/lib/uso/aviso";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Reservas · FROTTA" };

export default async function Reservas() {
  const pessoa = await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const decide = pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte");
  const dia = hoje();
  const { veiculos, condutores } = await opcoes();
  const { data, error } = await (await clienteSessao())!
    .from("agendamentos")
    .select("id, inicio, fim, destino, criado_por, veiculos(placa, modelo)")
    .eq("situacao", "ativa")
    .eq("origem", "reserva")
    .gte("fim", new Date().toISOString())
    .order("inicio")
    .limit(100);
  if (error) throw new Error("Não foi possível carregar as reservas.");

  return (
    <>
      <Cabecalho titulo="Reservas" texto="Reserve o veículo e o motorista direto. O sistema recusa horário em choque e CNH vencida.">
        <Link href="/uso/escala" className={LINK_NORMAL}>
          Ver a escala
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
        <h2 id="t-nova" className="text-lg">
          Nova reserva
        </h2>
        <Formulario acao={reservarVeiculo} botao="Reservar" variante="destaque" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Veículo" name="veiculo" required>
              <option value="">Escolha</option>
              {veiculos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Motorista" name="condutor" required>
              <option value="">Escolha</option>
              {condutores.map((c) => (
                <option key={c.id} value={c.id} disabled={situacaoCnh(c.cnh_validade, dia).vencida}>
                  {c.nome}
                  {situacaoCnh(c.cnh_validade, dia).vencida ? " (CNH vencida)" : ""}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Dia" name="data" type="date" required min={dia} />
            <Campo rotulo="Início" name="inicio" type="time" required />
            <Campo rotulo="Fim" name="fim" type="time" required />
            <Campo rotulo="Passageiros" name="passageiros" required inputMode="numeric" maxLength={2} />
          </div>
          <Campo rotulo="Destino" name="destino" required maxLength={200} />
          <Campo rotulo="Motivo" name="motivo" required minLength={5} maxLength={400} dica={SEM_PACIENTE} />
        </Formulario>
      </Painel>

      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Reservas abertas
        </h2>
        {data.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma reserva direta aberta.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de reservas">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Quando</th>
                  <th scope="col">Veículo</th>
                  <th scope="col">Destino</th>
                  <th scope="col">Cancelar</th>
                </tr>
              </thead>
              <tbody>
                {data.map((a) => {
                  const v = um(a.veiculos as { placa: string | null; modelo: string } | { placa: string | null; modelo: string }[] | null);
                  const posso = decide || a.criado_por === pessoa.id;
                  return (
                    <tr key={a.id}>
                      <td className="tabular-nums">
                        {diaHoraLocal(a.inicio)} até {diaHoraLocal(a.fim).slice(-5)}
                      </td>
                      <td>{v?.placa ?? v?.modelo}</td>
                      <td>{a.destino}</td>
                      <td>
                        {posso ? (
                          <Formulario acao={cancelarReserva} botao="Cancelar" variante="normal">
                            <input type="hidden" name="id" value={a.id} />
                            <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} dica={SEM_PACIENTE} />
                          </Formulario>
                        ) : (
                          <span className="text-muted">Só quem reservou</span>
                        )}
                      </td>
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
