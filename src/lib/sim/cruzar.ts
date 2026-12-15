// Regras entre tabelas do SIM (docs/tce-ce-sim-frota.md, "Campos por tabela").
// Uma passada por tabela, com mapas por RENAVAM: nada de laço dentro de laço.
import type { CodigoTabela, ErroSim, Registro } from "./tipos.ts";

export type Lote = Partial<Record<CodigoTabela, Registro[]>>;

/** O que já foi enviado em meses anteriores. `contratos990` e `termos991` são RENAVAMs. */
export type Estado = {
  veiculos: { renavam: string; vinculacao: "P" | "L" | "C"; situacao: string }[];
  destinacoes: {
    exercicio: string;
    orgao: string;
    unidade: string;
    data_inclusao: string;
    renavam: string;
    finalidade: string;
    data_baixa?: string;
  }[];
  ultimoOdometro: Record<string, { data: string; odometro: string }>;
  trocasDePainel: { renavam: string; data: string }[];
  contratos990: string[];
  termos991: string[];
};

type Linha = { tabela: CodigoTabela; linha: number; r: Registro };
type Contexto = { lote: Lote; estado: Estado; erros: ErroSim[] };

const v = (r: Registro, campo: string) => (r[campo] ?? "").trim();
const linhas = (lote: Lote, tabela: CodigoTabela): Linha[] =>
  (lote[tabela] ?? []).map((r, i) => ({ tabela, linha: i + 1, r }));

function erro(c: Contexto, l: Linha, codigo: string, campo: string | undefined, mensagem: string) {
  c.erros.push({ codigo, tabela: l.tabela, linha: l.linha, ...(campo ? { campo } : {}), mensagem: `Tabela ${l.tabela}, linha ${l.linha}: ${mensagem}` });
}

/** Chave da destinação: campos 3 a 7 de 992 a 995. */
const chaveDestinacao = (r: Partial<Registro>) =>
  [r.exercicio, r.orgao, r.unidade, r.data_inclusao, r.renavam].map((x) => (x ?? "").trim()).join("|");

/** Para achar repetidos que só diferem em espaço, caixa ou zero à esquerda. */
const normalizar = (s: string) => s.trim().toUpperCase().replace(/^0+(?=\d)/, "");

/** Valor decimal em inteiro escalado; null se o formato não fecha (formatar/conferir já acusam). */
function escalar(valor: string, casas: 2 | 3): bigint | null {
  const formato = casas === 2 ? /^\d+\.\d{2}$/ : /^\d+\.\d{3}$/;
  return formato.test(valor) ? BigInt(valor.replace(".", "")) : null;
}

function agrupar(itens: Linha[], chave: (l: Linha) => string): Map<string, Linha[]> {
  const mapa = new Map<string, Linha[]>();
  for (const l of itens) {
    const k = chave(l);
    const grupo = mapa.get(k);
    if (grupo) grupo.push(l);
    else mapa.set(k, [l]);
  }
  return mapa;
}

function veiculos(c: Contexto) {
  const cadastro = linhas(c.lote, "989");
  const doEstado = new Map(c.estado.veiculos.map((x) => [x.renavam, x]));
  const doLote = new Map<string, Linha>();
  for (const l of cadastro) {
    const renavam = v(l.r, "renavam");
    const anterior = doLote.get(renavam);
    if (anterior) erro(c, l, "VEICULO_REPETIDO", "renavam", `veículo ${renavam} já está na linha ${anterior.linha}. Cada veículo é cadastrado uma vez.`);
    else if (doEstado.has(renavam)) erro(c, l, "VEICULO_REPETIDO", "renavam", `veículo ${renavam} já foi enviado antes. Para ele voltar, mande só nova destinação (992).`);
    if (!anterior) doLote.set(renavam, l);
  }
  const vinculacao = (renavam: string) => (doLote.get(renavam) ? v(doLote.get(renavam)!.r, "vinculacao") : doEstado.get(renavam)?.vinculacao);
  return { cadastro, doLote, existe: (renavam: string) => doLote.has(renavam) || doEstado.has(renavam), vinculacao };
}

function veiculoInexistente(c: Contexto, existe: (renavam: string) => boolean) {
  for (const tabela of ["990", "991", "992", "993", "994", "995"] as const) {
    for (const l of linhas(c.lote, tabela)) {
      const renavam = v(l.r, "renavam");
      if (!existe(renavam)) erro(c, l, "VEICULO_INEXISTENTE", "renavam", `veículo ${renavam} não está cadastrado (989). Cadastre o veículo antes.`);
    }
  }
}

function chaveRepetida(c: Contexto, tabela: "994" | "995", campos: string[], descricao: string) {
  const vistos = new Map<string, number>();
  for (const l of linhas(c.lote, tabela)) {
    const k = campos.map((campo) => normalizar(v(l.r, campo))).join("|");
    const primeira = vistos.get(k);
    if (primeira) erro(c, l, "CHAVE_REPETIDA", undefined, `${descricao} repetido nas linhas ${primeira} e ${l.linha}.`);
    else vistos.set(k, l.linha);
  }
}

