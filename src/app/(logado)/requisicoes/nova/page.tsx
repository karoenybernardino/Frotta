import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { emitirRequisicao } from "@/lib/requisicoes/acoes";
import { COMBUSTIVEIS } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Nova requisição · FROTTA" };

export default async function NovaRequisicao() {
  await exigirPapel("gestor_geral", "responsavel_transporte");
  const supabase = (await clienteSessao())!;
  const [veiculos, postos] = await Promise.all([
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
    supabase.from("fornecedores").select("id, nome").eq("tipo", "posto").eq("ativo", true).order("nome"),
  ]);
  if (veiculos.error || postos.error) throw new Error("Não foi possível carregar as listas.");

  return (
    <>
      <Cabecalho titulo="Nova requisição" texto="Escolha o veículo, o posto e o limite de litros. O sistema confere a cota, o combustível e o tanque.">
        <Link href="/requisicoes" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          Dados da requisição
        </h2>
        <Formulario acao={emitirRequisicao} botao="Emitir requisição" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Escolha rotulo="Veículo" name="veiculo" required>
              <option value="">Escolha</option>
              {veiculos.data.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Posto" name="fornecedor" required>
              <option value="">Escolha</option>
              {postos.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Combustível" name="combustivel" required>
              <option value="">Escolha</option>
              {Object.entries(COMBUSTIVEIS).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Limite de litros" name="litros" inputMode="decimal" required dica="O posto não pode passar disto." />
          </div>
        </Formulario>
      </Painel>
    </>
  );
}
