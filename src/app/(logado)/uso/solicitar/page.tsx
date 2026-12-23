import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { hoje } from "@/lib/entidade/regras";
import { opcoes } from "@/lib/uso/dados";
import { enviarPedido } from "@/lib/uso/acoes";
import { SEM_PACIENTE } from "@/lib/uso/aviso";
import { moduloEscolar } from "@/lib/escolar/dados";
import { clienteSessao } from "@/lib/supabase/servidor";
import { ESPECIAIS } from "@/lib/uso/uso";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";
import { QuemVai } from "./QuemVai";

export const metadata: Metadata = { title: "Pedir veículo · FROTTA" };

export default async function Solicitar() {
  const pessoa = await exigirPapel("solicitante", "responsavel_transporte", "gestor_geral");
  const ligado = await moduloEscolar((await clienteSessao())!, pessoa.entidadeId!);
  const tfd = !ligado ? null : pessoa.papeis.some((p) => p === "gestor_geral" || p === "responsavel_transporte") ? "link" : "texto";
  const { unidades } = await opcoes();
  const dia = hoje();
  return (
    <>
      <Cabecalho titulo="Pedir um veículo" texto="O responsável pelo transporte da secretaria analisa o pedido e reserva o veículo e o motorista.">
        <Link href="/uso/solicitacoes" className={LINK_NORMAL}>
          Meus pedidos
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          Dados do pedido
        </h2>
        <p className="text-[13px] text-muted">
          Precisam de autorização especial: viagem fora do município, sábado ou domingo, e saída antes das 07:00 ou volta depois das 17:30. Nesses casos o pedido
          espera a autorização antes da análise.
        </p>
        <Formulario acao={enviarPedido} botao="Enviar pedido" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Secretaria" name="unidade" required>
              <option value="">Escolha</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Finalidade" name="finalidade" required maxLength={60} dica={SEM_PACIENTE} />
            <Campo rotulo="Data da saída" name="data" type="date" required min={dia} />
            <Campo rotulo="Hora da saída" name="saida" type="time" required />
            <Campo rotulo="Origem" name="origem" required maxLength={60} dica="De onde o veículo sai." />
            <Campo rotulo="Data da volta" name="data_volta" type="date" required min={dia} />
            <Campo rotulo="Hora da volta" name="volta" type="time" required />
            <Campo rotulo="Km estimados" name="km" required inputMode="numeric" maxLength={5} />
            <Campo rotulo="Passageiros" name="passageiros" required inputMode="numeric" maxLength={2} />
            <Campo rotulo="Quem recebe no destino" name="responsavel" required maxLength={80} dica={SEM_PACIENTE} />
            <Campo rotulo="Carga (se houver)" name="carga" maxLength={120} dica={SEM_PACIENTE} />
          </div>
          <Campo rotulo="Percurso" name="percurso" required minLength={8} maxLength={200} dica={SEM_PACIENTE} />
          <QuemVai tfd={tfd} />
          <Campo rotulo="Por que o veículo é necessário" name="justificativa" required minLength={20} maxLength={400} dica={`Mínimo de 20 letras. ${SEM_PACIENTE}`} />
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-[13px]">
              <input type="checkbox" name="fora" value="sim" />
              {ESPECIAIS.fora_municipio}
            </label>
            <label className="inline-flex items-center gap-2 text-[13px]">
              <input type="checkbox" name="acessibilidade" value="sim" />
              Precisa de acessibilidade
            </label>
          </div>
        </Formulario>
      </Painel>
    </>
  );
}
