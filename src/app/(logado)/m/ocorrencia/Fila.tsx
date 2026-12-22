"use client";

import { useCallback, useEffect, useState } from "react";
import { enviarOcorrencia } from "@/lib/movel/acoes";
import { enfileirar, lerFila, marcarRecusa, pendentes, remover, TIPOS_OCORRENCIA, type ItemFila } from "@/lib/movel/fila";
import { SEM_PACIENTE } from "@/lib/uso/aviso";
import { Botao } from "@/ui/Botao";

type Veiculo = { id: string; rotulo: string };

const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" });

/** Formulário da ocorrência e fila M08: guarda no aparelho com a hora real e envia quando houver sinal. */
export function Fila({ veiculos }: { veiculos: Veiculo[] }) {
  const [fila, setFila] = useState<ItemFila[]>([]);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = useCallback(async () => {
    setEnviando(true);
    for (const o of pendentes(localStorage)) {
      try {
        const r = await enviarOcorrencia(o);
        if (r.ok) remover(localStorage, o.chave);
        else if (r.definitivo) marcarRecusa(localStorage, o.chave, r.erro);
        else break;
      } catch {
        break; // sem sinal: fica na fila
      }
    }
    setFila(lerFila(localStorage));
    setEnviando(false);
  }, []);

  useEffect(() => {
    // Lê o aparelho depois de montar (no servidor não há localStorage) e tenta enviar o que ficou.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFila(lerFila(localStorage));
    void enviar();
    window.addEventListener("online", enviar);
    return () => window.removeEventListener("online", enviar);
  }, [enviar]);

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const o = {
      chave: crypto.randomUUID(),
      veiculo: String(f.get("veiculo") ?? ""),
      tipo: String(f.get("tipo") ?? ""),
      descricao: String(f.get("descricao") ?? "").trim(),
      ocorreu_em: new Date().toISOString(),
    };
    if (o.descricao.length < 5) return setAviso("Conte o que aconteceu (pelo menos 5 letras).");
    if (!o.veiculo || !o.tipo) return setAviso("Escolha o veículo e o tipo.");
    // A hora é a do aparelho, no momento do toque: se o sinal demorar, o servidor guarda esta hora.
    enfileirar(localStorage, o as ItemFila);
    e.currentTarget.reset();
    setAviso("Guardado no aparelho. Enviando.");
    setFila(lerFila(localStorage));
    void enviar();
  }

  return (
    <div className="grid gap-4">
      <form onSubmit={guardar} className="grid gap-4 rounded-lg border border-border bg-superficie p-5">
        <label className="grid gap-1 text-sm font-medium">
          Veículo
          <select name="veiculo" required className="min-h-11 rounded-md border border-border bg-fundo px-3">
            <option value="">Escolha</option>
            {veiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.rotulo}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Tipo
          <select name="tipo" required className="min-h-11 rounded-md border border-border bg-fundo px-3">
            <option value="">Escolha</option>
            {Object.entries(TIPOS_OCORRENCIA).map(([k, r]) => (
              <option key={k} value={k}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          O que aconteceu
          <textarea name="descricao" required minLength={5} maxLength={500} rows={4} aria-describedby="m-sem-paciente" className="rounded-md border border-border bg-fundo p-3" />
        </label>
        <p id="m-sem-paciente" className="-mt-2 text-xs text-muted">{SEM_PACIENTE}</p>
        <Botao type="submit">Registrar ocorrência</Botao>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {aviso}
        </p>
      </form>

      <section aria-labelledby="m-fila" className="rounded-lg border border-border bg-superficie">
        <h2 id="m-fila" className="border-b border-border p-4 text-lg">
          Envios pendentes
        </h2>
        {fila.length === 0 ? (
          <p className="p-5 text-muted">Tudo enviado.</p>
        ) : (
          <ul className="divide-y divide-border">
            {fila.map((o) => (
              <li key={o.chave} className="grid gap-1 p-4">
                <span className="font-semibold">
                  {TIPOS_OCORRENCIA[o.tipo]}, {hora(o.ocorreu_em)}
                </span>
                <span>{o.descricao}</span>
                {o.recusa ? (
                  <span className="text-erro">
                    Não foi aceita: {o.recusa}{" "}
                    <button type="button" className="underline" onClick={() => { remover(localStorage, o.chave); setFila(lerFila(localStorage)); }}>
                      Descartar
                    </button>
                  </span>
                ) : (
                  <span className="text-muted">Aguardando sinal.</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {fila.some((o) => !o.recusa) && (
          <div className="border-t border-border p-4">
            <Botao type="button" variante="principal" onClick={() => void enviar()} disabled={enviando}>
              Enviar agora
            </Botao>
          </div>
        )}
      </section>
    </div>
  );
}
