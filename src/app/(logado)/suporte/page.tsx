import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { abrirChamado, lerComunicado } from "@/lib/suporte/acoes";
import { SITUACOES_CHAMADO, TEMAS, TIPOS_COMUNICADO, URGENCIAS, protocoloChamado } from "@/lib/suporte/suporte";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Suporte · FROTTA" };

export default async function Suporte() {
  const pessoa = await exigirSessao();
  if (pessoa.tabela === "equipe") redirect("/equipe/suporte");
  const supabase = (await clienteSessao())!;
  const [chamados, comunicados, leituras, pedidos] = await Promise.all([
    supabase.from("chamados").select("id, numero, assunto, situacao, atualizado_em").order("atualizado_em", { ascending: false }).limit(50),
    supabase.from("comunicados").select("id, titulo, tipo, mensagem, criado_em").order("criado_em", { ascending: false }).limit(20),
    supabase.from("comunicado_leituras").select("comunicado_id, lido_em"),
    supabase.from("pedidos_acesso").select("id, chamado_id").eq("situacao", "pendente"),
  ]);
  if (chamados.error || comunicados.error || leituras.error || pedidos.error) throw new Error("Não foi possível carregar o suporte.");
  const lidos = new Set(leituras.data.filter((l) => l.lido_em).map((l) => l.comunicado_id));

  return (
    <>
      <Cabecalho titulo="Suporte" texto="Fale com a equipe FROTTA. Atendimento de segunda a sexta, das 8h às 18h. Só a sua entidade vê estas conversas." />
      {comunicados.data.length > 0 && (
        <Painel aria-labelledby="t-avisos" className="grid gap-3 p-5">
          <h2 id="t-avisos" className="text-lg">
            Avisos da equipe FROTTA
          </h2>
          {comunicados.data.map((c) => (
            <article key={c.id} className="grid gap-1 border-b border-border pb-3 text-[13px] last:border-0">
              <h3 className="font-semibold">
                {c.titulo} <span className="font-normal text-muted">({TIPOS_COMUNICADO[c.tipo as keyof typeof TIPOS_COMUNICADO]}, {dataHora(c.criado_em)})</span>
              </h3>
              <p>{c.mensagem}</p>
              {!lidos.has(c.id) && (
                <Formulario acao={lerComunicado} botao="Marcar como lido" variante="normal">
                  <input type="hidden" name="id" value={c.id} />
                </Formulario>
              )}
            </article>
          ))}
        </Painel>
      )}
      {pedidos.data.length > 0 && (
        <p role="status" className="font-semibold text-accent-text">
          A equipe pediu acesso ao ambiente. {pessoa.papeis.includes("administrador") ? "Abra o chamado para responder." : "Só o administrador da entidade responde."}
        </p>
      )}
      <Painel aria-labelledby="t-lista">
        <h2 id="t-lista" className="border-b border-border p-4 text-lg">
          Seus chamados
        </h2>
        {chamados.data.length === 0 ? (
          <p className="p-5 text-muted">Nada por aqui.</p>
        ) : (
          <ul>
            {chamados.data.map((c) => {
              const [nivel, rotulo] = SITUACOES_CHAMADO[c.situacao as keyof typeof SITUACOES_CHAMADO];
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4 text-[13px] last:border-0">
                  <Link href={`/suporte/${c.id}`} className="underline">
                    {protocoloChamado(c.numero)}: {c.assunto}
                  </Link>
                  <span className="flex items-center gap-3">
                    <Situacao nivel={nivel} texto={rotulo} />
                    <span className="text-muted tabular-nums">{dataHora(c.atualizado_em)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Painel>
      <Painel aria-labelledby="t-abrir" className="grid gap-4 p-5">
        <h2 id="t-abrir" className="text-lg">
          Abrir chamado
        </h2>
        <Formulario acao={abrirChamado} botao="Abrir chamado" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Campo rotulo="Assunto" name="assunto" required maxLength={120} className="min-[700px]:col-span-3" />
            <Escolha rotulo="Sobre o quê" name="tema" required>
              <option value="">Escolha</option>
              {Object.entries(TEMAS).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Urgência" name="urgencia" defaultValue="normal">
              {Object.entries(URGENCIAS).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
          </div>
          <Campo rotulo="O que aconteceu" name="texto" required minLength={5} maxLength={2000} dica="Não escreva senha, CPF nem dado de cidadão." />
        </Formulario>
      </Painel>
    </>
  );
}
