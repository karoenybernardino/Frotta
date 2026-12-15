// Importação do cartão combustível: acha as colunas do arquivo da administradora e deixa cada linha no formato do
// lançamento. Sem banco. As travas de verdade (hodômetro, tanque, duplicado) são do banco, as mesmas do lançamento.
import { calcularTotal, totalConfere } from "@/lib/sim/cruzar";
import { cpfValido } from "./abastecimento";

export const CAMPOS = [
  { id: "data", rotulo: "Data", obrigatorio: true, dicas: ["data", "dt", "dia"] },
  { id: "hora", rotulo: "Hora", obrigatorio: false, dicas: ["hora", "horario"] },
  { id: "placa", rotulo: "Placa", obrigatorio: true, dicas: ["placa"] },
  { id: "odometro", rotulo: "Hodômetro", obrigatorio: true, dicas: ["odometro", "hodometro", "km"] },
  { id: "combustivel", rotulo: "Combustível", obrigatorio: true, dicas: ["combustivel", "produto"] },
  { id: "quantidade", rotulo: "Quantidade (litros)", obrigatorio: true, dicas: ["quantidade", "litros", "qtd", "volume"] },
  { id: "preco", rotulo: "Preço por litro", obrigatorio: true, dicas: ["preco", "valor unit", "vl unit", "unitario"] },
  { id: "total", rotulo: "Valor total", obrigatorio: false, dicas: ["total", "valor"] },
  { id: "cpf", rotulo: "CPF do condutor", obrigatorio: true, dicas: ["cpf"] },
  { id: "nome", rotulo: "Nome do condutor", obrigatorio: false, dicas: ["nome", "condutor", "motorista"] },
] as const;
export type CampoId = (typeof CAMPOS)[number]["id"];
export type Mapa = Partial<Record<CampoId, string>>;

export const NOME_PADRAO = "Não informado pela administradora";

const simples = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Chute das colunas pelo nome do cabeçalho; a pessoa confere na tela. Cada coluna serve a um campo só. */
export function sugerirMapa(cabecalho: string[]): Mapa {
  const mapa: Mapa = {};
  const usadas = new Set<string>();
  for (const c of CAMPOS) {
    const achada = cabecalho.find((h) => !usadas.has(h) && h.trim() && c.dicas.some((d) => simples(h).includes(d)));
    if (achada) {
      mapa[c.id] = achada;
      usadas.add(achada);
    }
  }
  return mapa;
}

/** Erro em português, ou null. */
export function validarMapa(mapa: Mapa, cabecalho: string[]): string | null {
  const faltam = CAMPOS.filter((c) => c.obrigatorio && !mapa[c.id]).map((c) => c.rotulo);
  if (faltam.length) return `Escolha a coluna de: ${faltam.join(", ")}.`;
  const usadas = Object.values(mapa).filter(Boolean);
  if (new Set(usadas).size !== usadas.length) return "A mesma coluna foi escolhida para dois campos.";
  if (usadas.some((u) => !cabecalho.includes(u!))) return "Uma coluna escolhida não existe no arquivo. Leia o arquivo de novo.";
  return null;
}

/** Decimal brasileiro ("1.234,56") ou com ponto ("40.123") em texto "1234.56"; null se não for número. */
export function numero(bruto: string): string | null {
  const t = bruto.replace(/[R$\s]/g, "");
  if (!t) return null;
  const limpo = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return /^\d+(\.\d+)?$/.test(limpo) ? limpo : null;
}

/** Arredonda texto decimal para `casas`, na metade para cima, sem passar por ponto flutuante. */
export function arredondar(valor: string, casas: number): string {
  const [inteira = "0", fracao = ""] = valor.split(".");
  const todos = BigInt(inteira + fracao.padEnd(casas + 1, "0").slice(0, casas + 1));
  const redondo = (todos + 5n) / 10n;
  const t = redondo.toString().padStart(casas + 1, "0");
  return casas ? `${t.slice(0, -casas)}.${t.slice(-casas)}` : t;
}

const COMBUSTIVEIS: [RegExp, string][] = [
  [/gasolina/, "G"], [/etanol|alcool/, "E"], [/diesel|s10|s500/, "D"], [/gnv|gas natural/, "N"], [/eletric|recarga/, "L"],
];