function semDestinacao(c: Contexto) {
  const inclusao = new Map<string, string>();
  const baixaEstado = new Map<string, string>();
  for (const d of c.estado.destinacoes) {
    const k = chaveDestinacao(d);
    inclusao.set(k, d.data_inclusao.trim());
    if (d.data_baixa) baixaEstado.set(k, d.data_baixa.trim());
  }
  for (const l of linhas(c.lote, "992")) inclusao.set(chaveDestinacao(l.r), v(l.r, "data_inclusao"));
  const baixaLote = new Map<string, string>();
  for (const l of linhas(c.lote, "993")) {
    const k = chaveDestinacao(l.r);
    const data = v(l.r, "data_baixa");
    if (!baixaLote.has(k) || data < baixaLote.get(k)!) baixaLote.set(k, data);
  }

  const conferir = (tabela: "993" | "994" | "995", campoData: string, consideraBaixaDoLote: boolean) => {
    for (const l of linhas(c.lote, tabela)) {
      const k = chaveDestinacao(l.r);
      const data = v(l.r, campoData);
      const desde = inclusao.get(k);
      const baixas = [baixaEstado.get(k), consideraBaixaDoLote ? baixaLote.get(k) : undefined];
      const baixadaAntes = baixas.some((b) => b !== undefined && b < data);
      if (desde === undefined || desde > data || baixadaAntes) {
        erro(c, l, "SEM_DESTINACAO", undefined, `veículo ${v(l.r, "renavam")} sem destinação (992) válida em ${data} com o mesmo exercício, órgão, unidade e data de inclusão.`);
      }
    }
  };
  conferir("993", "data_baixa", false);
  conferir("994", "data_abastecimento", true);
  conferir("995", "data_os", true);
}

function cadastro989(c: Contexto, cadastro: Linha[]) {
  const destinacoes = agrupar(linhas(c.lote, "992"), (l) => v(l.r, "renavam"));
  const contratos = new Set([...linhas(c.lote, "990").map((l) => v(l.r, "renavam")), ...c.estado.contratos990]);
  const termos = new Set([...linhas(c.lote, "991").map((l) => v(l.r, "renavam")), ...c.estado.termos991]);
  const FINALIDADES: Record<string, string> = { "1": "01234567", "3": "8", "4": "9" };

  for (const l of cadastro) {
    const renavam = v(l.r, "renavam");
    const situacao = v(l.r, "situacao");
    const vinculacao = v(l.r, "vinculacao");
    const dests = destinacoes.get(renavam) ?? [];

    if (["1", "3", "4"].includes(situacao) && dests.length === 0) {
      erro(c, l, "DESTINACAO_OBRIGATORIA", "situacao", `veículo ${renavam} em uso, ocioso ou sucata precisa de destinação (992) no mesmo envio.`);
    }
    if (situacao === "2" && dests.length > 0) {
      erro(c, l, "DESTINACAO_OBRIGATORIA", "situacao", `veículo ${renavam} cedido para terceiros não leva destinação (992).`);
    }
    const aceitas = FINALIDADES[situacao];
    for (const d of aceitas ? dests : []) {
      if (!aceitas!.includes(v(d.r, "finalidade"))) {
        erro(c, d, "FINALIDADE", "finalidade", `finalidade não combina com a situação ${situacao} do veículo ${renavam} (em uso: 0 a 7; ocioso: 8; sucata: 9).`);
      }
    }
    if (vinculacao === "L" && !contratos.has(renavam)) {
      erro(c, l, "LOCADO_SEM_990", "vinculacao", `veículo locado ${renavam} precisa do contrato de locação (990).`);
    }
    if (vinculacao === "C" && !termos.has(renavam)) {
      erro(c, l, "CEDIDO_SEM_991", "vinculacao", `veículo cedido ${renavam} precisa do termo de cessão (991).`);
    }
    const tombo = v(l.r, "tombo");
    if (vinculacao === "P" && tombo.length !== 20) {
      erro(c, l, "TOMBO", "tombo", `veículo próprio ${renavam} precisa do número de tombo com 20 posições.`);
    }
    if ((vinculacao === "L" || vinculacao === "C") && tombo !== "") {
      erro(c, l, "TOMBO", "tombo", `veículo locado ou cedido ${renavam} fica sem número de tombo.`);
    }
  }
}

