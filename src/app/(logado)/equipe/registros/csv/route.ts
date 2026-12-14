import { exigirEquipe } from "@/lib/acesso/sessao";
import { csv, esquemaFiltrosRegistros } from "@/lib/equipe/regras";
import { buscarRegistros } from "@/lib/equipe/registros";

export async function GET(req: Request) {
  await exigirEquipe();
  const filtros = esquemaFiltrosRegistros.parse(Object.fromEntries(new URL(req.url).searchParams));
  // shortcut: os 1.000 mais recentes (teto do PostgREST); acima disso, exportar em blocos.
  const resultado = await buscarRegistros(filtros, 0, 999);
  if (!resultado) return new Response("Não foi possível gerar o arquivo.", { status: 500 });
  const linhas = resultado.linhas.map((l) => [l.quando, l.quem, l.cliente, l.tipo, l.oQue]);
  return new Response(csv([["Quando", "Quem", "Cliente", "Tipo", "O que foi feito"], ...linhas]), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="registros-equipe.csv"' },
  });
}
