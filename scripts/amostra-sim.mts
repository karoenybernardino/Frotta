// Gera em amostra/ um pacote FICTÍCIO do SIM (5 veículos, 20 abastecimentos) para testar no PGI.
// Uso: node scripts/amostra-sim.mts <municipio> <P|C> <unidade>     ex.: node scripts/amostra-sim.mts 162 P AAAAA
// Nenhum dado é real: CPFs e CNPJs são inventados, só com o dígito verificador certo.
import { mkdirSync, writeFileSync } from "node:fs";
import { arredondar } from "../src/lib/sim/formatar.ts";
import { LAYOUT_2026 } from "../src/lib/sim/layout-2026.ts";
import { montarPacote, type Entrega } from "../src/lib/sim/pacote.ts";
import type { Registro } from "../src/lib/sim/tipos.ts";

const [municipio = "", tipo = "", unidade = ""] = process.argv.slice(2);
if (!/^\d{3}$/.test(municipio) || (tipo !== "P" && tipo !== "C") || !unidade) {
  console.error("Uso: node scripts/amostra-sim.mts <municipio 3 dígitos> <P|C> <unidade>");
  process.exit(1);
}

function digito(base: string, pesos: number[]): string {
  const soma = [...base].reduce((s, d, i) => s + Number(d) * pesos[i]!, 0);
  const resto = soma % 11;
  return String(resto < 2 ? 0 : 11 - resto);
}
function cpf(base9: string): string {
  const d1 = digito(base9, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return base9 + d1 + digito(base9 + d1, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
}
function cnpj(base12: string): string {
  const d1 = digito(base12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return base12 + d1 + digito(base12 + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
}

const ANO_MES = "202601";
const base = { codigo_municipio: municipio, referencia: ANO_MES };
const destino = { exercicio: "202600", orgao: "01", unidade: "0101", data_inclusao: "20260102" };
const posto = { tipo_doc_fornecedor: "1", doc_fornecedor: cnpj("112223330001"), nome_fornecedor: "Posto Ficticio Ltda" };
const servidor = { cpf_responsavel: cpf("123456789"), nome_responsavel: "Servidor Ficticio" };

const veiculos: Registro[] = [];
const destinacoes: Registro[] = [];
const abastecimentos: Registro[] = [];

for (let i = 0; i < 5; i++) {
  const renavam = `0000000000${i + 1}`.slice(-11);
  const odometroInicial = 10000 * (i + 1);
  veiculos.push({
    ...base,
    tipo_documento: "989",
    renavam,
    placa: `TST${i}A0${i}`,
    chassi: `9BWTESTE00000000${i}`,
    tipo_doc_proprietario: "1",
    doc_proprietario: cnpj(`0700000${i}0001`.slice(0, 12)),
    nome_proprietario: "Municipio Ficticio",
    cidade_emplacamento: "Cidade Ficticia",
    uf_emplacamento: "CE",
    ano_fabricacao: "2022",
    ano_modelo: "2022",
    marca: "Marca Teste",
    modelo_versao: "Modelo Teste",
    cor: "Branca",
    tipo_combustivel: "F",
    tipo_veiculo: "A",
    vinculacao: "P",
    tombo: `${i + 1}`.padStart(20, "0"),
    situacao: "1",
    odometro: String(odometroInicial),
  });
  destinacoes.push({ ...base, ...destino, tipo_documento: "992", renavam, odometro: String(odometroInicial), finalidade: "3" });

  for (let k = 0; k < 4; k++) {
    const quantidade = `${30 + k * 5}.${String(100 * i + k).padStart(3, "0")}`;
    const preco = "6.59";
    // quantidade (3 casas) × preço (2 casas) = 5 casas; arredonda para centavos.
    const bruto = (BigInt(quantidade.replace(".", "")) * BigInt(preco.replace(".", ""))).toString().padStart(6, "0");
    abastecimentos.push({
      ...base,
      ...destino,
      ...posto,
      ...servidor,
      tipo_documento: "994",
      renavam,
      data_abastecimento: `202601${String(5 + k * 7).padStart(2, "0")}`,
      odometro: String(odometroInicial + 300 * (k + 1)),
      combustivel: "G",
      unidade_medida: "1",
      quantidade,
      preco_unitario: preco,
      valor_total: arredondar(`${bruto.slice(0, -5)}.${bruto.slice(-5)}`, 2),
      tipo_pagamento: "1",
    });
  }
}

const lote = { "989": veiculos, "992": destinacoes, "994": abastecimentos };
const estado = { veiculos: [], destinacoes: [], ultimoOdometro: {}, trocasDePainel: [], contratos990: [], termos991: [] };

mkdirSync("amostra", { recursive: true });
let totalErros = 0;
for (const modo of ["contabilidade", "remessa"] as const) {
  const entrega: Entrega = { modo, municipio, tipo, unidade };
  const pacote = montarPacote({ lote, estado, anoMes: ANO_MES, layout: LAYOUT_2026, entrega });
  totalErros += pacote.erros.length;
  for (const e of pacote.erros) console.error(`[${e.codigo}] ${e.mensagem}`);
  if (pacote.zip.length) writeFileSync(`amostra/${pacote.nome}`, pacote.zip);
  console.log(`${modo}: amostra/${pacote.nome} (${pacote.resumo.map((r) => `${r.tabela}: ${r.registros}`).join(", ")})`);
}
console.log(`${totalErros} erros`);
process.exit(totalErros ? 1 : 0);
