import { dataHora } from "@/lib/auditoria/auditoria";
import { gerarFicha } from "@/lib/documentos/acoes";
import type { DonoFicha } from "@/lib/documentos/fichas";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Formulario } from "./Formulario";
import { Painel } from "./Painel";

// Documentos emitidos de um cadastro, no papel timbrado.
export async function Documentos({ dono, donoId, podeGerar, titulo = "Documentos" }: { dono: DonoFicha; donoId: string; podeGerar: boolean; titulo?: string }) {
  const { data, error } = await (await clienteSessao())!
    .from("documentos")
    .select("id, protocolo, versao, codigo, criado_em")
    .eq("dono_tipo", dono)
    .eq("dono_id", donoId)
    .not("caminho", "is", null)
    .order("criado_em", { ascending: false })
    // shortcut: últimos 10; a lista completa vem com a tela de documentos.
    .limit(10);

  return (
    <Painel aria-labelledby={`t-documentos-${dono}`} className="grid gap-4 p-5">
      <h2 id={`t-documentos-${dono}`} className="text-lg">
        {titulo}
      </h2>
      {podeGerar && (
        <div className="max-w-[280px]">
          <Formulario acao={gerarFicha} botao="Gerar PDF" variante="normal">
            <input type="hidden" name="dono" value={dono} />
            <input type="hidden" name="id" value={donoId} />
          </Formulario>
        </div>
      )}
      {error ? (
        <p role="alert" className="font-semibold text-erro">
          Não foi possível carregar os documentos.
        </p>
      ) : (
        <ul className="grid gap-2">
          {data.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 border-t border-border pt-2 text-[13px]">
              <a href={`/documentos/${d.id}`} target="_blank" className="text-accent-text underline">
                {d.protocolo} · versão {d.versao}
              </a>
              <span className="text-muted">
                {dataHora(d.criado_em)} · código {d.codigo}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}
