import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { registrarEstrada } from "@/lib/estrada/acoes";
import { FORMAS_ESTRADA } from "@/lib/estrada/estrada";
import { br } from "@/lib/frota/comum";
import { COMBUSTIVEIS_994 } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { EnvioArquivo } from "@/ui/EnvioArquivo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";

export const metadata: Metadata = { title: "Abasteci na estrada · FROTTA" };

const SITUACOES = { pendente: ["aviso", "Esperando o gestor"], lancado: ["ok", "Lançado"], recusado: ["erro", "Recusado"] } as const;

type Meu = { id: string; veiculo: string; data: string; quantidade: number; valor_total: number; posto_nome: string; situacao: keyof typeof SITUACOES; motivo_recusa: string | null };

export default async function Abastecer() {
  await exigirPapel("motorista");
  const supabase = (await clienteSessao())!;
  const [veiculos, meus] = await Promise.all([supabase.rpc("veiculos_para_estrada"), supabase.rpc("minhas_estradas")]);
  if (veiculos.error || meus.error) throw new Error("Não foi possível carregar os abastecimentos.");
  const lista = (veiculos.data ?? []) as { id: string; veiculo: string }[];
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Abasteci na estrada" texto="Para quando abastecer sem o QR. O gestor confere o comprovante antes de lançar.">
        <Link href="/m" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      {lista.length === 0 ? (
        <p className="text-muted">Você não está com nenhum veículo. Registre a saída na garagem.</p>
      ) : (
        <Painel aria-labelledby="e-novo" className="grid gap-4 p-5">
          <h2 id="e-novo" className="text-lg">
            Registrar
          </h2>
          <Formulario acao={registrarEstrada} botao="Enviar ao gestor" limpar>
            <div className="grid gap-4 min-[700px]:grid-cols-2">
              <Escolha rotulo="Veículo" name="veiculo_id" required>
                {lista.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.veiculo}
                  </option>
                ))}
              </Escolha>
              <Escolha rotulo="Como pagou" name="tipo_pagamento" required>
                <option value="">Escolha</option>
                {Object.entries(FORMAS_ESTRADA).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Nome do posto" name="posto" required maxLength={60} />
              <Escolha rotulo="Combustível" name="combustivel" required>
                <option value="">Escolha</option>
                {Object.entries(COMBUSTIVEIS_994).map(([k, r]) => (
                  <option key={k} value={k}>
                    {r}
                  </option>
                ))}
              </Escolha>
              <Campo rotulo="Data" name="data" type="date" defaultValue={dia} max={dia} required />
              <Campo rotulo="Hora" name="hora" type="time" required />
              <Campo rotulo="Hodômetro (km)" name="odometro" inputMode="numeric" required />
              <Campo rotulo="Litros" name="quantidade" inputMode="decimal" required />
              <Campo rotulo="Preço por litro (R$)" name="preco_unitario" inputMode="decimal" required />
              <Campo rotulo="Total da nota (R$)" name="valor_total" inputMode="decimal" />
            </div>
          </Formulario>
        </Painel>
      )}
      <Painel aria-labelledby="e-meus">
        <h2 id="e-meus" className="border-b border-border p-4 text-lg">
          Meus registros
        </h2>
        {(meus.data as Meu[]).length === 0 ? (
          <p className="p-5 text-muted">Nenhum ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(meus.data as Meu[]).map((e) => (
              <li key={e.id} className="grid gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {br(e.data)}, {e.posto_nome}
                  </span>
                  <Situacao nivel={SITUACOES[e.situacao][0]} texto={SITUACOES[e.situacao][1]} />
                </div>
                <span className="text-[13px] text-muted">
                  {e.veiculo}. {Number(e.quantidade).toLocaleString("pt-BR")} L, {Number(e.valor_total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.
                </span>
                {e.motivo_recusa && <span className="text-[13px]">Motivo: {e.motivo_recusa}</span>}
                {e.situacao === "pendente" && <EnvioArquivo rotulo="Foto do comprovante" dono="abastecimento_estrada" donoId={e.id} categoria="comprovante" />}
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </>
  );
}
