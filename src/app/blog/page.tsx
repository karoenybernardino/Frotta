import type { Metadata } from "next";
import Link from "next/link";
import { ARTIGOS } from "@/lib/blog";
import { PaginaSite } from "../SiteBase";

export const metadata: Metadata = { title: "Blog e notícias · FROTTA", description: "Frota pública, SIM do TCE-CE e LGPD em linguagem simples." };

export default async function Blog({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const { categoria } = await searchParams;
  const categorias = [...new Set(ARTIGOS.map((a) => a.categoria))];
  const atual = categorias.find((c) => c === categoria);
  return (
    <PaginaSite>
      <h1>Notícias e ideias para cuidar melhor da frota</h1>
      <p className="lead">Prestação de contas, rotina da frota e proteção de dados, em linguagem simples.</p>
      <nav className="filtros" aria-label="Categorias">
        <Link href="/blog" aria-current={atual ? undefined : "page"}>Todas</Link>
        {categorias.map((c) => <Link key={c} href={{ pathname: "/blog", query: { categoria: c } }} aria-current={c === atual ? "page" : undefined}>{c}</Link>)}
      </nav>
      <ul className="artigos">
        {ARTIGOS.filter((a) => !atual || a.categoria === atual).map((a) => (
          <li key={a.slug}>
            <span>{a.categoria} · {a.data}</span>
            <h2><Link href={`/blog/${a.slug}`}>{a.titulo}</Link></h2>
            <p>{a.resumo}</p>
          </li>
        ))}
      </ul>
    </PaginaSite>
  );
}
