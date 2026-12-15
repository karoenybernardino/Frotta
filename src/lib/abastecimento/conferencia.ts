// Conferência mostrada enquanto a pessoa digita (T41). Só ajuda: quem decide é o banco, na hora de salvar.
import { calcularAlertas, ALERTAS, precoDoContrato, type ContratoPreco, type Leitura } from "./alertas";

export type Fatos = {
  ultimaLeitura: number;
  capacidadeTanque: number | null;
  combustivelCadastro: string; // código do cadastro (G, E, D, F, N, T, L ou H)
  temDestinacao: boolean;
  anteriores: Leitura[]; // do mais novo ao mais velho
  contratos: ContratoPreco[];
  limites: Record<string, string>;
  tipoFornecedor: Record<string, string>; // id do fornecedor -> posto ou administradora
};
export type Entrada = {
  data: string; hora: string; odometro: string; combustivel: string; quantidade: string; preco: string; pagamento: string; fornecedor: string;
};
export type Item = { nivel: "ok" | "er" | "av" | "ne"; titulo: string; detalhe: string };

const ACEITA: Record<string, string[]> = { F: ["G", "E"], N: ["G", "N"], T: ["E", "N"], H: ["G", "E", "L"] };
// Mesma leitura do formulário: com vírgula é "1.234,56"; sem, é "1234.56".
const numero = (v: string) => Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v);
const br = (n: number, casas: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function conferir(e: Entrada, f: Fatos): Item[] {
  const km = /^\d{1,7}$/.test(e.odometro.trim()) ? Number(e.odometro) : NaN;
  const litros = numero(e.quantidade);
  const preco = numero(e.preco);
  const itens: Item[] = [];

  itens.push(
    f.temDestinacao
      ? { nivel: "ok", titulo: "Destinação ativa", detalhe: "" }
      : { nivel: "er", titulo: "Sem destinação ativa", detalhe: "Lance a destinação antes de abastecer." },
  );
  itens.push(
    !(km >= 0) || km > 999999
      ? { nivel: "er", titulo: "Hodômetro inválido", detalhe: "Informe o que o painel mostra, até 999.999 km." }
      : km < f.ultimaLeitura
        ? { nivel: "er", titulo: "Hodômetro não cresce", detalhe: `A última leitura é ${br(f.ultimaLeitura, 0)} km.` }
        : { nivel: "ok", titulo: "Hodômetro cresce", detalhe: `${br(km - f.ultimaLeitura, 0)} km desde a última leitura` },
  );
  itens.push(
    !(litros > 0)
      ? { nivel: "er", titulo: "Informe a quantidade", detalhe: "" }
      : f.capacidadeTanque !== null && litros > f.capacidadeTanque
        ? { nivel: "er", titulo: "Acima da capacidade do tanque", detalhe: `${br(litros, 1)} de ${f.capacidadeTanque} L` }
        : { nivel: "ok", titulo: "Cabe no tanque", detalhe: f.capacidadeTanque === null ? "Tanque não cadastrado" : `${br(litros, 1)} de ${f.capacidadeTanque} L` },
  );
  const aceitos = ACEITA[f.combustivelCadastro] ?? [f.combustivelCadastro];
  itens.push(
    aceitos.includes(e.combustivel)
      ? { nivel: "ok", titulo: "Combustível do cadastro", detalhe: "" }
      : { nivel: "er", titulo: "Combustível diferente do cadastro", detalhe: "Confira o combustível do veículo." },
  );
  const tipo = f.tipoFornecedor[e.fornecedor];
  const serve = tipo !== undefined && (e.pagamento === "2" ? tipo === "administradora" : e.pagamento === "3" || tipo === "posto");
  itens.push(
    serve
      ? { nivel: "ok", titulo: "Fornecedor serve para o pagamento", detalhe: "" }
      : { nivel: "er", titulo: "Fornecedor não serve para o pagamento", detalhe: "No cartão combustível é a administradora; nos demais, o posto." },
  );

  const rodou = km - f.ultimaLeitura;
  itens.push(
    rodou > 0 && litros > 0
      ? { nivel: "ne", titulo: `Consumo: ${br(rodou / litros, 1)} km/l`, detalhe: "Rodado desde a última leitura ÷ litros" }
      : { nivel: "ne", titulo: "Consumo", detalhe: "Depende do hodômetro e dos litros" },
  );

  if (/^\d{4}-\d{2}-\d{2}$/.test(e.data) && preco > 0 && litros > 0 && km >= 0) {
    const ocorrencias = calcularAlertas(
      { data: e.data, hora: e.hora || null, odometro: km, quantidade: String(litros), preco_unitario: preco.toFixed(2) },
      f.anteriores,
      precoDoContrato(f.contratos, e.fornecedor, e.data, e.combustivel),
      f.limites,
    );
    for (const codigo of ocorrencias) itens.push({ nivel: "av", titulo: ALERTAS[codigo], detalhe: "" });
  }
  return itens;
}

export const resumo = (itens: Item[]) => ({ travas: itens.filter((i) => i.nivel === "er").length, alertas: itens.filter((i) => i.nivel === "av").length });
