import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { registrarSaida, transferirEntreTanques } from "@/lib/tanques/acoes";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Saída e transferência · FROTTA" };

export default async function Saida() {
  await exigirPapel("gestor_geral");
  const supabase = (await clienteSessao())!;
  const [tanques, veiculos] = await Promise.all([
    supabase.from("tanques").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("veiculos").select("id, placa, marca, modelo").order("placa").limit(500),
  ]);
  if (tanques.error || veiculos.error) throw new Error("Não foi possível carregar as listas.");
  const opcoes = tanques.data.map((t) => (
    <option key={t.id} value={t.id}>
      {t.nome}
    </option>
  ));

  return (
    <>
      <Cabecalho titulo="Saída e transferência" texto="Abastece um veículo com o combustível do tanque ou passa litros de um tanque para outro.">
        <Link href="/tanques" className={LINK_NORMAL}>
          Ver tanques
        </Link>
      </Cabecalho>
      <div className="grid items-start gap-4 min-[900px]:grid-cols-2">
        <Painel aria-labelledby="t-saida" className="grid gap-4 p-5">
          <h2 id="t-saida" className="text-lg">
            Abastecer um veículo
          </h2>
          <Formulario acao={registrarSaida} botao="Registrar saída" variante="destaque">
            <Escolha rotulo="Tanque de saída" name="tanque" required>
              <option value="">Escolha</option>
              {opcoes}
            </Escolha>
            <Escolha rotulo="Veículo" name="veiculo" required>
              <option value="">Escolha</option>
              {veiculos.data.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Litros" name="litros" inputMode="decimal" required />
            <Campo rotulo="Hodômetro (km)" name="odometro" inputMode="numeric" required />
          </Formulario>
        </Painel>
        <Painel aria-labelledby="t-transf" className="grid gap-4 p-5">
          <h2 id="t-transf" className="text-lg">
            Transferir para outro tanque
          </h2>
          <Formulario acao={transferirEntreTanques} botao="Transferir" variante="principal">
            <Escolha rotulo="Tanque de saída" name="origem" required>
              <option value="">Escolha</option>
              {opcoes}
            </Escolha>
            <Escolha rotulo="Tanque de destino" name="destino" required dica="Do mesmo combustível.">
              <option value="">Escolha</option>
              {opcoes}
            </Escolha>
            <Campo rotulo="Litros" name="litros" inputMode="decimal" required />
          </Formulario>
        </Painel>
      </div>
    </>
  );
}
