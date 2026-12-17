import type { Metadata } from "next";
import { exigirEquipe } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { enviarComunicado } from "@/lib/suporte/acoes";
import { TIPOS_COMUNICADO } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Comunicados · FROTTA" };

export default async function Comunicados({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await exigirEquipe();
  const cliente = (await searchParams).cliente ?? "";
  const supabase = (await clienteSessao())!;
  const [comunicados, leituras, entidades] = await Promise.all([
    supabase.from("comunicados").select("id, titulo, tipo, criado_em, para_entidade_id").order("criado_em", { ascending: false }).limit(50),
    supabase.from("comunicado_leituras").select("comunicado_id, lido_em"),
    supabase.from("entidades").select("id, nome").order("nome"),
  ]);
  if (comunicados.error || leituras.error || entidades.error) throw new Error("Não foi possível carregar os comunicados.");
  const total = new Map<string, [number, number]>();
  for (const l of leituras.data) {
    const [t, lidos] = total.get(l.comunicado_id) ?? [0, 0];
    total.set(l.comunicado_id, [t + 1, lidos + (l.lido_em ? 1 : 0)]);
  }
  const nomeDe = new Map(entidades.data.map((e) => [e.id, e.nome]));

  return (
    <>
      <Cabecalho titulo="Comunicados" texto="Avisos para os clientes: manutenção programada, novidade do sistema, mudança do SIM. Aparecem na tela de Suporte de quem recebe." />
      <Painel aria-labelledby="t-novo" className="grid gap-4 p-5">
        <h2 id="t-novo" className="text-lg">
          Novo comunicado
        </h2>
        <Formulario acao={enviarComunicado} botao="Enviar" variante="destaque" limpar>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Campo rotulo="Título" name="titulo" required maxLength={120} className="min-[700px]:col-span-3" />
            <Escolha rotulo="Tipo" name="tipo" required>
              <option value="">Escolha</option>
              {Object.entries(TIPOS_COMUNICADO).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Para quem" name="para" defaultValue={cliente}>
              <option value="">Todos os clientes ativos</option>
              {entidades.data.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </Escolha>
          </div>
          <Campo rotulo="Mensagem" name="mensagem" required minLength={10} maxLength={2000} />
        </Formulario>
      </Painel>
      <Painel aria-labelledby="t-enviados">
        <h2 id="t-enviados" className="border-b border-border p-4 text-lg">
          Enviados
        </h2>
        {comunicados.data.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de comunicados">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Título</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Para</th>
                  <th scope="col">Lido por</th>
                </tr>
              </thead>
              <tbody>
                {comunicados.data.map((c) => {
                  const [t, lidos] = total.get(c.id) ?? [0, 0];
                  return (
                    <tr key={c.id}>
                      <td className="tabular-nums">{dataHora(c.criado_em)}</td>
                      <td>{c.titulo}</td>
                      <td>{TIPOS_COMUNICADO[c.tipo as keyof typeof TIPOS_COMUNICADO]}</td>
                      <td>{c.para_entidade_id ? nomeDe.get(c.para_entidade_id) : "Todos os clientes ativos"}</td>
                      <td className="tabular-nums">
                        {lidos} de {t}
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
