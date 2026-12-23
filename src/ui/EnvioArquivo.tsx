"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { concluirEnvio, prepararEnvio } from "@/lib/anexos/acoes";
import { erroDeTamanho, regraDe, tamanhoLegivel } from "@/lib/anexos/regras";
import { Botao } from "./Botao";

type Atual = { id: string; nome_arquivo: string; tipo: string; tamanho: number };
type Fase = { nome: "parado" } | { nome: "enviando"; texto: string } | { nome: "falhou"; erro: string; arquivo?: File };

// shortcut: se a conexão cai, "Tentar de novo" recomeça o arquivo (até 10 MB).
// Retomar de onde parou (TUS) entra com os arquivos grandes do app, na etapa 8.
function mandar(url: string, arquivo: File, andou: (texto: string) => void) {
  return new Promise<boolean>((resolve) => {
    const pedido = new XMLHttpRequest();
    const inicio = Date.now();
    pedido.upload.onprogress = (e) => {
      const porSegundo = e.loaded / Math.max((Date.now() - inicio) / 1000, 0.1);
      andou(
        `${Math.round((e.loaded / e.total) * 100)}% · ${tamanhoLegivel(porSegundo)}/s · faltam ${Math.ceil((e.total - e.loaded) / porSegundo)} s`,
      );
    };
    pedido.onload = () => resolve(pedido.status >= 200 && pedido.status < 300);
    pedido.onerror = () => resolve(false);
    pedido.open("PUT", url);
    pedido.setRequestHeader("Content-Type", arquivo.type);
    pedido.send(arquivo);
  });
}

export function EnvioArquivo({
  rotulo,
  dono = "entidade",
  donoId,
  categoria,
  atual,
  dica,
}: {
  rotulo: string;
  dono?: string;
  donoId: string;
  categoria: string;
  atual?: Atual;
  dica?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [fase, setFase] = useState<Fase>({ nome: "parado" });
  const [arrastando, setArrastando] = useState(false);
  const regra = regraDe(dono, categoria)!;

  async function enviar(arquivo: File) {
    const falhou = (erro: string, repetir = true) => setFase({ nome: "falhou", erro, arquivo: repetir ? arquivo : undefined });
    const tamanho = erroDeTamanho(regra, arquivo.size);
    if (tamanho) return falhou(tamanho, false);
    if (!regra.tipos.includes(arquivo.type)) return falhou("Este tipo de arquivo não é aceito.", false);
    setFase({ nome: "enviando", texto: "Preparando…" });
    const pedido = { dono, donoId, categoria, nome: arquivo.name };
    try {
      const destino = await prepararEnvio(pedido, arquivo.size);
      if (!("url" in destino)) return falhou(destino.erro!);
      if (!(await mandar(destino.url, arquivo, (texto) => setFase({ nome: "enviando", texto })))) {
        return falhou("O envio parou no meio. Confira a internet.");
      }
      setFase({ nome: "enviando", texto: "Conferindo…" });
      const fim = await concluirEnvio(pedido, destino.caminho);
      if (fim?.erro) return falhou(fim.erro, false);
      setFase({ nome: "parado" });
      router.refresh();
      return true;
    } catch {
      falhou("Não foi possível enviar.");
    }
  }

  // Um por vez; no primeiro que falhar, para e mostra o erro dele.
  async function enviarTodos(arquivos: File[]) {
    for (const a of atual ? arquivos.slice(0, 1) : arquivos) if (!(await enviar(a))) return;
  }

  return (
    <div
      className={`grid min-w-0 content-start gap-1.5 rounded-[10px] border border-dashed p-3 ${arrastando ? "border-accent bg-surface-2" : "border-border-forte"}`}
      onDragOver={(e) => {
        e.preventDefault();
        setArrastando(true);
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastando(false);
        if (fase.nome !== "enviando") void enviarTodos([...e.dataTransfer.files]);
      }}
    >
      <label htmlFor={id} className="text-xs leading-4 font-semibold">
        {arrastando ? "Solte para enviar" : rotulo}
      </label>
      {atual && (
        <p className="flex min-w-0 items-center gap-2 text-xs text-muted">
          {atual.tipo.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element -- arquivo privado, atrás da sessão
            <img src={`/anexos/${atual.id}`} alt="" width={40} height={40} className="size-10 flex-none object-contain" />
          )}
          <a href={`/anexos/${atual.id}`} target="_blank" className="truncate text-accent-text underline">
            {atual.nome_arquivo}
          </a>
          <span className="flex-none">{tamanhoLegivel(atual.tamanho)}</span>
        </p>
      )}
      <input
        id={id}
        type="file"
        multiple={!atual}
        accept={regra.tipos.join(",")}
        aria-describedby={`${id}-dica`}
        disabled={fase.nome === "enviando"}
        className="w-full text-xs file:mr-2 file:min-h-9 file:rounded-[10px] file:border file:border-border-forte file:bg-transparent file:px-3 file:text-text"
        onChange={(e) => {
          const arquivos = [...(e.target.files ?? [])];
          e.target.value = "";
          void enviarTodos(arquivos);
        }}
      />
      <p id={`${id}-dica`} className="text-xs leading-[18px] text-muted">
        {dica ? `${dica} ` : ""}Até {tamanhoLegivel(regra.limite)}{atual ? ". Escolher outro troca o atual." : " cada. Pode escolher vários."}
      </p>
      <p role="status" className="text-xs tabular-nums">
        {fase.nome === "enviando" ? fase.texto : ""}
      </p>
      {fase.nome === "falhou" && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-xs font-semibold text-erro">
            {fase.erro}
          </p>
          {fase.arquivo && <Botao onClick={() => enviar(fase.arquivo!)}>Tentar de novo</Botao>}
        </div>
      )}
    </div>
  );
}
