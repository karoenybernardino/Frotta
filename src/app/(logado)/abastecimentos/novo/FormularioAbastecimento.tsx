"use client";

import { useState } from "react";
import { lancarAbastecimento } from "@/lib/abastecimento/acoes";
import { conferir, resumo, type Fatos } from "@/lib/abastecimento/conferencia";
import { COMBUSTIVEIS_994, PAGAMENTOS } from "@/lib/sim/dominios";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Formulario } from "@/ui/Formulario";
import { Painel } from "@/ui/Painel";

const ROTULO = { ok: "Certo", er: "Trava", av: "Alerta", ne: "Informação" } as const;
const COR = { ok: "text-sucesso", er: "text-erro", av: "text-accent-text", ne: "text-muted" } as const;

type Fornecedor = { id: string; nome: string; tipo: string };

export function FormularioAbastecimento({
  veiculoId, fatos, fornecedores, combustivelInicial, hoje, ultimaLeituraTexto,
}: { veiculoId: string; fatos: Fatos; fornecedores: Fornecedor[]; combustivelInicial: string; hoje: string; ultimaLeituraTexto: string }) {
  const [e, setE] = useState({
    data: hoje, hora: "", odometro: "", combustivel: combustivelInicial, quantidade: "", preco: "", pagamento: "1", fornecedor: fornecedores[0]?.id ?? "",
  });
  const campo = (nome: keyof typeof e) => ({ name: nome, value: e[nome], onChange: (ev: { target: { value: string } }) => setE({ ...e, [nome]: ev.target.value }) });
  const itens = conferir(e, fatos);
  const { travas, alertas } = resumo(itens);
  const doTipo = (pagamento: string) => fornecedores.filter((f) => (pagamento === "2" ? f.tipo === "administradora" : pagamento === "3" || f.tipo === "posto"));
  const delasCartao = e.pagamento === "2";
  const lista = doTipo(e.pagamento);

  return (
    <div className="grid items-start gap-5 min-[1000px]:grid-cols-[1fr_340px]">
      <Formulario acao={lancarAbastecimento} botao="Salvar abastecimento">
        <input type="hidden" name="veiculo_id" value={veiculoId} />
        <Painel className="grid gap-4 p-5">
          <h2 className="text-lg">Leitura</h2>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Campo rotulo="Data" type="date" required {...campo("data")} />
            <Campo rotulo="Hora" type="time" {...campo("hora")} />
            <Campo rotulo="Hodômetro no painel (km)" required inputMode="numeric" maxLength={6} dica={ultimaLeituraTexto} {...campo("odometro")} />
          </div>
        </Painel>
        <Painel className="grid gap-4 p-5">
          <h2 className="text-lg">Combustível</h2>
          <div className="grid gap-4 min-[700px]:grid-cols-3">
            <Escolha rotulo="Tipo" {...campo("combustivel")}>
              {Object.entries(COMBUSTIVEIS_994).map(([v, nome]) => (
                <option key={v} value={v}>{nome}</option>
              ))}
            </Escolha>
            <Campo rotulo="Litros" required inputMode="decimal" dica="Até 3 casas: 40,123" {...campo("quantidade")} />
            <Campo rotulo="Preço por litro (R$)" required inputMode="decimal" dica="Até 2 casas: 6,59" {...campo("preco")} name="preco_unitario" />
            <Campo rotulo="Valor total (R$)" name="valor_total" inputMode="decimal" dica="Em branco: o sistema calcula" />
          </div>
        </Painel>
        <Painel className="grid gap-4 p-5">
          <h2 className="text-lg">Pagamento e responsável</h2>
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Escolha rotulo="Pagamento" name="tipo_pagamento" value={e.pagamento} onChange={(ev) => setE({ ...e, pagamento: ev.target.value, fornecedor: doTipo(ev.target.value)[0]?.id ?? "" })}>
              {Object.entries(PAGAMENTOS).map(([v, nome]) => (
                <option key={v} value={v}>{nome}</option>
              ))}
            </Escolha>
            <Escolha rotulo={delasCartao ? "Administradora do cartão" : "Fornecedor"} name="fornecedor_id" value={e.fornecedor} onChange={(ev) => setE({ ...e, fornecedor: ev.target.value })}
              dica={lista.length ? undefined : "Cadastre o fornecedor desse tipo em Fornecedores e contratos."}>
              {lista.map((f) => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </Escolha>
            <Campo rotulo="Servidor que abasteceu" name="nome_responsavel" required maxLength={60} dica="Responde pela leitura informada ao TCE." />
            <Campo rotulo="CPF do servidor" name="cpf_responsavel" required inputMode="numeric" maxLength={14} />
            <Campo rotulo="Empenho (opcional)" name="empenho" maxLength={20} />
          </div>
        </Painel>
      </Formulario>

      <Painel aria-label="Conferência" className="grid gap-3 p-5 min-[1000px]:sticky min-[1000px]:top-4">
        <h2 className="text-lg">Conferência</h2>
        <p role="status" className={`text-sm font-semibold ${travas ? "text-erro" : "text-sucesso"}`}>
          {travas ? `${travas} ${travas > 1 ? "travas impedem" : "trava impede"} salvar` : alertas ? `Pode salvar, com ${alertas} ${alertas > 1 ? "alertas" : "alerta"}` : "Tudo conferido"}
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
