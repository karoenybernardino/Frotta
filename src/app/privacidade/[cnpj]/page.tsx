import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { politicaDaEntidade } from "@/lib/privacidade/dados";
import { Politica } from "../Politica";

export const metadata: Metadata = { title: "Política de privacidade · FROTTA" };

export default async function PrivacidadeDaEntidade({ params }: { params: Promise<{ cnpj: string }> }) {
  const entidade = await politicaDaEntidade((await params).cnpj);
  if (!entidade) notFound();
  return <Politica entidade={entidade} />;
}
