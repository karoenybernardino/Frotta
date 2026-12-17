import type { MetadataRoute } from "next";

// Permite instalar o app do motorista na tela do celular (sem loja). As cores vêm da marca.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FROTTA",
    short_name: "FROTTA",
    start_url: "/m",
    display: "standalone",
    background_color: "#0b1b3a",
    theme_color: "#0b1b3a",
    icons: [{ src: "/marca/frotta-logo.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
