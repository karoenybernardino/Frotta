import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { enviarPedidoServico } from "@/lib/requisicoes/acoes";
import { URGENCIAS } from "@/lib/requisicoes/requisicoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Novo pedido de serviço · FROTTA" };

export default async function NovoPedidoServico() {
  await exigirPapel("gestor_geral", "responsavel_transporte");
  const supabase = (await clienteSessao())!;
  const [veiculos, oficinas] = await Promise.all([
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
    supabase.from("fornecedores").select("id, nome").eq("tipo", "oficina").eq("ativo", true).order("nome"),
  ]);
  if (veiculos.error || oficinas.error) throw new Error("Não foi possível carregar as listas.");

  return (
    <>
      <Cabecalho titulo="Novo pedido de serviço" texto="Descreva o problema e marque de 1 a 5 oficinas para orçar.">
        <Link href="/manutencao/pedidos" className={LINK_NORMAL}>
          Voltar
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          O que precisa
        </h2>
        <Formulario acao={enviarPedidoServico} botao="Enviar às oficinas" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Escolha rotulo="Veículo" name="veiculo" required>
              <option value="">Escolha</option>
              {veiculos.data.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Urgência" name="urgencia" defaultValue="normal">
              {Object.entries(URGENCIAS).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
          </div>
          <Campo rotulo="Problema" name="descricao" required minLength={10} maxLength={500} dica="O que está acontecendo. Mínimo de 10 letras." />
          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">Oficinas (de 1 a 5)</legend>
            {oficinas.data.length === 0 && <p className="text-muted">Cadastre uma oficina em Fornecedores e contratos.</p>}
            {oficinas.data.map((o) => (
              <label key={o.id} className="flex min-h-11 items-center gap-2 text-[13px]">
                <input type="checkbox" name="oficinas" value={o.id} className="size-4" />
                {o.nome}
              </label>
            ))}
          </fieldset>
        </Formulario>
      </Painel>
    </>
  );
}
