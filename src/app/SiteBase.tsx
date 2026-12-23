/* eslint-disable @next/next/no-img-element -- logo estático já no tamanho final. */
import Link from "next/link";
import type { ReactNode } from "react";
import { LinkAcessibilidade } from "@/ui/Acessibilidade";
import { Icone } from "@/ui/Icone";
import { SeletorTema } from "@/ui/SeletorTema";
import "./site.css";

const logo = <img src="/marca/frotta-logo-negativo.svg" alt="FROTTA" width={520} height={92} />;

// Preferências de cookies: popover nativo, sem script. Só há cookies necessários, então não há o que aceitar ou recusar.
function Cookies() {
  return (
    <div id="cookies" popover="auto" role="dialog" aria-labelledby="h-cookies" className="cookies">
      <h2 id="h-cookies">Preferências de cookies</h2>
      <p>O FROTTA não usa cookie de propaganda nem de medição de visitas.</p>
      <p>O mapa de demonstração busca as ruas no serviço OpenFreeMap, que recebe o endereço de internet do seu aparelho.</p>
      <dl>
        <dt>Necessários (sempre ativos)</dt>
        <dd>Mantêm o acesso ao sistema e encerram a sessão após 30 minutos sem uso.</dd>
        <dt>Preferência de tema</dt>
        <dd>A escolha entre claro e escuro fica guardada só no seu navegador.</dd>
      </dl>
      <button type="button" className="bt des" popoverTarget="cookies" popoverTargetAction="hide">Entendi</button>
    </div>
  );
}

export function RodapeSite() {
  return (
    <footer className="rodape noite">
      <div className="in">
        <div>{logo}<p>Gestão de frota para Prefeituras e Câmaras do Ceará.</p></div>
        <nav aria-labelledby="r-produto">
          <h2 id="r-produto">Produto</h2>
          <ul>
            <li><Link href="/#como">Como funciona</Link></li>
            <li><Link href="/#perfis">Para cada cargo</Link></li>
            <li><Link href="/#diferenciais">Diferenciais</Link></li>
            <li><Link href="/#contratar">Módulos</Link></li>
            <li><Link href="/#perguntas">Perguntas frequentes</Link></li>
          </ul>
        </nav>
        <nav aria-labelledby="r-conteudo">
          <h2 id="r-conteudo">Conteúdo</h2>
          <ul>
            <li><Link href="/blog">Blog e notícias</Link></li>
            <li><Link href="/#seguranca">Segurança e LGPD</Link></li>
            <li><Link href="/privacidade">Política de privacidade</Link></li>
            <li><Link href="/termos">Termos de uso</Link></li>
            <li><button type="button" popoverTarget="cookies">Preferências de cookies</button></li>
          </ul>
        </nav>
        <nav aria-labelledby="r-acesso">
          <h2 id="r-acesso">Acesso</h2>
          <ul>
            <li><a href="/entrar">Entrar no sistema</a></li>
            <li><a href="/conferir">Conferir assinatura de documento</a></li>
            <li><LinkAcessibilidade /></li>
          </ul>
        </nav>
        <p className="direitos">© 2026 FROTTA. Todos os direitos reservados.</p>
      </div>
      <Cookies />
    </footer>
  );
}

/** Casca das páginas de texto do site (blog e termos). */
export function PaginaSite({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <header className="topo-s noite">
        <div className="in">
          <Link href="/" aria-label="FROTTA, página inicial">{logo}</Link>
          <nav className="paginas" aria-label="Site">
            <Link href="/#como">Como funciona</Link>
            <Link href="/#contratar">Módulos</Link>
            <Link href="/blog">Blog</Link>
            <Link href="/#perguntas">Perguntas</Link>
          </nav>
          <div className="acoes">
            <a className="entrar" href="/entrar"><Icone nome="entrar" className="size-4" />Entrar</a>
            <SeletorTema />
          </div>
        </div>
      </header>
      <main className="texto in entra">{children}</main>
      <RodapeSite />
    </div>
  );
}
