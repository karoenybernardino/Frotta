import type { Metadata } from "next";
import type { ReactNode } from "react";
import { exigirSessao } from "@/lib/acesso/sessao";
import { trocarMinhaSenha } from "@/lib/perfil/acoes";
import { rotuloPerfil, situacaoFator } from "@/lib/perfil/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { CampoSenha } from "@/ui/CampoSenha";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Meu perfil · FROTTA" };

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Painel>
      <h2 className="border-b border-border px-5 py-3 text-base leading-6 font-semibold">{titulo}</h2>
      <div className="p-5">{children}</div>
    </Painel>
  );
}

export default async function Perfil() {
  const pessoa = await exigirSessao();
  const supabase = (await clienteSessao())!;
  const coluna = pessoa.tabela === "equipe" ? "usuario_id" : "id";
  const [{ data: conta }, { data: fatores }] = await Promise.all([
    supabase.from(pessoa.tabela).select("codigo_acesso").eq(coluna, pessoa.id).maybeSingle(),
    supabase.auth.mfa.listFactors(),
  ]);
  // Sessão em aal2 já prova o fator, mesmo se a lista falhar.
  const fator = situacaoFator(pessoa.aal2 || !!fatores?.totp.length, pessoa.exigeFator);

  return (
    <>
      <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Meu perfil e segurança</h1>
      <Secao titulo="Meus dados">
        <div className="grid gap-4 min-[701px]:grid-cols-2">
          <Campo rotulo="Nome" value={pessoa.nome} disabled />
          <Campo rotulo="Código de acesso" value={conta?.codigo_acesso ?? ""} dica="É com ele que você entra. Não muda." disabled />
          <Campo rotulo="Perfil" value={rotuloPerfil(pessoa.tabela, pessoa.papeis)} disabled />
        </div>
        <p className="mt-4 text-[13px] text-muted">Para mudar o nome ou o perfil, fale com o administrador.</p>
      </Secao>
      <Secao titulo="Senha">
        <p className="mb-4 text-[13px] text-muted">A senha nova precisa de 10 caracteres ou mais, com letra maiúscula, letra minúscula e número.</p>
        <div className="max-w-sm">
          <Formulario acao={trocarMinhaSenha} botao="Trocar senha" limpar>
            <CampoSenha rotulo="Senha atual" name="atual" autoComplete="current-password" required />
            <CampoSenha rotulo="Senha nova" name="senha" autoComplete="new-password" required />
            <CampoSenha rotulo="Repita a senha nova" name="confirmacao" autoComplete="new-password" required />
          </Formulario>
        </div>
      </Secao>
      <Secao titulo="Segundo fator">
        <p>
          <strong className={fator.ligado ? "text-sucesso" : "text-muted"}>{fator.ligado ? "Ligado" : "Desligado"}</strong>
          {fator.ligado && " · número de 6 dígitos do aplicativo autenticador"}
        </p>
        <p className="mt-2 text-[13px] text-muted">{fator.texto}</p>
      </Secao>
    </>
  );
}
