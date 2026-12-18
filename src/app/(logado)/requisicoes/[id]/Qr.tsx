import { qrSvg } from "@/lib/qr/qr";

// O SVG sai do nosso gerador e só carrega o código da requisição, sem dado de pessoa.
export async function Qr({ codigo }: { codigo: string }) {
  const svg = await qrSvg(codigo);
  return (
    <div
      role="img"
      aria-label={`QR Code da requisição ${codigo}`}
      className="size-44 overflow-hidden rounded-[10px] border border-border bg-white [&>svg]:size-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
