"use client";

import { redefinirAdminCliente, type Estado } from "@/lib/equipe/acoes";
import { esquemaNovoAcesso } from "@/lib/equipe/regras";
import { Campo } from "@/ui/Campo";
import { Formulario } from "@/ui/Formulario";

// Confere com o mesmo esquema do servidor antes de enviar.
async function acao(estado: Estado, dados: FormData): Promise<Estado> {
  const conferido = esquemaNovoAcesso.safeParse(Object.fromEntries(dados));
  return conferido.success ? redefinirAdminCliente(estado, dados) : { erro: conferido.error.issues[0]!.message };
}

export function NovoAcesso({ id, podeZerarFator }: { id: string; podeZerarFator: boolean }) {
  return (
    <Formulario acao={acao} botao="Gerar senha provisória" variante="normal">
      <input type="hidden" name="id" value={id} />
      <Campo
        rotulo="Motivo do novo acesso"
        name="motivo"
        required
        maxLength={300}
        dica="O cliente lê na trilha dele. Não escreva dados pessoais."
      />
      {podeZerarFator && (
        <label className="flex min-h-11 items-center gap-2 text-[13px]">
          <input type="checkbox" name="zerarFator" className="size-4" />
          Apagar também o segundo fator (celular perdido)
        </label>
      )}
    </Formulario>
  );
}
