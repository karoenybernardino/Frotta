"use client";

/* eslint-disable @next/next/no-img-element -- QR Code vem como data URI. */
import { useActionState } from "react";
import { confirmarFator, iniciarFator } from "@/lib/acesso/acoes";
import { Botao } from "@/ui/Botao";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";

export function Fator({ fator }: { fator?: string }) {
  const [cadastro, iniciar, iniciando] = useActionState(iniciarFator, undefined);
  const id = fator ?? cadastro?.fator;

  if (!id)
    return (
      <form action={iniciar} className="grid gap-5">
        <p>Seu perfil exige uma segunda confirmação. Instale um aplicativo autenticador no celular (Google Authenticator, Microsoft Authenticator ou parecido).</p>
        {cadastro?.erro && (
          <p role="alert" className="font-semibold text-erro">
            {cadastro.erro}
          </p>
        )}
        <Botao type="submit" variante="destaque" disabled={iniciando} className="min-h-12 text-sm">
          {iniciando ? "Aguarde…" : "Configurar o aplicativo"}
        </Botao>
      </form>
    );

  return (
    <Formulario acao={confirmarFator} botao="Confirmar">
      {cadastro?.qr && (
        <div className="grid justify-items-center gap-3">
          <p>Leia o QR Code com o aplicativo autenticador.</p>
          <img src={cadastro.qr} alt="QR Code para o aplicativo autenticador" width={180} height={180} className="rounded-lg bg-white p-2" />
          <p className="text-xs break-all text-muted">
            Sem câmera? Digite no aplicativo: <code data-testid="segredo">{cadastro.segredo}</code>
          </p>
        </div>
      )}
      <input type="hidden" name="fator" value={id} />
      <Campo rotulo="Número de 6 dígitos" name="numero" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" required />
      <p className="text-xs text-muted">Perdeu o celular? Fale com o administrador do sistema.</p>
    </Formulario>
  );
}
