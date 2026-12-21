import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const hashDaChave = (chave: string) => createHash("sha256").update(chave).digest("hex");

export function novaChave() {
  const chave = `frt_${randomBytes(32).toString("base64url")}`;
  return { chave, prefixo: chave.slice(0, 8), hash: hashDaChave(chave) };
}
