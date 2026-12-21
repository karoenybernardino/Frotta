import { strToU8, zipSync } from "fflate";
import { exigirSessao } from "@/lib/acesso/sessao";
import { dataHora } from "@/lib/auditoria/auditoria";
import { carregarTimbrado } from "@/lib/documentos/emitir";
import { gerarPdf } from "@/lib/documentos/pdf";
import { hoje } from "@/lib/entidade/regras";
import { csv } from "@/lib/relatorios/csv";
import { clienteSessao } from "@/lib/supabase/servidor";

const celula = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

// POST: gerar a exportação grava na trilha, então não pode sair de um link.
export async function POST(pedido: Request) {
  const pessoa = await exigirSessao();
  if (!pessoa.entidadeId || !pessoa.papeis.includes("administrador")) return new Response("Sem permissão.", { status: 403 });
  const f = await pedido.formData();
  const quem = String(f.get("quem") ?? "").trim().slice(0, 80);
  const cargo = String(f.get("cargo") ?? "").trim().slice(0, 80);
  if (quem.length < 5 || cargo.length < 3 || f.get("ciente") !== "on") return new Response("Preencha quem recebe, o cargo e marque a ciência.", { status: 400 });

  const timbrado = await carregarTimbrado(pessoa.entidadeId);
  const { data, error } = await (await clienteSessao())!.rpc("exportar_dados");
  if (error || !timbrado) return new Response("Não foi possível gerar a exportação.", { status: 500 });
  const tabelas = data as { tabela: string; dados: Record<string, unknown>[] | null }[];

  const arquivos: Record<string, Uint8Array> = {};
  for (const { tabela, dados } of tabelas) {
    const linhas = dados ?? [];
    arquivos[`json/${tabela}.json`] = strToU8(JSON.stringify(linhas, null, 1));
    if (!linhas.length) continue;
    const colunas = Object.keys(linhas[0]!);
    arquivos[`csv/${tabela}.csv`] = strToU8(csv([colunas, ...linhas.map((l) => colunas.map((c) => celula(l[c])))]));
  }
  arquivos["termo-de-entrega.pdf"] = await gerarPdf({
    timbrado,
    titulo: "Termo de entrega de dados",
    paragrafos: [
      `Entrego a ${quem}, ${cargo}, a cópia dos dados da entidade registrados no FROTTA, em CSV e JSON.`,
      "O arquivo contém dados pessoais. Quem recebe responde pela guarda e pelo uso, conforme a Lei 13.709/2018.",
      "Os anexos aparecem pela lista (nome e código SHA-256); os arquivos em si não vão neste pacote.",
    ],
    tabela: { cabecalho: ["Tabela", "Linhas"], numericas: [1], linhas: tabelas.map((t) => [t.tabela, String(t.dados?.length ?? 0)]) },
    emitidoEm: dataHora(new Date().toISOString()),
  });

  return new Response(zipSync(arquivos) as BodyInit, {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="frotta-dados-${hoje()}.zip"` },
  });
}
