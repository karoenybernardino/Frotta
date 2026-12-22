import type { Metadata } from "next";
import { Barlow, Sora } from "next/font/google";
import { headers } from "next/headers";
import { Suspense } from "react";
import { scriptTema } from "@/lib/tema";
import { Carregando } from "@/ui/Carregando";
import { ManterTema } from "@/ui/SeletorTema";
import "./globals.css";

const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: "FROTTA",
  description: "Gestão de frota para Prefeituras e Câmaras do Ceará",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Nonce da CSP, gerado no src/proxy.ts. Ler o cabeçalho torna toda página dinâmica.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="pt-BR" data-tema="escuro" className={`${sora.variable} ${barlow.variable}`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body>
        <ManterTema />
        {children}
        <Suspense>
          <Carregando />
        </Suspense>
      </body>
    </html>
  );
}
