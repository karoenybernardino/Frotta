import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { mudarSituacaoUsuario, novoAcesso, salvarUsuario, verCpf } from "@/lib/cadastro/acoes";
import { esquemaId } from "@/lib/cadastro/regras";
import { vincularFornecedor } from "@/lib/requisicoes/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { CamposPerfil } from "../CamposPerfil";

export const metadata: Metadata = { title: "Usuário · FROTTA" };

const Voltar = () => (
  <Link href="/administracao/usuarios" className="justify-self-start text-[13px] text-muted underline underline-offset-4">
    Voltar para usuários
  </Link>
);

export default async function Usuario({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("administrador");
  const dados = esquemaId.safeParse(await params);
  if (!dados.success) notFound();
  const { id } = dados.data;

  const supabase = (await clienteSessao())!;
  const [usuario, vinculos, unidades, ligacao] = await Promise.all([
    supabase.from("usuarios").select("nome, codigo_acesso, ativo").eq("id", id).maybeSingle(),
    supabase.from("vinculos").select("papel, unidade_id").eq("usuario_id", id).eq("ativo", true),
    supabase.from("unidades").select("id, nome").order("nome"),
    supabase.from("acessos_fornecedor").select("fornecedor_id").eq("usuario_id", id).maybeSingle(),
  ]);
  // O RLS não devolve usuário de outra entidade.
  if (!usuario.data) notFound();
  if (vinculos.error || unidades.error) throw new Error("Não foi possível carregar o usuário.");
  const u = usuario.data;
  const v = vinculos.data[0];
  // Posto e oficina entram ligados a um fornecedor do mesmo tipo.
  const externo = v?.papel === "posto" || v?.papel === "oficina" ? v.papel : null;
  const fornecedores = externo ? await supabase.from("fornecedores").select("id, nome").eq("tipo", externo).eq("ativo", true).order("nome") : null;

  return (
    <>
      <header className="grid gap-1">
        <Voltar />
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">{u.nome}</h1>
        <p className="text-muted">
          Código de acesso {u.codigo_acesso} · {u.ativo ? "Ativo" : "Desativado"}
        </p>
      </header>

      {id === pessoa.id ? (
        <Painel className="p-5">
          <p className="text-muted">Este é o seu cadastro. Ninguém muda o próprio acesso: peça a outro administrador.</p>
        </Painel>
      ) : (
        <div className="grid items-start gap-4 min-[900px]:grid-cols-2">
          <Painel aria-labelledby="t-dados" className="grid gap-4 p-5">
            <h2 id="t-dados" className="text-lg">Dados e perfil</h2>
            <Formulario acao={salvarUsuario} botao="Salvar">
              <input type="hidden" name="id" value={id} />
              <Campo rotulo="Nome" name="nome" required defaultValue={u.nome} key={u.nome} />
              <CamposPerfil unidades={unidades.data} papel={v?.papel} unidade={v?.unidade_id ?? ""} />
            </Formulario>
          </Painel>

          <div className="grid gap-4">
            {externo && fornecedores?.data && (
              <Painel aria-labelledby="t-forn" className="grid gap-4 p-5">
                <h2 id="t-forn" className="text-lg">Fornecedor deste acesso</h2>
                <p className="text-[13px] text-muted">Esta pessoa só vê o que é do {externo === "posto" ? "posto" : "oficina"} escolhido aqui.</p>
                <Formulario acao={vincularFornecedor} botao="Vincular" variante="principal">
                  <input type="hidden" name="usuario" value={id} />
                  <Escolha rotulo={externo === "posto" ? "Posto" : "Oficina"} name="fornecedor" defaultValue={ligacao.data?.fornecedor_id ?? ""} required>
                    <option value="">Escolha</option>
                    {fornecedores.data.map((f) => (
                      <option key={f.id} value={f.id}>{f.nome}</option>
                    ))}
                  </Escolha>
                </Formulario>
              </Painel>
            )}

            <Painel aria-labelledby="t-senha" className="grid gap-4 p-5">
              <h2 id="t-senha" className="text-lg">Novo acesso</h2>
              <p className="text-[13px] text-muted">Gera outra senha provisória e encerra as sessões abertas. Fica na auditoria.</p>
              <Formulario acao={novoAcesso} botao="Gerar senha provisória" variante="principal">
                <input type="hidden" name="id" value={id} />
                <label className="flex min-h-11 items-center gap-2 text-[13px]">
                  <input type="checkbox" name="zerarFator" className="size-4" />
                  Apagar também o segundo fator (celular perdido)
                </label>
              </Formulario>
            </Painel>

            <Painel aria-labelledby="t-cpf" className="grid gap-4 p-5">
              <h2 id="t-cpf" className="text-lg">CPF</h2>
              <Formulario acao={verCpf} botao="Ver CPF (fica registrado)" variante="normal">
                <input type="hidden" name="id" value={id} />
              </Formulario>
            </Painel>

            <Painel aria-labelledby="t-situacao" className="grid gap-4 p-5">
              <h2 id="t-situacao" className="text-lg">Situação</h2>
              <p className="text-[13px] text-muted">Desativar corta o acesso na hora. Nada é apagado.</p>
              <Formulario acao={mudarSituacaoUsuario} botao={u.ativo ? "Desativar usuário" : "Reativar usuário"} variante="normal">
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="ativo" value={u.ativo ? "nao" : "sim"} />
              </Formulario>
            </Painel>
          </div>
        </div>
      )}
    </>
  );
}
