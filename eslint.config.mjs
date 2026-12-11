import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // docs/telas são quadros de referência em HTML, fora do app.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "docs/**", "marca/**", ".claude/**"]),
]);
