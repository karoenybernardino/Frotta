import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // A regra do SIM é código puro: sem tela, banco nem framework (plano, Etapa 1).
    files: ["src/lib/sim/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features", "@/features/*", "@/lib/supabase", "@/lib/supabase/*", "next", "next/*", "react", "react/*", "react-dom", "react-dom/*"],
              message: "src/lib/sim não importa tela, banco nem framework.",
            },
          ],
        },
      ],
    },
  },
  // docs/telas são quadros de referência em HTML, fora do app.
  globalIgnores([".next/**",
    "public/maplibre/**", "out/**", "build/**", "next-env.d.ts", "docs/**", "marca/**", ".claude/**"]),
]);
