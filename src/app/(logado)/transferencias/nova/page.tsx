import type { Metadata } from "next";
import Link from "next/link";
import { exigirPapel } from "@/lib/acesso/sessao";
import { registrarTransferencia } from "@/lib/condutores/acoes";
import { COMBUSTIVEL_NIVEL, ITENS, TIPOS_TRANSFERENCIA } from "@/lib/condutores/condutores";
import { hoje } from "@/lib/entidade/regras";
import { opcoes } from "@/lib/uso/dados";
import { Cabecalho, LINK_NORMAL } from "@/ui/Cabecalho";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

export const metadata: Metadata = { title: "Novo termo de transferência · FROTTA" };

export default async function NovaTransferencia() {
  await exigirPapel("gestor_geral");
  const { unidades, veiculos, usuarios } = await opcoes();
  return (
    <>
      <Cabecalho titulo="Novo termo de transferência" texto="Depois de registrar, a pessoa que recebe confirma o recebimento no sistema.">
        <Link href="/transferencias" className={LINK_NORMAL}>
          Voltar aos termos
        </Link>
      </Cabecalho>
      <Painel aria-labelledby="t-form" className="grid gap-4 p-5">
        <h2 id="t-form" className="text-lg">
          Dados do termo
        </h2>
        <Formulario acao={registrarTransferencia} botao="Registrar termo" variante="destaque">
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Veículo" name="veiculo" required>
              <option value="">Escolha</option>
              {veiculos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa ?? "Sem placa"}, {v.marca} {v.modelo}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Secretaria de hoje" name="de" required>
              <option value="">Escolha</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Escolha>
            <Escolha rotulo="Secretaria nova" name="para" required>
              <option value="">Escolha</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Data da transferência" name="data" type="date" required defaultValue={hoje()} max={hoje()} />
            <Escolha rotulo="Tipo" name="tipo" required defaultValue="definitiva">
              {Object.entries(TIPOS_TRANSFERENCIA).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Volta em (só temporária)" name="volta" type="date" />
            <Campo rotulo="Ato que autoriza" name="ato" required maxLength={40} dica="Portaria ou ofício." />
            <Escolha rotulo="Quem recebe" name="recebedor" required dica="Precisa ser outra pessoa, da secretaria nova.">
              <option value="">Escolha</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Escolha>
            <Campo rotulo="Hodômetro (km)" name="odometro" required inputMode="numeric" maxLength={6} />
            <Escolha rotulo="Tanque" name="combustivel" required defaultValue="">
              <option value="">Escolha</option>
              {Object.entries(COMBUSTIVEL_NIVEL).map(([k, r]) => (
                <option key={k} value={k}>
                  {r}
                </option>
              ))}
            </Escolha>
          </div>
          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">Itens entregues</legend>
            <div className="flex flex-wrap gap-4">
              {Object.entries(ITENS).map(([k, r]) => (
                <label key={k} className="inline-flex items-center gap-2 text-[13px]">
                  <input type="checkbox" name="itens" value={k} />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>
          <Campo rotulo="Avarias" name="avarias" required minLength={8} maxLength={300} dica="Se não houver, escreva: sem avarias." />
          <Campo rotulo="Motivo" name="motivo" required minLength={10} maxLength={300} />
        </Formulario>
      </Painel>
    </>
  );
}
