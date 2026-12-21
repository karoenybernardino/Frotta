import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { clienteSessao } from "@/lib/supabase/servidor";
import { criarChaveApi, revogarChaveApi } from "@/lib/transparencia/acoes";
import { RECURSOS_API } from "@/lib/transparencia/regras";
import { Cabecalho } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Chaves de API · FROTTA" };

export default async function Api() {
  await exigirPapel("administrador");
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase.from("chaves_api").select("id, nome, prefixo, criado_em, ultimo_uso, revogada_em").order("criado_em", { ascending: false });
  if (error) throw new Error("Não foi possível carregar as chaves.");

  return (
    <>
      <Cabecalho titulo="Chaves de API" texto="Para outros sistemas lerem os dados do FROTTA, só leitura e sem dados pessoais. A chave aparece uma vez, na criação." />
      <Painel aria-labelledby="t-nova" className="grid gap-4 p-5">
        <h2 id="t-nova" className="text-lg">
          Nova chave
        </h2>
        <Formulario acao={criarChaveApi} botao="Criar chave" limpar>
          <Campo rotulo="Nome (para que serve)" name="nome" required minLength={4} maxLength={60} />
        </Formulario>
        <p className="break-words text-xs text-muted">
          Uso: GET /api/v1/recurso?pagina=1, com o cabeçalho Authorization: Bearer e a chave. Recursos: {RECURSOS_API.join(", ")}.
        </p>
      </Painel>
      <Tabela
        titulo="Chaves"
        colunas={["Nome", "Começa com", "Criada em", "Último uso", "Situação"]}
        vazio="Nenhuma chave criada."
        linhas={data.map((k) => ({
          id: k.id,
          celulas: [
            k.nome,
            `${k.prefixo}…`,
            dataHora(k.criado_em),
            k.ultimo_uso ? dataHora(k.ultimo_uso) : "Nunca",
            k.revogada_em ? (
              <Situacao key="s" nivel="neutro" texto="Revogada" />
            ) : (
              <div key="s" className="grid gap-1">
                <Situacao nivel="ok" texto="Ativa" />
                <details>
                  <summary className="cursor-pointer underline" aria-label={`Revogar ${k.nome}`}>
                    Revogar
                  </summary>
                  <Formulario acao={revogarChaveApi} botao="Confirmar" variante="normal">
                    <input type="hidden" name="id" value={k.id} />
                  </Formulario>
                </details>
              </div>
            ),
          ],
        }))}
      />
    </>
  );
}
