import { removerAnexo } from "@/lib/anexos/acoes";
import { CATEGORIAS, regraDe, tamanhoLegivel, type Dono } from "@/lib/anexos/regras";
import { dataHora } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Campo } from "./Campo";
import { EnvioArquivo } from "./EnvioArquivo";
import { Formulario } from "./Formulario";
import { Painel } from "./Painel";

// Anexos de um cadastro: envio por categoria, lista e remoção com motivo.
export async function Anexos({ dono, donoId, podeEnviar }: { dono: Dono; donoId: string; podeEnviar: boolean }) {
  const { data, error } = await (await clienteSessao())!
    .from("anexos")
    .select("id, categoria, nome_arquivo, tamanho, criado_em")
    .eq("dono_tipo", dono)
    .eq("dono_id", donoId)
    .is("removido_em", null)
    .order("criado_em", { ascending: false });

  return (
    <Painel aria-labelledby="t-anexos" className="grid gap-4 p-5">
      <h2 id="t-anexos" className="text-lg">
        Anexos
      </h2>
      {podeEnviar && (
        <div className="grid gap-3 min-[700px]:grid-cols-2">
          {Object.entries(CATEGORIAS[dono]).map(([categoria, regra]) => (
            <EnvioArquivo key={categoria} rotulo={regra.rotulo} dono={dono} donoId={donoId} categoria={categoria} />
          ))}
        </div>
      )}
      {error ? (
        <p role="alert" className="font-semibold text-erro">
          Não foi possível carregar os anexos.
        </p>
      ) : data.length === 0 ? (
        <p className="text-muted">Nenhum anexo.</p>
      ) : (
        <ul className="grid gap-2">
          {data.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-[13px]">
              <a href={`/anexos/${a.id}`} target="_blank" className="min-w-0 break-all text-accent-text underline">
                {a.nome_arquivo}
              </a>
              <span className="text-muted">
                {regraDe(dono, a.categoria)?.rotulo} · {tamanhoLegivel(a.tamanho)} · {dataHora(a.criado_em)}
              </span>
              {podeEnviar && (
                <details className="ml-auto">
                  <summary className="cursor-pointer" aria-label={`Remover ${a.nome_arquivo}`}>
                    Remover
                  </summary>
                  <Formulario acao={removerAnexo} botao="Confirmar remoção" variante="normal">
                    <input type="hidden" name="id" value={a.id} />
                    <Campo rotulo="Motivo" name="motivo" required minLength={3} maxLength={500} autoComplete="off" />
                  </Formulario>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}
