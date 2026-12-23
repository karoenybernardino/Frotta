import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import type { Consumo, Veiculo } from "@/lib/frota/ao-vivo";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho } from "@/ui/Cabecalho";
import { AoVivo } from "./AoVivo";

export const metadata: Metadata = { title: "Frota ao vivo · FROTTA" };

export default async function FrotaAoVivo() {
  await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte");
  const supabase = (await clienteSessao())!;
  const [frota, consumo, postos, veiculos] = await Promise.all([
    supabase.rpc("frota_ao_vivo"),
    supabase.rpc("consumo_do_mes"),
    supabase.from("fornecedores").select("id, nome, latitude, longitude").eq("tipo", "posto").not("latitude", "is", null),
    supabase.from("veiculos_situacao").select("id, uo_nome").limit(1000),
  ]);
  if (frota.error || consumo.error || postos.error || veiculos.error) throw new Error("Não foi possível carregar a frota ao vivo.");
  return (
    <>
      <Cabecalho titulo="Frota ao vivo" texto="Onde está cada veículo em viagem agora. A posição vem do celular do motorista, só entre a saída e o retorno, e o aparelho mostra a ele que está enviando." />
      <AoVivo
        secretarias={Object.fromEntries((veiculos.data ?? []).map((v) => [v.id, v.uo_nome ?? "Sem secretaria"]))}
        inicial={(frota.data ?? []) as Veiculo[]}
        consumo={(consumo.data ?? []) as Consumo[]}
        postos={(postos.data ?? []).map((p) => ({ id: p.id, nome: p.nome, latitude: Number(p.latitude), longitude: Number(p.longitude) }))}
      />
    </>
  );
}
