import type { Metadata } from "next";
import { Politica } from "./Politica";

export const metadata: Metadata = { title: "Política de privacidade · FROTTA" };

export default function Privacidade() {
  return <Politica />;
}
