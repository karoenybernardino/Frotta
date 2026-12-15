import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { anterioresDoVeiculo, contratosComPreco, limitesDaEntidade } from "@/lib/abastecimento/dados";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { COMBUSTIVEIS, FINALIDADES } from "@/lib/sim/dominios";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Botao } from "@/ui/Botao";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";
import { FormularioAbastecimento } from "./FormularioAbastecimento";

export const metadata: Metadata = { title: "Lançar abastecimento · FROTTA" };

export default async function LancarAbastecimento({ searchParams }: { searchParams: Promise<{ veiculo?: string }> }) {
  await exigirPapel("gestor_geral");
  const { veiculo } = await searchParams;
  const supabase = (await clienteSessao())!;
  const voltar = (
    <Link href="/abastecimentos" className={LINK_NORMAL}>
      Cancelar
    </Link>
  );

  const id = /^[0-9a-f-]{36}$/.test(veiculo ?? "") ? veiculo! : null;
  const escolhido = id
    ? await supabase
        .from("veiculos_situacao")
        .select("id, placa, marca, modelo, combustivel, finalidade, uo_nome, orgao_nome, ultima_leitura")
        .eq("id", id)
        .maybeSingle()
    : null;

  if (!escolhido?.data) {
    const { data: veiculos } = await supabase.from("veiculos_situacao").select("id, placa, marca, modelo").not("uo_nome", "is", null).order("placa");
    return (
      <>
        <Cabecalho titulo="Lançar abastecimento" texto="As travas do TCE são conferidas enquanto você preenche. Primeiro, o veículo.">
          {voltar}
        </Cabecalho>
        <Painel className="p-5">
          <form className="flex flex-wrap items-end gap-3">
            <Escolha rotulo="Veículo com destinação ativa" name="veiculo" required>
              <option value="">Escolha</option>
              {(veiculos ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"} · {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
            <Botao type="submit" variante="principal" className="min-h-[42px]">
              Continuar
            </Botao>
          </form>
        </Painel>
      </>
    );
  }

  const v = escolhido.data;
  const [tanque, fornecedores, contratos, anteriores, limites] = await Promise.all([
    supabase.from("veiculos").select("capacidade_tanque, ano_modelo").eq("id", v.id).single(),
    supabase.from("fornecedores").select("id, nome, tipo").in("tipo", ["posto", "administradora"]).eq("ativo", true).order("nome"),
    contratosComPreco(supabase),
    anterioresDoVeiculo(supabase, v.id, "9999-12-31", 5),
    limitesDaEntidade(supabase),
  ]);
  if (tanque.error || fornecedores.error) throw new Error("Não foi possível carregar os dados do veículo.");
  const ultima = anteriores[0];
  const combustivelInicial = "GEDNL".includes(v.combustivel) ? v.combustivel : "G";

  return (
    <>
      <Cabecalho titulo="Lançar abastecimento" texto="As travas do TCE são conferidas enquanto você preenche.">
        {voltar}
      </Cabecalho>
      <Painel className="flex flex-wrap items-center gap-x-8 gap-y-2 p-5">
        <div>
          <p className="text-xs font-semibold text-muted">Veículo</p>
          <p className="text-lg font-semibold">{v.placa ?? "Sem placa"} · {v.marca} {v.modelo}, {tanque.data.ano_modelo}</p>
          <p className="text-[13px] text-muted">
            {v.orgao_nome}, {v.uo_nome}. {FINALIDADES[v.finalidade as keyof typeof FINALIDADES] ?? ""}. {COMBUSTIVEIS[v.combustivel as keyof typeof COMBUSTIVEIS]}
            {tanque.data.capacidade_tanque ? `, tanque de ${tanque.data.capacidade_tanque} L` : ""}
          </p>
        </div>
        <Link href="/abastecimentos/novo" className={`${LINK_NORMAL} ml-auto`}>
          Trocar
        </Link>
      </Painel>
      <FormularioAbastecimento
        veiculoId={v.id}
        hoje={hoje()}
        combustivelInicial={combustivelInicial}
        ultimaLeituraTexto={`Última leitura: ${v.ultima_leitura.toLocaleString("pt-BR")} km${ultima ? ` em ${br(ultima.data).slice(0, 5)}` : ""}. Digite o que o painel mostra, nunca uma estimativa.`}
        fornecedores={fornecedores.data}
        fatos={{
          ultimaLeitura: v.ultima_leitura,
          capacidadeTanque: tanque.data.capacidade_tanque,
          combustivelCadastro: v.combustivel,
          temDestinacao: v.uo_nome !== null,
          anteriores,
          contratos,
          limites,
          tipoFornecedor: Object.fromEntries(fornecedores.data.map((f) => [f.id, f.tipo])),
        }}
      />
    </>
  );
}
