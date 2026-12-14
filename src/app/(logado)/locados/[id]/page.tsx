import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { exigirSessao } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { lancarLeitura, salvarLocacao } from "@/lib/frota/acoes-contratos";
import { br } from "@/lib/frota/comum";
import { franquia, kmNoMes } from "@/lib/frota/contratos";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Documentos } from "@/ui/Documentos";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { CamposLocacao } from "../CamposLocacao";

export const metadata: Metadata = { title: "Contrato de locação · FROTTA" };

export default async function Locacao({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirSessao();
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = (await clienteSessao())!;
  const [contrato, anexos, documentos] = await Promise.all([
    supabase.from("locacoes").select("*, veiculos(placa, marca, modelo, odometro, leituras(id, data, odometro))").eq("id", id).maybeSingle(),
    supabase.from("anexos").select("id").eq("dono_id", id),
    supabase.from("documentos").select("id").eq("dono_id", id),
  ]);
  if (contrato.error) throw new Error("Não foi possível carregar o contrato.");
  const c = contrato.data;
  if (!c) notFound();
  const v = c.veiculos as { placa: string | null; marca: string; modelo: string; odometro: number; leituras: { id: string; data: string; odometro: number }[] };
  const gestor = pessoa.papeis.includes("gestor_geral");
  const dia = hoje();
  const leituras = [...v.leituras].sort((a, b) => b.data.localeCompare(a.data));
  const historico = [id, ...leituras.map((l) => l.id), ...(anexos.data ?? []).map((a) => a.id), ...(documentos.data ?? []).map((d) => d.id)];

  return (
    <>
      <Cabecalho titulo={`Locação ${c.numero}`} texto={`${v.placa ?? "Sem placa"} · ${v.marca} ${v.modelo} · ${c.nome_locador}`}>
        <Link href="/locados" className={LINK_NORMAL}>
          Voltar
        </Link>
        <Link href={`/veiculos/${c.veiculo_id}`} className={LINK_NORMAL}>
          Ver veículo
        </Link>
      </Cabecalho>

      <Painel aria-labelledby="t-km" className="grid gap-4 p-5">
        <h2 id="t-km" className="text-lg">Km do mês</h2>
        <p>
          <Situacao {...franquia(kmNoMes(leituras, dia.slice(0, 7).replace("-", ""), v.odometro), c.franquia_km)} />
        </p>
        {gestor && (
          <div className="max-w-[420px]">
            <Formulario acao={lancarLeitura} botao="Registrar leitura" variante="normal" limpar>
              <input type="hidden" name="veiculo_id" value={c.veiculo_id} />
              <Campo rotulo="Dia da leitura" name="data" type="date" required max={dia} defaultValue={dia} />
              <Campo rotulo="Hodômetro (km)" name="odometro" required inputMode="numeric" maxLength={6} />
            </Formulario>
          </div>
        )}
        <ul className="grid gap-1 text-[13px] tabular-nums">
          {leituras.slice(0, 12).map((l) => (
            <li key={l.id}>
              {br(l.data)}: {l.odometro.toLocaleString("pt-BR")} km
            </li>
          ))}
        </ul>
      </Painel>

      {gestor && (
        <Painel aria-labelledby="t-dados" className="grid gap-4 p-5">
          <h2 id="t-dados" className="text-lg">Dados do contrato</h2>
          <Formulario acao={salvarLocacao} botao="Salvar mudanças" variante="normal">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="veiculo_id" value={c.veiculo_id} />
            <CamposLocacao l={c} />
          </Formulario>
        </Painel>
      )}
      <Anexos dono="locacao" donoId={id} podeEnviar={gestor} />
      <Documentos dono="locacao" donoId={id} podeGerar={gestor} />
      <Historico ids={historico} />
    </>
  );
}
