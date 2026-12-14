import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarRegras } from "@/lib/frota/acoes-apoio";
import { REGRAS } from "@/lib/frota/apoio";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Regras e alertas · FROTTA" };

export default async function Regras() {
  await exigirPapel("administrador", "gestor_geral");
  const { data, error } = await (await clienteSessao())!.from("regras_alerta").select("id, limites").maybeSingle();
  if (error) throw new Error("Não foi possível carregar as regras.");
  const limites = (data?.limites ?? {}) as Record<string, string>;

  return (
    <>
      <Cabecalho titulo="Regras e alertas" texto="Os limites que disparam alerta. Cada município pode mudar o padrão." />
      <Formulario acao={salvarRegras} botao="Salvar regras">
        <Painel aria-labelledby="t-limites" className="grid gap-4 p-5">
          <h2 id="t-limites" className="text-lg">Limites</h2>
          <div className="grid gap-4 min-[800px]:grid-cols-2">
            {Object.entries(REGRAS).map(([chave, [rotulo, unidade, padrao]]) => (
              <div key={chave} className="grid content-start gap-1">
                <Campo
                  rotulo={rotulo}
                  name={chave}
                  required
                  inputMode="decimal"
                  defaultValue={(limites[chave] ?? padrao).replace(".", ",")}
                  dica={`Em ${unidade}. Padrão: ${padrao}.`}
                />
                {limites[chave] && <Situacao nivel="aviso" texto="Alterado" />}
              </div>
            ))}
          </div>
        </Painel>
        <Painel className="p-5">
          <p className="text-[13px] text-muted">
            Os alertas aparecem no sistema. Envio por e-mail e WhatsApp e o resumo diário ainda não existem.
          </p>
        </Painel>
      </Formulario>
      {data && <Historico ids={[data.id]} />}
    </>
  );
}
