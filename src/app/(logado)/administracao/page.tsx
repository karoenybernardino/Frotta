import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";

export const metadata: Metadata = { title: "Administração · FROTTA" };

// O último campo diz se o controle interno também abre a tela.
const TELAS = [
  ["/administracao/entidade", "Dados da entidade", "Cadastro, responsável pelo envio, brasão e papel timbrado.", false],
  ["/administracao/usuarios", "Usuários e perfis", "Quem acessa e o que cada perfil pode fazer.", false],
  ["/administracao/unidades", "Unidades", "Secretarias, setores e garagens.", false],
  ["/administracao/orgaos", "Órgãos e unidades orçamentárias", "Códigos do SIM, importados do TCE-CE.", false],
  ["/administracao/regras", "Regras e alertas", "Limites que disparam alerta.", false],
  ["/administracao/layout-sim", "Layout do SIM", "A versão do manual do TCE em uso e as tabelas 989 a 995.", false],
  ["/administracao/suporte", "Autorização de suporte", "Deixe a equipe FROTTA ver seus dados por um prazo.", true],
  ["/administracao/auditoria", "Trilha de auditoria", "Quem fez o quê, quando e o que mudou.", true],
  ["/administracao/lgpd", "LGPD", "Consultas a dados pessoais e pedidos dos titulares.", true],
  ["/administracao/exportar", "Exportar tudo", "Todos os dados da entidade em CSV, JSON e PDF.", false],
  ["/administracao/api", "Chaves de API", "Leitura por outros sistemas, sem dados pessoais.", false],
] as const;

export default async function Administracao() {
  const pessoa = await exigirPapel("administrador", "controle_interno");
  const administrador = pessoa.papeis.includes("administrador");
  return (
    <>
      <header className="grid gap-1">
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Administração</h1>
        <p className="text-muted">Configurações e registros da entidade.</p>
      </header>
      <ul className="grid gap-4 min-[700px]:grid-cols-2">
        {TELAS.filter((tela) => administrador || tela[3]).map(([href, nome, texto]) => (
          <li key={href}>
            <Link href={href} className="salta grid h-full gap-1 rounded-[14px] border border-border bg-surface p-5 hover:border-border-forte">
              <strong className="text-base">{nome}</strong>
              <span className="text-[13px] leading-5 text-muted">{texto}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
