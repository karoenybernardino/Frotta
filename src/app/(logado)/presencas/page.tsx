import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { clienteSessao } from "@/lib/supabase/servidor";
import { diaHoraLocal } from "@/lib/uso/uso";
import { Cabecalho } from "@/ui/Cabecalho";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Presenças no posto · FROTTA" };

const SITUACAO = { dentro: "No posto", fora: "Longe do posto", sem_posicao: "Sem posição" } as const;

type Linha = { id: string; fornecedor_id: string; condutor_id: string; situacao: keyof typeof SITUACAO; distancia_m: number | null; registrada_em: string };

export default async function Presencas() {
  await exigirPapel("gestor_geral", "controle_interno");
  const supabase = (await clienteSessao())!;
  const { data, error } = await supabase
    .from("presencas_posto")
    .select("id, fornecedor_id, condutor_id, situacao, distancia_m, registrada_em")
    .order("registrada_em", { ascending: false })
    .limit(100);
  if (error) throw new Error("Não foi possível carregar as presenças.");
  const linhas = (data ?? []) as Linha[];
  const [postos, motoristas] = await Promise.all([
    supabase.from("fornecedores").select("id, nome").in("id", [...new Set(linhas.map((l) => l.fornecedor_id))]),
    supabase.from("condutores").select("id, nome").in("id", [...new Set(linhas.map((l) => l.condutor_id))]),
  ]);
  const nomes = (r: { data: { id: string; nome: string }[] | null }) => new Map((r.data ?? []).map((x) => [x.id, x.nome]));
  const posto = nomes(postos);
  const motorista = nomes(motoristas);

  return (
    <>
      <Cabecalho titulo="Presenças no posto" texto="Onde o motorista disse estar ao abastecer. Longe do posto e sem posição pedem conferência; o sistema não bloqueia, quem decide é a pessoa." />
      <Painel aria-labelledby="p-lista">
        <h2 id="p-lista" className="border-b border-border p-4 text-lg">
          Últimas 100
        </h2>
        {linhas.length === 0 ? (
          <p className="p-5 text-muted">Nenhuma presença registrada ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {linhas.map((l) => (
              <li key={l.id} className="grid gap-1 p-4">
                <span className="font-semibold">
                  {SITUACAO[l.situacao]}
                  {l.distancia_m === null ? "" : `, a ${l.distancia_m} m`}
                </span>
                <span>
                  {motorista.get(l.condutor_id) ?? "Motorista"}, {posto.get(l.fornecedor_id) ?? "posto"}, {diaHoraLocal(l.registrada_em)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </>
  );
}
