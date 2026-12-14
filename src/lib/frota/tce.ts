// Órgãos e unidades orçamentárias da API pública do TCE-CE (docs/decisoes/0005-api-tce.md).
const API = "https://api-dados-abertos.tce.ce.gov.br/sim";

export type OrgaoTce = { codigo_orgao: string; nome_orgao: string; codigo_tipo_unidade: string };
export type UnidadeTce = { codigo_orgao: string; codigo_unidade_orcamentaria: string; nome_unidade: string; tipo_administracao_unidade: string };
export type Estrutura = { codigo: string; nome: string; unidades: { codigo: string; nome: string; tipo_adm: "D" | "I" }[] }[];

const limpar = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 120);

/**
 * A lista do município traz Prefeitura e Câmara. Tipo "02" é o Legislativo, "99" a reserva
 * de contingência e o órgão "AA" é o próprio município.
 */
export function mapearEstrutura(orgaos: OrgaoTce[], unidades: UnidadeTce[], tipo: "P" | "C"): Estrutura {
  return orgaos
    .filter((o) => /^\d{2}$/.test(o.codigo_orgao) && o.codigo_tipo_unidade !== "99")
    .filter((o) => (o.codigo_tipo_unidade === "02") === (tipo === "C"))
    .map((o) => ({
      codigo: o.codigo_orgao,
      nome: limpar(o.nome_orgao),
      unidades: unidades
        .filter((u) => u.codigo_orgao === o.codigo_orgao && /^\d{1,4}$/.test(u.codigo_unidade_orcamentaria.trim()))
        .map((u) => ({
          codigo: u.codigo_unidade_orcamentaria.trim(),
          nome: limpar(u.nome_unidade),
          tipo_adm: u.tipo_administracao_unidade === "I" ? ("I" as const) : ("D" as const),
        }))
        .filter((u) => u.nome.length >= 2),
    }))
    .filter((o) => o.nome.length >= 2);
}

async function listar<T>(recurso: string, municipio: string, exercicio: number): Promise<T[]> {
  const todos: T[] = [];
  // Município grande tem poucas centenas de linhas; 10 páginas é teto de segurança.
  for (let pagina = 0; pagina < 10; pagina++) {
    const consulta = new URLSearchParams({
      codigo_municipio: municipio,
      exercicio_orcamento: `${exercicio}00`,
      $count: "1000",
      $start_index: String(pagina * 1000),
    });
    const resposta = await fetch(`${API}/${recurso}?${consulta}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!resposta.ok) throw new Error("API do TCE-CE indisponível");
    const { elements } = (await resposta.json()) as { elements: T[] };
    todos.push(...elements);
    if (elements.length < 1000) break;
  }
  return todos;
}

export async function buscarEstrutura(municipio: string, exercicio: number, tipo: "P" | "C") {
  const [orgaos, unidades] = await Promise.all([
    listar<OrgaoTce>("orgaos", municipio, exercicio),
    listar<UnidadeTce>("unidades_orcamentarias", municipio, exercicio),
  ]);
  return mapearEstrutura(orgaos, unidades, tipo);
}
