import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { criarUnidade, mudarSituacaoUnidade, renomearUnidade } from "@/lib/cadastro/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Unidades · FROTTA" };

export default async function Unidades() {
  await exigirPapel("administrador");
  const { data, error } = await (await clienteSessao())!.from("unidades").select("id, nome, ativa").order("nome");
  if (error) throw new Error("Não foi possível carregar as unidades.");
  return (
    <>
      <header className="grid gap-1">
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Unidades</h1>
        <p className="text-muted">Secretarias, setores e garagens. Nada é apagado: desative o que não se usa mais.</p>
      </header>

      <Painel aria-labelledby="t-nova" className="grid max-w-[560px] gap-4 p-5">
        <h2 id="t-nova" className="text-lg">Nova unidade</h2>
        <Formulario acao={criarUnidade} botao="Salvar unidade" limpar>
          <Campo rotulo="Nome da unidade" name="nome" required autoComplete="off" />
        </Formulario>
      </Painel>

      <ul className="grid gap-4 min-[900px]:grid-cols-2">
        {data.map((u) => (
          <li key={u.id}>
            <Painel aria-label={u.nome} className="grid gap-4 p-5">
              <p className="text-[13px] text-muted">{u.ativa ? "Ativa" : "Desativada"}</p>
              <Formulario acao={renomearUnidade} botao="Salvar nome" variante="normal">
                <input type="hidden" name="id" value={u.id} />
                <Campo rotulo={`Nome de ${u.nome}`} name="nome" required defaultValue={u.nome} key={u.nome} />
              </Formulario>
              <Formulario acao={mudarSituacaoUnidade} botao={u.ativa ? "Desativar" : "Reativar"} variante="normal">
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="ativo" value={u.ativa ? "nao" : "sim"} />
              </Formulario>
            </Painel>
          </li>
        ))}
      </ul>
    </>
  );
}
