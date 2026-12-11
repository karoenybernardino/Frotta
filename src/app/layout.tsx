import type { Metadata } from "next";
import { Barlow, Sora } from "next/font/google";
import "./globals.css";

const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["400", "600", "700"] });
const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: "FROTTA",
  description: "Gestão de frota para Prefeituras e Câmaras do Ceará",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Escuro é o padrão do web; a escolha gravada e o "seguir o aparelho" entram na Task 3.
  return (
    <html lang="pt-BR" data-tema="escuro" className={`${sora.variable} ${barlow.variable}`}>
      <body>{children}</body>
    </html>
  );
}
