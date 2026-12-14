import type { Campo } from "./tipos.ts";

/** Campos N em que 0 é valor real; nos demais, 0 é campo vazio. Repetida de propósito em conferir.ts. */
export const ZERO_VALIDO: ReadonlySet<string> = new Set([
  "finalidade",
  "inclui_manutencao",
  "inclui_motorista",
  "inclui_combustivel",
  "odometro",
]);

export type CampoFormatado = { ok: true; texto: string } | { ok: false; codigo: string; mensagem: string };

/** ASCII 32 a 126, sem aspas nem quebra de linha: o que pode ir dentro de um campo texto do SIM. */
export function limparTexto(s: string): string {
  return s
    .replace(/º/g, "o")
    .replace(/ª/g, "a")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‐-―]/g, "-")
    .replace(/["“”„]/g, "")
    .replace(/[\r\n\t]/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** Arredonda meio para cima, com BigInt para não passar por ponto flutuante. */
export function arredondar(valor: string, casas: 0 | 2 | 3): string {
  if (!/^\d+(\.\d+)?$/.test(valor)) throw new Error("Número inválido: use só dígitos e ponto.");
  const [inteiro = "", fracao = ""] = valor.split(".");
  const divisor = 10n ** BigInt(fracao.length);
  const escalado = BigInt(inteiro + fracao) * 10n ** BigInt(casas);
  let q = escalado / divisor;
  if ((escalado % divisor) * 2n >= divisor) q += 1n;
  const s = q.toString().padStart(casas + 1, "0");
  return casas ? `${s.slice(0, -casas)}.${s.slice(-casas)}` : s;
}

function dataValida(texto: string, comDia: boolean): boolean {
  const ano = Number(texto.slice(0, 4));
  const mes = Number(texto.slice(4, 6));
  const dia = comDia ? Number(texto.slice(6, 8)) : 1;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

function erro(codigo: string, campo: Campo, problema: string): CampoFormatado {
  return { ok: false, codigo, mensagem: `Campo ${campo.nome}: ${problema}` };
}

function tamanhoErrado(campo: Campo, comprimento: number): CampoFormatado | null {
  const { modo, n } = campo.tamanho;
  if (modo === "exato" && comprimento !== n) return erro("TAMANHO", campo, `precisa ter exatamente ${n} posições.`);
  if (modo === "max" && comprimento > n) return erro("TAMANHO", campo, `passa do máximo de ${n} posições. Encurte o texto.`);
  return null;
}

function foraDaLista(campo: Campo, valor: string): CampoFormatado | null {
  if (campo.dominio && !campo.dominio.includes(valor)) {
    return erro("DOMINIO", campo, `valor fora da lista aceita pelo TCE (${campo.dominio.join(", ")}).`);
  }
  return null;
}

function formatarTexto(campo: Campo, valor: string): CampoFormatado {
  const limpo = limparTexto(valor);
  if (limpo === "") return campo.vazioPermitido ? { ok: true, texto: '""' } : erro("VAZIO", campo, "não pode ficar vazio.");
  return tamanhoErrado(campo, limpo.length) ?? foraDaLista(campo, limpo) ?? { ok: true, texto: `"${limpo}"` };
}

/** Sem zero à esquerda e com o número exato de casas. Fixas, sem RegExp montada em tempo de execução. */
const FORMATO_NUMERO = { 0: /^(0|[1-9]\d*)$/, 2: /^(0|[1-9]\d*)\.\d{2}$/, 3: /^(0|[1-9]\d*)\.\d{3}$/ } as const;

function formatarNumero(campo: Campo, valor: string): CampoFormatado {
  const zero = /^0+(\.0+)?$/.test(valor);
  if (valor === "" || (zero && !ZERO_VALIDO.has(campo.nome))) return erro("VAZIO", campo, "não pode ficar vazio nem zero.");

  const d = campo.decimais;
  if (!FORMATO_NUMERO[d].test(valor)) {
    return erro("NUMERO", campo, d ? `use número com ponto e ${d} casas decimais.` : "use só dígitos, sem zero à esquerda.");
  }

  const inteiros = valor.split(".")[0]?.length ?? 0;
  const tamanho = tamanhoErrado(campo, inteiros);
  if (tamanho) return tamanho;

  const ehData = /^(data_|inicio_|fim_)/.test(campo.nome);
  if ((ehData || campo.nome === "referencia") && !dataValida(valor, ehData)) {
    return erro("DATA", campo, ehData ? "data que não existe (use AAAAMMDD)." : "mês que não existe (use AAAAMM).");
  }
  return foraDaLista(campo, valor) ?? { ok: true, texto: valor };
}

/** Uma posição do arquivo .VCL. Texto maior que o máximo é erro: nunca corta sozinho. */
export function formatarCampo(campo: Campo, valor: string): CampoFormatado {
  return campo.tipo === "C" ? formatarTexto(campo, valor) : formatarNumero(campo, valor);
}
