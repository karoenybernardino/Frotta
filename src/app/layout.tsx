import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FROTTA",
  description: "Gestão de frota para Prefeituras e Câmaras do Ceará",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
