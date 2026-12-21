import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { agendarTfd, cancelarTfd } from "@/lib/escolar/acoes";
import { moduloEscolar } from "@/lib/escolar/dados";
import { PAPEIS_ALUNOS, PAPEIS_ESCOLAR } from "@/lib/escolar/regras";
import { br } from "@/lib/frota/comum";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Agenda de viagens TFD · FROTTA" };

// T73: paciente só pelo código da Secretaria (LGPD).
export default async function Tfd() {
  const pessoa = await exigirPapel(...PAPEIS_ESCOLAR);
  const supabase = (await clienteSessao())!;
  const escreve = pessoa.papeis.some((p) => PAPEIS_ALUNOS.includes(p));
  const [ligado, viagens, veiculos, unidades] = await Promise.all([
    moduloEscolar(supabase, pessoa.entidadeId!),
    supabase.from("viagens_tfd").select("id, data, hora, destino, unidade_saude, veiculo_id, pacientes, acompanhantes, tfd_pacientes(codigo)")
      .is("cancelado_em", null).gte("data", hoje()).order("data").order("hora").limit(500),
    supabase.from("veiculos").select("id, placa, modelo, lugares").order("placa").limit(1000),
    supabase.from("unidades").select("id, nome").eq("ativa", true).order("nome"),
  ]);
  if (viagens.error || veiculos.error || unidades.error) throw new Error("Não foi possível carregar as viagens.");
  const placa = new Map(veiculos.data.map((v) => [v.id, v.placa ?? v.modelo]));
  const usados = (campo: "destino" | "unidade_saude") => [...new Set(viagens.data.map((v) => v[campo]))].map((x) => <option key={x} value={x} />);

  return (
    <>
      <Cabecalho titulo="Agenda de viagens TFD" texto="Tratamento fora do domicílio: paciente, acompanhante, destino e veículo. A lista de passageiros nunca passa dos lugares do veículo." />
      {!ligado && <p role="status" className="font-semibold">O módulo Escolar e pacientes está desligado para a sua entidade.</p>}
      <Tabela
        titulo="Próximas viagens"
        colunas={["Data", "Destino", "Veículo", "Passageiros", "Pacientes (código)", "Ação"]}
        vazio="Nenhuma viagem agendada."
        linhas={viagens.data.map((v) => ({
          id: v.id,
          celulas: [
            `${br(v.data)} ${v.hora.slice(0, 5)}`, `${v.destino}, ${v.unidade_saude}`, placa.get(v.veiculo_id) ?? "",
            `${v.pacientes} paciente(s) e ${v.acompanhantes} acompanhante(s)`,
            escreve ? v.tfd_pacientes.map((p) => p.codigo).join(", ") : "restrito",
            escreve ? (
              <Formulario key="c" acao={cancelarTfd} botao="Cancelar viagem" variante="normal">
                <input type="hidden" name="id" value={v.id} />
              </Formulario>
            ) : null,
          ],
        }))}
      />
      {ligado && escreve && (
        <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
          <h2 id="t-nova" className="text-lg">
            Nova viagem TFD
          </h2>
          <Formulario acao={agendarTfd} botao="Agendar" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Campo rotulo="Data" name="data" type="date" required min={hoje()} />
              <Campo rotulo="Hora" name="hora" type="time" required />
              <Escolha rotulo="Secretaria" name="unidade_id" required>
                {unidades.data.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Destino (cidade)" name="destino" required maxLength={80} list="destinos" />
              <Campo rotulo="Unidade de saúde" name="unidade_saude" required maxLength={80} list="unidades-saude" />
              <Escolha rotulo="Veículo" name="veiculo_id" required dica="Só veículo com 4 lugares ou mais no cadastro.">
                {veiculos.data.filter((v) => (v.lugares ?? 0) >= 4).map((v) => (
                  <option key={v.id} value={v.id}>
                    {`${v.placa ?? "Sem placa"}, ${v.modelo} (${v.lugares} lugares)`}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Acompanhantes" name="acompanhantes" inputMode="numeric" maxLength={2} defaultValue="0" required />
            </div>
            <label className="grid gap-1.5 text-xs font-semibold">
              Códigos dos pacientes (um por linha, sem nome, CPF ou cartão SUS)
              <textarea name="codigos" rows={4} required maxLength={2000} className="rounded-[10px] border border-border-forte bg-surface p-3 text-sm font-normal text-text" />
            </label>
            <datalist id="destinos">{usados("destino")}</datalist>
            <datalist id="unidades-saude">{usados("unidade_saude")}</datalist>
          </Formulario>
        </Painel>
      )}
    </>
  );
}
