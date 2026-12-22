import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ARTIGOS } from "@/lib/blog";
import { PaginaSite } from "../../SiteBase";

type Props = { params: Promise<{ slug: string }> };
const achar = async (params: Props["params"]) => {
  const { slug } = await params;
  return ARTIGOS.find((a) => a.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await achar(params);
  return a ? { title: `${a.titulo} · FROTTA`, description: a.resumo } : {};
}

export default async function Artigo({ params }: Props) {
  const a = await achar(params);
  if (!a) notFound();
  return (
    <PaginaSite>
      <p><Link href="/blog">← Todos os textos</Link></p>
      <span className="fraco">{a.categoria} · {a.data}</span>
      <h1>{a.titulo}</h1>
      <p className="lead">{a.resumo}</p>
      {a.corpo.map(([titulo, paragrafos]) => (
        <section key={titulo}>
          <h2>{titulo}</h2>
          {paragrafos.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
    </PaginaSite>
  );
}
