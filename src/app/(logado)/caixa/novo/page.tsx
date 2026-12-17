import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/sessao";
import { enviarPedido } from "@/lib/caixa/acoes";
import { PRIORIDADES, TIPOS } from "@/lib/caixa/caixa";
import { hoje } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Novo pedido · FROTTA" };

export default async function NovoPedido() {
  const pessoa = await exigirSessao();
  const supabase = (await clienteSessao())!;
  const [pessoas, unidades, veiculos] = await Promise.all([
    supabase.from("usuarios").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("unidades").select("id, nome").order("nome"),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
  ]);
  if (pessoas.error || unidades.error || veiculos.error) throw new Error("Não foi possível carregar as listas.");
  const dia = hoje();

  return (
    <>
      <Cabecalho titulo="Enviar pedido ou documento" texto="Quem recebe pode despachar, devolver ou concluir. Depois de enviado, o pedido não é apagado.">
        <Link href="/caixa" className={LINK_NORMAL}>
          Voltar à caixa
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          Para quem e o quê
        </h2>
        <Formulario acao={enviarPedido} botao="Enviar" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Tipo" name="tipo" required>
              <option value="">Escolha</option>
              {Object.entries(TIPOS).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Para" name="para" required dica="Uma pessoa, ou uma secretaria (quem tem vínculo nela recebe).">
              <option value="">Escolha</option>
              <optgroup label="Pessoas">
                {pessoas.data
                  .filter((u) => u.id !== pessoa.id)
                  .map((u) => (
                    <option key={u.id} value={`p:${u.id}`}>
                      {u.nome}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Secretarias">
                {unidades.data.map((u) => (
                  <option key={u.id} value={`u:${u.id}`}>
                    {u.nome}
                  </option>
                ))}
              </optgroup>
            </Escolha>
            <Escolha rotulo="Prioridade" name="prioridade" defaultValue="normal">
              {Object.entries(PRIORIDADES).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Assunto" name="assunto" required maxLength={120} className="min-[700px]:col-span-2" />
            <Campo rotulo="Prazo (opcional)" name="prazo" type="date" min={dia} />
            <Campo rotulo="Precisa até (opcional)" name="precisa_ate" type="date" min={dia} />
            <Escolha rotulo="Veículo (se for para um)" name="veiculo">
              <option value="">Nenhum</option>
              {veiculos.data.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
          </div>
          <Campo rotulo="Detalhes" name="detalhes" required minLength={10} maxLength={1000} dica="O que precisa, por que e onde. Mínimo de 10 letras. Anexos entram na tela do pedido, depois de enviar." />
        </Formulario>
        <p className="text-xs text-muted">Ao enviar, o pedido ganha protocolo, fica com o seu nome e não pode mais ser apagado.</p>
      </Painel>
    </>
  );
}
