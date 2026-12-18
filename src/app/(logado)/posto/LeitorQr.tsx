"use client";

import { useEffect, useRef, useState } from "react";
import { Botao } from "@/ui/Botao";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type Construtor = new (o: { formats: string[] }) => Detector;

/** Lê o QR da requisição com a câmera do aparelho. Nada é gravado: o código preenche o campo e o formulário é enviado. */
export function LeitorQr() {
  const [estado, setEstado] = useState<"pronto" | "lendo" | "sem-suporte" | "negada">("pronto");
  const video = useRef<HTMLVideoElement>(null);
  const fluxo = useRef<MediaStream | null>(null);

  const parar = () => {
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
  };
  useEffect(() => parar, []);

  async function ler() {
    const BarcodeDetector = (window as unknown as { BarcodeDetector?: Construtor }).BarcodeDetector;
    if (!BarcodeDetector || !navigator.mediaDevices?.getUserMedia) return setEstado("sem-suporte");
    try {
      fluxo.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    } catch {
      return setEstado("negada");
    }
    setEstado("lendo");
    const el = video.current!;
    el.srcObject = fluxo.current;
    await el.play();
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    const tentar = async () => {
      if (!fluxo.current) return;
      const achados = await detector.detect(el).catch(() => []);
      const codigo = achados[0]?.rawValue?.trim();
      if (!codigo) return void setTimeout(tentar, 250);
      parar();
      setEstado("pronto");
      const campo = document.querySelector<HTMLInputElement>('input[name="codigo"]');
      if (!campo) return;
      // O React só vê a mudança pelo setter nativo.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(campo, codigo);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
      campo.form?.requestSubmit();
    };
    void tentar();
  }

  return (
    <div className="grid gap-2">
      {estado === "lendo" ? (
        <>
          <video ref={video} muted playsInline aria-label="Câmera lendo o QR" className="max-h-72 w-full rounded-[10px] bg-black object-cover" />
          <Botao type="button" onClick={() => { parar(); setEstado("pronto"); }}>
            Parar a câmera
          </Botao>
        </>
      ) : (
        <>
          <Botao type="button" variante="principal" onClick={() => void ler()}>
            Ler o QR com a câmera
          </Botao>
          <video ref={video} hidden />
        </>
      )}
      {estado === "sem-suporte" && <p className="text-sm text-muted">Este aparelho não lê QR pelo navegador. Digite o código abaixo.</p>}
      {estado === "negada" && <p className="text-sm text-muted">A câmera não foi liberada. Libere nas permissões do navegador ou digite o código abaixo.</p>}
    </div>
  );
}
