import { dataHora } from "@/lib/auditoria/auditoria";
import { encerrarChamado, enviarMensagem } from "@/lib/suporte/acoes";
import { SITUACOES_CHAMADO } from "@/lib/suporte/suporte";
import { Atualizar } from "./Atualizar";
import { Campo } from "./Campo";
import { Formulario } from "./Formulario";
import { Painel } from "./Painel";
import { Situacao } from "./Situacao";

type Mensagem = { id: string; da_equipe: boolean; texto: string; criado_em: string };

// Conversa de um chamado: serve a tela do cliente e a da equipe (o banco decide quem pode escrever).
export function Conversa({ chamado, mensagens, podeEncerrar }: {
  chamado: { id: string; situacao: string; solucao: string | null };
  mensagens: Mensagem[];
  podeEncerrar: boolean;
}) {
  const aberto = chamado.situacao !== "encerrado";
  const [nivel, rotulo] = SITUACOES_CHAMADO[chamado.situacao as keyof typeof SITUACOES_CHAMADO];
  return (
    <>
      {aberto && <Atualizar />}
      <Painel aria-labelledby="t-conversa">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 id="t-conversa" className="text-lg">
            Conversa
          </h2>
          <Situacao nivel={nivel} texto={rotulo} />
        </div>
        <ol className="grid gap-3 p-4">
          {mensagens.map((m) => (
            <li key={m.id} className={`max-w-[640px] rounded-[10px] border border-border p-3 text-[13px] ${m.da_equipe ? "bg-surface-2" : ""}`}>
              <span className="block text-xs font-semibold">{m.da_equipe ? "Equipe FROTTA" : "Cliente"}</span>
              {m.texto}
              <span className="mt-1 block text-xs text-muted tabular-nums">{dataHora(m.criado_em)}</span>
            </li>
          ))}
        </ol>
        {chamado.solucao && <p className="border-t border-border p-4 text-[13px]">Resolvido: {chamado.solucao}</p>}
      </Painel>
      {aberto && (
        <Painel aria-labelledby="t-escrever" className="grid gap-4 p-5">
          <h2 id="t-escrever" className="text-lg">
            Escrever
          </h2>
          <Formulario acao={enviarMensagem} botao="Enviar" variante="destaque" limpar>
            <input type="hidden" name="chamado" value={chamado.id} />
            <Campo rotulo="Mensagem" name="texto" required maxLength={2000} autoComplete="off" />
          </Formulario>
          {podeEncerrar && (
            <Formulario acao={encerrarChamado} botao="Encerrar chamado" variante="normal">
              <input type="hidden" name="chamado" value={chamado.id} />
              <Campo rotulo="O que resolveu" name="solucao" required minLength={3} maxLength={500} />
            </Formulario>
          )}
        </Painel>
      )}
    </>
  );
}
