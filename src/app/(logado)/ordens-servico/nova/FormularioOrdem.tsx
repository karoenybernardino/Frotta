"use client";

import { useState } from "react";
import { abrirOrdem } from "@/lib/manutencao/acoes";
import { conferir, travas, type Fatos } from "@/lib/manutencao/conferencia";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

const ROTULO = { ok: "Certo", er: "Trava", ne: "Informação" } as const;
const COR = { ok: "text-sucesso", er: "text-erro", ne: "text-muted" } as const;

export type VeiculoOpcao = { id: string; rotulo: string } & Fatos;

export function FormularioOrdem({ veiculos, oficinas, hoje }: { veiculos: VeiculoOpcao[]; oficinas: { id: string; nome: string }[]; hoje: string }) {
  const [e, setE] = useState({ veiculo: "", data_os: hoje, data_empenho: hoje, odometro: "", descricao: "" });
  const campo = (nome: keyof typeof e) => ({ value: e[nome], onChange: (ev: { target: { value: string } }) => setE({ ...e, [nome]: ev.target.value }) });
  const escolhido = veiculos.find((v) => v.id === e.veiculo) ?? null;
  const itens = conferir(e, escolhido);
  const n = travas(itens);

  return (
    <div className="grid items-start gap-5 min-[1000px]:grid-cols-[1fr_340px]">
      <Formulario acao={abrirOrdem} botao="Salvar ordem">
        <Painel className="grid gap-4 p-5">
          <h2 className="text-lg">Veículo e ordem</h2>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <div className="min-[700px]:col-span-3">
              <Escolha rotulo="Veículo" name="veiculo_id" required {...campo("veiculo")} dica={escolhido?.temDestinacao ? `${escolhido.destinacao}. Última leitura: ${escolhido.ultimaLeitura.toLocaleString("pt-BR")} km.` : "A secretaria vem da destinação do veículo."}>
                <option value="">Escolha</option>
                {veiculos.map((v) => (
                  <option key={v.id} value={v.id}>{v.rotulo}</option>
                ))}
              </Escolha>
            </div>
            <Campo rotulo="Número da ordem" name="numero" required maxLength={10} autoComplete="off" />
            <Campo rotulo="Data da ordem" name="data_os" type="date" required {...campo("data_os")} />
            <Campo rotulo="Hodômetro na data (km)" name="odometro" required inputMode="numeric" maxLength={6} {...campo("odometro")} />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="descricao" className="text-xs leading-4 font-semibold">Serviço feito</label>
            <textarea id="descricao" name="descricao" rows={3} maxLength={255} required aria-describedby="descricao-dica"
              className="w-full rounded-[10px] border border-border-forte bg-surface px-3 py-2 text-text hover:border-muted" {...campo("descricao")} />
            <p id="descricao-dica" className="text-xs text-muted">{e.descricao.length} de 255 letras</p>
          </div>
        </Painel>
        <Painel className="grid gap-4 p-5">
          <h2 className="text-lg">Oficina e valor</h2>
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Escolha rotulo="Oficina" name="fornecedor_id" required dica={oficinas.length ? "Documento e nome vêm do cadastro do fornecedor." : "Cadastre um fornecedor do tipo oficina em Fornecedores e contratos."}>
              <option value="">Escolha</option>
              {oficinas.map((o) => (
                <option key={o.id} value={o.id}>{o.nome}</option>
              ))}
            </Escolha>
            <Campo rotulo="Valor total (R$)" name="valor_total" required inputMode="decimal" dica="Formato 2.310,00" />
          </div>
        </Painel>
        <Painel className="grid gap-4 p-5">
          <h2 className="text-lg">Empenho e responsável</h2>
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Campo rotulo="Número da nota de empenho" name="numero_empenho" required maxLength={8} autoComplete="off" dica="Um empenho pode cobrir várias ordens." />
            <Campo rotulo="Data do empenho" name="data_empenho" type="date" required {...campo("data_empenho")} />
            <Campo rotulo="Nome do responsável" name="nome_responsavel" required maxLength={60} dica="Responde pela informação ao TCE." />
            <Campo rotulo="CPF do responsável" name="cpf_responsavel" required inputMode="numeric" maxLength={14} />
          </div>
        </Painel>
      </Formulario>

      <Painel aria-label="Conferência" className="grid gap-3 p-5 min-[1000px]:sticky min-[1000px]:top-4">
        <h2 className="text-lg">Conferência</h2>
        <p role="status" className={`text-sm font-semibold ${n ? "text-erro" : "text-sucesso"}`}>
          {n ? `${n} ${n > 1 ? "travas impedem" : "trava impede"} salvar` : "Nenhuma trava até aqui"}
        </p>
        <ul className="grid gap-2">
          {itens.map((i) => (
            <li key={i.titulo} className="grid text-[13px] leading-5">
              <span className={`font-semibold ${COR[i.nivel]}`}>
                <span className="sr-only">{ROTULO[i.nivel]}: </span>
                {i.titulo}
              </span>
              {i.detalhe && <span className="text-muted">{i.detalhe}</span>}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">A conferência ajuda. Quem decide é o banco, ao salvar.</p>
      </Painel>
    </div>
  );
}