function baixas993(c: Contexto, vinculacao: (renavam: string) => string | undefined) {
  const PEDE: Record<string, string> = { "1": "L", "4": "C", "5": "P", "6": "P" };
  const novaMaisRecente = new Map<string, string>();
  for (const l of linhas(c.lote, "992")) {
    const renavam = v(l.r, "renavam");
    const data = v(l.r, "data_inclusao");
    if ((novaMaisRecente.get(renavam) ?? "") < data) novaMaisRecente.set(renavam, data);
  }
  for (const l of linhas(c.lote, "993")) {
    const renavam = v(l.r, "renavam");
    const motivo = v(l.r, "motivo");
    const vinc = vinculacao(renavam);
    const pede = PEDE[motivo];
    if (pede && vinc && vinc !== pede) {
      erro(c, l, "MOTIVO_VINCULACAO", "motivo", `motivo ${motivo} não serve para veículo com vinculação ${vinc}.`);
    }
    if ((motivo === "2" || motivo === "3") && (novaMaisRecente.get(renavam) ?? "") < v(l.r, "data_baixa")) {
      erro(c, l, "BAIXA_SEM_NOVA", "motivo", `mudança de unidade ou finalidade do veículo ${renavam} precisa de nova destinação (992) na data da baixa ou depois.`);
    }
  }
}

function empenhoPosterior(c: Contexto) {
  for (const l of linhas(c.lote, "995")) {
    if (v(l.r, "data_empenho") > v(l.r, "data_os")) {
      erro(c, l, "EMPENHO_POSTERIOR", "data_empenho", "a nota de empenho tem data depois da ordem de serviço. O empenho vem antes.");
    }
  }
}

function odometroMenor(c: Contexto) {
  const trocas = new Map<string, string[]>();
  for (const t of c.estado.trocasDePainel) trocas.set(t.renavam, [...(trocas.get(t.renavam) ?? []), t.data]);

  for (const [renavam, grupo] of agrupar(linhas(c.lote, "994"), (l) => v(l.r, "renavam"))) {
    const ordem = grupo
      .map((l) => ({ l, data: v(l.r, "data_abastecimento"), odo: Number(v(l.r, "odometro")) }))
      .sort((a, b) => (a.data === b.data ? a.odo - b.odo : a.data < b.data ? -1 : 1));
    const ultimo = c.estado.ultimoOdometro[renavam];
    let anterior = ultimo ? { data: ultimo.data, odo: Number(ultimo.odometro) } : null;
    const trocasDoVeiculo = trocas.get(renavam) ?? [];

    for (const atual of ordem) {
      if (anterior && trocasDoVeiculo.some((t) => anterior!.data < t && t <= atual.data)) anterior = null;
      if (anterior && atual.odo < anterior.odo) {
        erro(c, atual.l, "ODOMETRO_MENOR", "odometro", `hodômetro do veículo ${renavam} em ${atual.data} é menor que o de ${anterior.data}. Confira o mostrador ou registre a troca de painel.`);
        continue;
      }
      anterior = { data: atual.data, odo: atual.odo };
    }
  }
}

/** Quantidade (3 casas) × preço (2 casas) contra o total (2 casas), com a folga do preço de 3 casas. */
export function totalConfere(quantidade: string, preco: string, total: string): boolean {
  const q = escalar(quantidade, 3);
  const p = escalar(preco, 2);
  const t = escalar(total, 2);
  if (q === null || p === null || t === null) return true; // formato é assunto de formatar/conferir
  // Tudo em milionésimos: q×p = Q·P·10; total = T·10⁴; folga = q×0,005 + 0,01 = Q·5 + 10⁴.
  const diferenca = q * p * 10n - t * 10000n;
  return (diferenca < 0n ? -diferenca : diferenca) <= q * 5n + 10000n;
}

/** Total de 2 casas = quantidade × preço, arredondado para cima na metade (como a nota do posto). */
export function calcularTotal(quantidade: string, preco: string): string | null {
  const q = escalar(quantidade, 3);
  const p = escalar(preco, 2);
  if (q === null || p === null) return null;
  const centavos = (q * p + 500n) / 1000n;
  const texto = centavos.toString().padStart(3, "0");
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`;
}

function total(c: Contexto) {
  for (const l of linhas(c.lote, "994")) {
    if (!totalConfere(v(l.r, "quantidade"), v(l.r, "preco_unitario"), v(l.r, "valor_total"))) {
      erro(c, l, "TOTAL", "valor_total", "valor total não bate com quantidade × preço unitário. Confira a nota.");
    }
  }
}

export function cruzar(lote: Lote, estado: Estado): ErroSim[] {
  const c: Contexto = { lote, estado, erros: [] };
  const frota = veiculos(c);
  veiculoInexistente(c, frota.existe);
  chaveRepetida(c, "994", ["renavam", "data_abastecimento", "odometro"], "abastecimento com mesmo veículo, dia e hodômetro");
  chaveRepetida(c, "995", ["renavam", "numero_os"], "ordem de serviço com mesmo veículo e número");
  semDestinacao(c);
  cadastro989(c, frota.cadastro);
  baixas993(c, frota.vinculacao);
  empenhoPosterior(c);
  odometroMenor(c);
  total(c);
  return c.erros;
}
