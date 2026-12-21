// Abre o WhatsApp de quem clicou com o texto pronto (decisão 0009). Sem nome de ninguém: só título, placa, secretaria e data.
import { br } from "@/lib/frota/comum";

export const linkWhatsapp = (a: { titulo: string; placa: string | null; secretaria: string; quando: string }) =>
  `https://wa.me/?text=${encodeURIComponent(["FROTTA: " + a.titulo, a.placa, a.secretaria, br(a.quando)].filter(Boolean).join(" · "))}`;
