import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { br } from "@/lib/frota/comum";
import { encerrarSinistro, orcarSinistro } from "@/lib/ocorrencias/acoes";
import { codigoSinistro, inservivel, TIPOS_SINISTRO } from "@/lib/ocorrencias/ocorrencias";
import { decimal2 } from "@/lib/painel/painel";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Anexos } from "@/ui/Anexos";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { Situacao } from "@/ui/Situacao";
import { Tabela } from "@/ui/Tabela";

export const metadata: Metadata = { title: "Ficha do sinistro · FROTTA" };

export default async function Sinistro({ params }: { params: Promise<{ id: string }> }) {
  const pessoa = await exigirPapel("gestor_geral", "controle_interno", "responsavel_transporte", "administrador");
  const { id } = await params;
  const supabase = (await clienteSessao())!;
  const { data: s, error } = await supabase
    .from("sinistros")
    .select("*, condutores(nome), veiculos(placa, modelo, valor_mercado), sinistro_orcamentos(id, oficina, valor, data)")
    .eq("id", id)
    .maybeSingle();
  if (error || !s) notFound();
  const veiculo = s.veiculos as unknown as { placa: string | null; modelo: string; valor_mercado: number | null } | null;
  const orcamentos = s.sinistro_orcamentos as unknown as { id: string; oficina: string; valor: number; data: string }[];
  const gestor = pessoa.papeis.includes("gestor_geral");
  const menor = orcamentos.length ? Math.min(...orcamentos.map((o) => Number(o.valor))) : null;
  const dados: [string, string][] = [
    ["Veículo", veiculo?.placa ?? veiculo?.modelo ?? ""],
    ["O que foi", TIPOS_SINISTRO[s.tipo as keyof typeof TIPOS_SINISTRO]],
    ["Quando e onde", `${br(s.data)}, ${s.local}`],
    ["Condutor", (s.condutores as unknown as { nome: string } | null)?.nome ?? "Sem condutor"],
    ["Testemunhas", s.testemunhas || "Nenhuma"],
    ["Boletim de ocorrência", s.boletim],
    ["Seguro", s.seguro_acionado ? "Acionado" : "Não acionado"],
    ["Situação", s.encerrado_em ? `Reparo liberado em ${br(s.encerrado_em)}` : "Aberto"],
    ["O que aconteceu", s.descricao],
  ];

  return (
    <>
      <Cabecalho titulo={codigoSinistro(s)} texto="Ficha do sinistro, orçamentos e documentos.">
        <Link href="/sinistros" className={LINK_NORMAL}>
          Ver sinistros
        </Link>
      </Cabecalho>
      {inservivel(menor, veiculo?.valor_mercado ? Number(veiculo.valor_mercado) : null, s.seguro_acionado) && (
        <p>
          <Situacao nivel="erro" texto="O menor orçamento passa de 40% do valor de mercado: avalie a baixa." />
        </p>
      )}
      <Painel aria-label="Dados do sinistro" className="p-5">
        <dl className="grid gap-3 min-[700px]:grid-cols-2">
          {dados.map(([t, v]) => (
            <div key={t}>
              <dt className="text-xs font-semibold text-muted">{t}</dt>
              <dd className="break-words">{v}</dd>
            </div>
          ))}
        </dl>
      </Painel>
      <Tabela
        titulo="Orçamentos"
        colunas={["Oficina", "Valor", "Data"]}
        vazio="Nenhum orçamento ainda."
        linhas={orcamentos.map((o) => ({ id: o.id, celulas: [o.oficina, `R$ ${decimal2(o.valor)}`, br(o.data)] }))}
      />
      {gestor && !s.encerrado_em && orcamentos.length < 3 && (
        <Painel aria-labelledby="t-orc" className="grid gap-4 p-5">
          <h2 id="t-orc" className="text-lg">
            Novo orçamento
          </h2>
          <Formulario acao={orcarSinistro} botao="Registrar orçamento" limpar>
            <input type="hidden" name="id" value={s.id} />
            <div className="grid gap-4 min-[700px]:grid-cols-3">
              <Campo rotulo="Oficina" name="oficina" required maxLength={60} />
              <Campo rotulo="Valor (R$)" name="valor" inputMode="decimal" required />
              <Campo rotulo="Data" name="data" type="date" min={s.data} max={hoje()} required />
            </div>
          </Formulario>
        </Painel>
      )}
      {gestor && !s.encerrado_em && orcamentos.length === 3 && (
        <Painel aria-labelledby="t-fim" className="grid gap-4 p-5">
          <h2 id="t-fim" className="text-lg">
            Reparo
          </h2>
          <Formulario acao={encerrarSinistro} botao="Liberar o reparo">
            <input type="hidden" name="id" value={s.id} />
          </Formulario>
        </Painel>
      )}
      <Anexos dono="sinistro" donoId={s.id} podeEnviar={gestor} />
    </>
  );
}
