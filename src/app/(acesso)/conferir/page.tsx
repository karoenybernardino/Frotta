import type { Metadata } from "next";
import { codigoDeConferencia } from "@/lib/assinatura/assinatura";
import { dataHora } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Campo } from "@/ui/Campo";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Conferir assinatura · FROTTA" };

type Linha = { titulo: string; protocolo: string; versao: number; emitido_em: string; sha256: string; assinante: string | null; cargo: string | null; assinada_em: string | null; tipo: string | null };

// Página pública: o código impresso no documento mostra se ele existe e quem assinou.
export default async function Conferir({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const bruto = (await searchParams).codigo;
  const codigo = bruto ? codigoDeConferencia(bruto) : null;
  let linhas: Linha[] | null = null;
  if (codigo) {
    const { data, error } = await (await clienteSessao())!.rpc("conferir_assinatura", { p_codigo: codigo });
    if (error) throw new Error("Não foi possível conferir agora.");
    linhas = data as Linha[];
  }
  const d = linhas?.[0];
  const assinaram = (linhas ?? []).filter((l) => l.assinante);

  return (
    <div className="grid gap-5">
      <h1 className="text-2xl">Conferir assinatura</h1>
      <p className="text-muted">Digite o código impresso no documento, ou leia o QR. A resposta mostra se o documento existe e quem assinou.</p>
      <form className="grid gap-3" role="search">
        <Campo rotulo="Código do documento" name="codigo" required defaultValue={bruto ?? ""} placeholder="0A1B-2C3D-4E5F" maxLength={20} autoComplete="off" />
        <Botao type="submit" variante="destaque">
          Conferir
        </Botao>
      </form>
      {bruto && !codigo && (
        <p role="alert" className="font-semibold text-erro">
          O código tem 12 letras e números, como 0A1B-2C3D-4E5F. Confira o que está impresso.
        </p>
      )}
      {codigo && !d && (
        <p role="status" className="font-semibold text-erro">
          Nenhum documento tem este código. Confira o que está impresso.
        </p>
      )}
      {d && (
        <section aria-labelledby="t-resultado" className="grid gap-2" role="status">
          <h2 id="t-resultado" className="text-lg">
            {d.titulo}
          </h2>
          <p className="text-[13px]">
            Protocolo {d.protocolo}, versão {d.versao}, emitido em {dataHora(d.emitido_em)}.
          </p>
          <p className="text-[13px] break-all">SHA-256 do arquivo: {d.sha256}</p>
          {assinaram.length === 0 ? (
            <Situacao nivel="aviso" texto="O documento existe, mas ainda não tem assinaturas." />
          ) : (
            <>
              <Situacao nivel="ok" texto={`Assinatura válida (${assinaram.length})`} />
              <p className="text-[13px]">
                <b>Assinatura eletrônica com senha.</b> Não é certificado digital.
              </p>
              <ul className="grid gap-1 text-[13px]">
                {assinaram.map((l) => (
                  <li key={`${l.assinante}-${l.assinada_em}`}>
                    {l.assinante}, {l.cargo}, em {dataHora(l.assinada_em!)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
