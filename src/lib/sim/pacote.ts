import { createHash } from "node:crypto";
import { zipSync } from "fflate";
import { conferirArquivo } from "./conferir.ts";
import { cruzar, type Estado, type Lote } from "./cruzar.ts";
import { gerarArquivo } from "./gerar.ts";
import type { CodigoTabela, ErroSim, Layout } from "./tipos.ts";

export type Entrega = { modo: "contabilidade" | "remessa"; municipio: string; tipo: "P" | "C"; unidade: string };

/**
 * O pacote do mês. Modo contabilidade (padrão, plano 6): nome do FROTTA, para quem monta a remessa.
 * Modo remessa: nome oficial do SIM (MMM + AAAAMM + tipo + unidade). Com qualquer erro, `zip` sai vazio.
 */
export function montarPacote(p: { lote: Lote; estado: Estado; anoMes: string; layout: Layout; entrega: Entrega }): {
  nome: string;
  zip: Uint8Array;
  erros: ErroSim[];
  resumo: { tabela: CodigoTabela; registros: number; sha256: string }[];
} {
  const { municipio, tipo, unidade, modo } = p.entrega;
  const nome = modo === "remessa" ? `${municipio}${p.anoMes}${tipo}${unidade}.zip` : `frotta-${municipio}-${tipo}-${p.anoMes}.zip`;
  // O nome vira arquivo em disco: só dígitos e letras, para não abrir caminho para "../".
  if (!/^\d{3}$/.test(municipio) || !/^[A-Z0-9]{1,5}$/.test(unidade) || !/^\d{6}$/.test(p.anoMes)) {
    const mensagem = "Código do município (3 dígitos), unidade (até 5 letras ou dígitos) ou mês (AAAAMM) fora do padrão.";
    return { nome: "", zip: new Uint8Array(), erros: [{ codigo: "ENTREGA", linha: 0, mensagem }], resumo: [] };
  }

  const erros: ErroSim[] = [];
  const arquivos: Record<string, Uint8Array> = {};
  const resumo: { tabela: CodigoTabela; registros: number; sha256: string }[] = [];

  for (const tabela of Object.keys(p.layout.tabelas) as CodigoTabela[]) {
    const registros = p.lote[tabela] ?? [];
    if (registros.length === 0) continue;
    const gerado = gerarArquivo(tabela, registros, p.anoMes, p.layout);
    erros.push(...gerado.erros);
    if (gerado.erros.length > 0) continue;
    erros.push(...conferirArquivo(gerado.nome, gerado.bytes, p.anoMes, p.layout));
    arquivos[gerado.nome] = gerado.bytes;
    resumo.push({ tabela, registros: registros.length, sha256: createHash("sha256").update(gerado.bytes).digest("hex") });
  }
  erros.push(...cruzar(p.lote, p.estado));

  return { nome, zip: erros.length ? new Uint8Array() : zipSync(arquivos), erros, resumo };
}
