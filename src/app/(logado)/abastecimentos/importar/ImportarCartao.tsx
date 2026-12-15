"use client";

import { useRef, useState, useTransition } from "react";
import { CAMPOS, type Mapa } from "@/lib/abastecimento/cartao";
import { processarCartao, type ResultadoCartao } from "@/lib/abastecimento/acoes-cartao";
import { Botao } from "@/ui/Botao";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";
import { Painel } from "@/ui/Painel";

type Lido = Extract<ResultadoCartao, { passo: "ler" }>;
type Resultado = Extract<ResultadoCartao, { passo: "resultado" }>;

// Baixa as linhas travadas para a pessoa corrigir no arquivo e importar só elas.
function baixarTravadas(r: Resultado) {
  const csv = ["linha;placa;motivo", ...r.recusadas.map((e) => `${e.linha};${e.placa};"${e.motivo.replace(/"/g, '""')}"`)].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv" }));
  a.download = "linhas-travadas.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

export function ImportarCartao({ administradoras }: { administradoras: { id: string; nome: string }[] }) {
  const formulario = useRef<HTMLFormElement>(null);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();
  const [lido, setLido] = useState<Lido>();
  const [mapa, setMapa] = useState<Mapa>({});
  const [resultado, setResultado] = useState<Resultado>();

  // O arquivo e a administradora ficam no formulário; cada passo manda tudo de novo (o servidor não guarda nada).
  function enviar(passo: "ler" | "conferir" | "importar") {
    const dados = new FormData(formulario.current!);
    dados.set("passo", passo);
    dados.set("mapa", JSON.stringify(mapa));
    setErro(undefined);
    iniciar(async () => {
      const r = await processarCartao(dados);
      if ("erro" in r) return setErro(r.erro);
      if (r.passo === "ler") {
        setLido(r);
        setMapa(r.mapa);
        setResultado(undefined);
      } else setResultado(r);
    });
  }

  return (
    <div className="grid gap-4">
      <Painel aria-label="Arquivo" className="max-w-[760px] p-5">
        <form ref={formulario} onSubmit={(e) => { e.preventDefault(); enviar("ler"); }} className="grid gap-4">
          <Escolha rotulo="Administradora do cartão" name="fornecedor_id" required>
            {administradoras.map((a) => (
              <option key={a.id} value={a.id}>{a.nome}</option>
            ))}
          </Escolha>
          <Campo rotulo="Arquivo (.xlsx ou CSV)" name="arquivo" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required dica="Primeira aba, até 6.000 linhas e 900 KB. Litros e CPF do condutor precisam estar no arquivo." />
          <div><Botao type="submit" variante="principal" disabled={pendente}>Ler arquivo</Botao></div>
        </form>
      </Painel>

      {erro && <p role="alert" className="max-w-[760px] font-semibold text-erro">{erro}</p>}

      {lido && (
        <Painel aria-labelledby="t-colunas" className="grid max-w-[760px] gap-4 p-5">
          <h2 id="t-colunas" className="text-lg">Colunas ({lido.linhas} linhas)</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {CAMPOS.map((c) => (
              <Escolha key={c.id} rotulo={`${c.rotulo}${c.obrigatorio ? "" : " (opcional)"}`} value={mapa[c.id] ?? ""}
                onChange={(e) => setMapa({ ...mapa, [c.id]: e.target.value || undefined })}>
                <option value="">{c.obrigatorio ? "Escolha…" : "Não tem"}</option>
                {lido.cabecalho.filter(Boolean).map((h) => <option key={h} value={h}>{h}</option>)}
              </Escolha>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Botao variante="principal" disabled={pendente} onClick={() => enviar("conferir")}>Conferir (não grava)</Botao>
            <Botao variante="destaque" disabled={pendente || !resultado || resultado.gravado || !resultado.aceitas} onClick={() => enviar("importar")}>
              Importar {resultado && !resultado.gravado ? `${resultado.aceitas} linhas` : ""}
            </Botao>
          </div>
        </Painel>
      )}

      {resultado && (
        <Painel aria-labelledby="t-resultado" className="grid max-w-[760px] gap-3 p-5">
          <h2 id="t-resultado" className="text-lg">{resultado.gravado ? "Importação feita" : "Conferência"}</h2>
          <p role="status">
            {resultado.lidas} linhas lidas: {resultado.aceitas} {resultado.gravado ? "entraram" : "podem entrar"}, {resultado.recusadas.length} travaram.
            {!resultado.gravado && " Nada foi gravado ainda."}
          </p>
          {resultado.recusadas.length > 0 && (
            <>
              <ul className="grid max-h-80 gap-1 overflow-auto text-[13px]">
                {resultado.recusadas.slice(0, 100).map((e, i) => (
                  <li key={`${e.linha}-${i}`}>Linha {e.linha}{e.placa ? ` (${e.placa})` : ""}: {e.motivo}</li>
                ))}
                {resultado.recusadas.length > 100 && <li>… e mais {resultado.recusadas.length - 100}. Baixe a lista inteira.</li>}
              </ul>
              <div><Botao onClick={() => baixarTravadas(resultado)}>Baixar as travadas</Botao></div>
            </>
          )}
        </Painel>
      )}
    </div>
  );
}