export function dataIso(bruto: string): string | null {
  const t = bruto.trim();
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T].*)?$/.exec(t);
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(t);
  const [a, m, d] = br ? [br[3]!, br[2]!, br[1]!] : iso ? [iso[1]!, iso[2]!, iso[3]!] : [];
  if (!a || !m || !d) return null;
  const texto = `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const p = new Date(`${texto}T00:00:00Z`);
  return Number.isNaN(p.getTime()) || p.toISOString().slice(0, 10) !== texto ? null : texto;
}

const horaDe = (bruto: string, dataBruta: string): string | null => {
  const m = /(\d{1,2}):(\d{2})/.exec(bruto.trim() || dataBruta.split(/[ T]/)[1] || "");
  return m && Number(m[1]) < 24 ? `${m[1]!.padStart(2, "0")}:${m[2]}` : null;
};

export type LinhaCartao = {
  linha: number;
  placa: string;
  data: string;
  hora: string | null;
  odometro: number;
  combustivel: string;
  quantidade: number;
  preco: number;
  total: number;
  cpf: string;
  nome: string;
};
export type ErroLinha = { linha: number; placa: string; motivo: string };

/** `linha` é o número da linha no arquivo (a primeira de dados é a 2). */
export function normalizarLinha(celulas: Record<string, string>, mapa: Mapa, linha: number): LinhaCartao | ErroLinha {
  const pega = (c: CampoId) => (mapa[c] ? (celulas[mapa[c]!] ?? "").trim() : "");
  const placa = pega("placa").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const erro = (motivo: string): ErroLinha => ({ linha, placa, motivo });

  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa)) return erro("Placa inválida. Use ABC1234 ou ABC1D23.");
  const data = dataIso(pega("data"));
  if (!data) return erro("Data inválida. Use 05/03/2026.");
  const kmTexto = pega("odometro").replace(/^(\d{1,3}(?:\.\d{3})+)$/, (m) => m.replace(/\./g, ""));
  const km = numero(kmTexto);
  if (km === null || Number(km) !== Math.trunc(Number(km))) return erro("Hodômetro inválido. Use só o número inteiro de km.");
  const comb = simples(pega("combustivel"));
  const combustivel = /^[GEDNL]$/i.test(comb) ? comb.toUpperCase() : COMBUSTIVEIS.find(([r]) => r.test(comb))?.[1];
  if (!combustivel) return erro("Combustível não reconhecido. Use gasolina, etanol, diesel, GNV ou elétrico.");
  const q = numero(pega("quantidade"));
  const p = numero(pega("preco"));
  if (q === null || Number(q) <= 0) return erro("Quantidade inválida.");
  if (p === null || Number(p) <= 0) return erro("Preço por litro inválido.");
  const quantidade = arredondar(q, 3);
  const preco = arredondar(p, 2);
  const bruto = pega("total");
  const informado = bruto ? numero(bruto) : null;
  if (bruto && informado === null) return erro("Valor total inválido.");
  const total = informado !== null ? arredondar(informado, 2) : arredondar(multiplicar(q, p), 2);
  if (!totalConfere(quantidade, preco, total)) {
    return erro(`O total não bate com quantidade × preço (esperado perto de ${calcularTotal(quantidade, preco)}). Confira o arquivo.`);
  }
  const cpf = pega("cpf").replace(/\D/g, "").padStart(11, "0");
  if (!cpfValido(cpf)) return erro("CPF do condutor inválido.");
  return {
    linha, placa, data, hora: horaDe(pega("hora"), pega("data")), odometro: Number(km), combustivel,
    quantidade: Number(quantidade), preco: Number(preco), total: Number(total), cpf, nome: pega("nome").slice(0, 60) || NOME_PADRAO,
  };
}

/** a × b em texto decimal exato. */
function multiplicar(a: string, b: string): string {
  const casas = (x: string) => (x.split(".")[1] ?? "").length;
  const n = BigInt(a.replace(".", "")) * BigInt(b.replace(".", ""));
  const c = casas(a) + casas(b);
  const t = n.toString().padStart(c + 1, "0");
  return c ? `${t.slice(0, -c)}.${t.slice(-c)}` : t;
}

export const ehErro = (x: LinhaCartao | ErroLinha): x is ErroLinha => "motivo" in x;
