import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { diasEntre, somarDias } from "@/lib/alertas/alertas";
import { salvarEncarregado } from "@/lib/privacidade/acoes";
import { dataHora } from "@/lib/auditoria/auditoria";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { situacaoPrazo } from "@/lib/ocorrencias/ocorrencias";
import { clienteSessao } from "@/lib/supabase/servidor";
import { registrarPedidoTitular, responderPedidoTitular } from "@/lib/transparencia/acoes";
import { PRAZO_TITULAR, TIPOS_TITULAR } from "@/lib/transparencia/regras";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "LGPD · FROTTA" };

export default async function Lgpd() {
  const pessoa = await exigirPapel("administrador", "controle_interno");
  const supabase = (await clienteSessao())!;
  const [pedidos, consultas, encarregado] = await Promise.all([
    supabase.from("pedidos_titular").select("*").order("recebido_em", { ascending: false }).limit(100),
    supabase.rpc("lgpd_consultas"),
    supabase.from("encarregados").select("nome, email, telefone").maybeSingle(),
  ]);
  if (pedidos.error || consultas.error || encarregado.error) throw new Error("Não foi possível carregar os dados da LGPD.");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="LGPD" texto="Quem consultou dados pessoais e os pedidos dos titulares. O prazo para responder é de 15 dias." />
      <Painel aria-labelledby="t-encarregado" className="grid gap-3 p-5">
        <h2 id="t-encarregado" className="text-lg">
          Encarregado de dados
        </h2>
        <p className="text-[13px] text-muted">A lei manda divulgar esse contato: ele aparece na página pública de privacidade.</p>
        {pessoa.papeis.includes("administrador") ? (
          <Formulario key={encarregado.data?.email} acao={salvarEncarregado} botao="Salvar encarregado" variante="normal">
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Campo rotulo="Nome do encarregado" name="nome" required minLength={3} maxLength={120} defaultValue={encarregado.data?.nome} />
              <Campo rotulo="E-mail do encarregado" name="email" type="email" required maxLength={120} defaultValue={encarregado.data?.email} />
              <Campo rotulo="Telefone do encarregado" name="telefone" type="tel" required minLength={8} maxLength={20} defaultValue={encarregado.data?.telefone} />
            </div>
          </Formulario>
        ) : (
          <p>{encarregado.data ? `${encarregado.data.nome}, ${encarregado.data.email}, ${encarregado.data.telefone}` : "Ainda não indicado. O administrador da entidade cadastra."}</p>
        )}
      </Painel>
      <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
        <h2 id="t-novo" className="text-lg">
          Registrar pedido do titular
        </h2>
        <Formulario acao={registrarPedidoTitular} botao="Registrar" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Campo rotulo="Titular" name="titular" required minLength={3} maxLength={80} />
            <Escolha rotulo="Tipo" name="tipo" required>
              {Object.entries(TIPOS_TITULAR).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Recebido em" name="recebido" type="date" max={dia} defaultValue={dia} required />
          </div>
        </Formulario>
      </Painel>
      <Tabela
        titulo="Pedidos dos titulares"
        colunas={["Titular", "Tipo", "Recebido", "Situação", "Ação"]}
        vazio="Nenhum pedido."
        linhas={pedidos.data.map((p) => {
          const s = situacaoPrazo(diasEntre(dia, somarDias(p.recebido_em, PRAZO_TITULAR)));
          return {
            id: p.id,
            celulas: [
              p.titular,
              TIPOS_TITULAR[p.tipo as keyof typeof TIPOS_TITULAR],
              br(p.recebido_em),
              p.situacao === "aberto" ? <Situacao key="s" nivel={s.nivel} texto={s.rotulo} /> : p.situacao === "negado" ? "Negado" : "Respondido",
              p.situacao === "aberto" ? (
                <details key="r">
                  <summary className="cursor-pointer underline" aria-label={`Responder pedido de ${p.titular}`}>
                    Responder
                  </summary>
                  <Formulario acao={responderPedidoTitular} botao="Registrar resposta">
                    <input type="hidden" name="id" value={p.id} />
                    <Escolha rotulo="Situação" name="situacao" required>
                      <option value="respondido">Respondido</option>
                      <option value="negado">Negado, com motivo</option>
                    </Escolha>
                    <Campo rotulo="Resposta ao titular" name="resposta" required minLength={20} maxLength={2000} />
                  </Formulario>
                </details>
              ) : (
                p.resposta
              ),
            ],
          };
        })}
      />
      <Tabela
        titulo="Consultas a dados pessoais"
        colunas={["Quando", "Quem consultou", "Dado"]}
        vazio="Nenhuma consulta."
        linhas={(consultas.data as { quando: string; quem: string | null; titular: string | null }[]).map((c, i) => ({
          id: `${c.quando}-${i}`,
          celulas: [dataHora(c.quando), c.quem ?? "—", `CPF, RG e CNH de ${c.titular ?? "condutor"}`],
        }))}
      />
    </>
  );
}
