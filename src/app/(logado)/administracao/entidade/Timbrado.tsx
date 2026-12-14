"use client";

import { useState, type ReactNode } from "react";
import { MODELOS, type Modelo } from "@/lib/entidade/regras";
import { Campo } from "@/ui/Campo";
import { Escolha } from "@/ui/Escolha";

// Campos de texto do timbrado com a prévia "Como vai ficar".
export function Timbrado({
  nome,
  inicial,
  imagens,
  envios,
}: {
  nome: string;
  inicial: { modelo: Modelo; linha2: string; rodape: string };
  imagens: { brasao?: string; cabecalho?: string; rodape?: string };
  envios: { brasao: ReactNode; cabecalho: ReactNode; rodape: ReactNode; modelo: ReactNode };
}) {
  const [t, setT] = useState(inicial);
  const pronto = t.modelo === "imagem";
  const imagem = (id: string | undefined, classe: string) =>
    // eslint-disable-next-line @next/next/no-img-element -- arquivo privado, atrás da sessão
    id && <img src={`/anexos/${id}`} alt="" className={classe} />;

  return (
    <div className="grid gap-4 min-[700px]:grid-cols-2">
      <Escolha
        rotulo="Modelo"
        name="modelo"
        value={t.modelo}
        onChange={(e) => setT({ ...t, modelo: e.target.value as Modelo })}
      >
        {Object.entries(MODELOS).map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </Escolha>
      {envios.brasao}
      {pronto && envios.cabecalho}
      {pronto && envios.rodape}
      <Campo
        rotulo="Secretaria ou setor (segunda linha)"
        name="linha2"
        required
        maxLength={100}
        value={t.linha2}
        onChange={(e) => setT({ ...t, linha2: e.target.value })}
      />
      <Campo
        rotulo="Rodapé: endereço e contatos"
        name="rodape"
        required
        maxLength={240}
        value={t.rodape}
        onChange={(e) => setT({ ...t, rodape: e.target.value })}
      />
      {envios.modelo}
      <figure className="grid gap-2 min-[700px]:col-span-2">
        <figcaption className="text-xs font-semibold">Como vai ficar</figcaption>
        {/* Papel é sempre claro, nos dois modos. */}
        <div className="papel grid max-w-[640px] gap-6 rounded-[10px] border border-border p-6 text-xs">
          {pronto ? (
            imagem(imagens.cabecalho, "max-h-28 w-full object-contain")
          ) : (
            <div className={t.modelo === "centro" ? "grid justify-items-center gap-1 text-center" : "flex items-center gap-3"}>
              {imagem(imagens.brasao, "h-14 w-12 object-contain")}
              <div>
                <p className="text-sm font-semibold uppercase">{nome}</p>
                <p>{t.linha2}</p>
              </div>
            </div>
          )}
          <p>Texto do documento.</p>
          {pronto && imagens.rodape ? (
            imagem(imagens.rodape, "max-h-20 w-full object-contain")
          ) : (
            <p className="border-t border-current pt-2 text-center">{t.rodape}</p>
          )}
        </div>
      </figure>
    </div>
  );
}
