import { exigirPapel } from "@/lib/acesso/sessao";
import { modeloCsv } from "@/lib/frota/planilha";

export async function GET() {
  await exigirPapel("gestor_geral");
  return new Response(modeloCsv(), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="modelo-frota.csv"' },
  });
}
