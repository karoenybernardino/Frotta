// Regras puras do fechamento do mês (etapa 6a). Sem banco. A regra do SIM fica em src/lib/sim.
import { z } from "zod";
import { data, texto } from "@/lib/frota/comum";
import { prazoDeEnvio } from "@/lib/sim/prazo";
import type { CodigoTabela, ErroSim } from "@/lib/sim/tipos";

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** O que cada tabela de frota leva no mês (T80). */
export const TABELAS_FROTA: Record<CodigoTabela, { nome: string; conteudo: string }> = {
  "989": { nome: "Veículos municipais", conteudo: "Entradas no mês" },
  "990": { nome: "Veículos locados", conteudo: "Contratos novos" },
  "991": { nome: "Cedidos por terceiros", conteudo: "Termos novos" },
  "992": { nome: "Destinação", conteudo: "Novas destinações" },
  "993": { nome: "Baixa na destinação", conteudo: "Baixas no mês" },
  "994": { nome: "Abastecimento", conteudo: "Todos os abastecimentos" },
  "995": { nome: "Manutenção", conteudo: "Ordens de serviço do mês" },
};
export const CODIGOS = Object.keys(TABELAS_FROTA) as CodigoTabela[];

export const mesValido = (m: string) => /^20\d{2}(0[1-9]|1[0-2])$/.test(m);

/** "202611" -> "novembro de 2026" */
export const nomeMes = (m: string) => `${MESES[Number(m.slice(4)) - 1]} de ${m.slice(0, 4)}`;

/** AAAA-MM-DD -> AAAAMM */
export const mesDe = (iso: string) => iso.slice(0, 7).replace("-", "");

/** O mês pedido na tela (AAAAMM ou AAAA-MM); sem pedido válido, o mês passado, que é o que se fecha. */
export function mesPedido(valor: string | undefined, hoje: string): string {
  const pedido = (valor ?? "").replace("-", "");
  if (mesValido(pedido)) return pedido;
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  return mes === 1 ? `${ano - 1}12` : `${ano}${String(mes - 1).padStart(2, "0")}`;
}

/** Só se fecha mês que já terminou. */
export const mesTerminou = (m: string, hoje: string) => m < mesDe(hoje);

/** Dias de hoje até o prazo da remessa; negativo se passou. */
export function diasParaPrazo(m: string, hoje: string): number {
  const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((dia(prazoDeEnvio(m)) - dia(hoje)) / 86_400_000);
}

export type ErroLinha = { tabela: CodigoTabela | null; placa: string; mensagem: string; dica: string; href: string | null };

/** Tira "Tabela 994, linha 3: " do começo: a tela já mostra a tabela. */
export const semPrefixo = (mensagem: string) => mensagem.replace(/^Tabela \d+, linha \d+: /, "");

/** Um erro por linha de tela, com a placa e o lugar de corrigir. */
export function listarErros(
  erros: ErroSim[],
  p: {
    placaDaLinha: (e: ErroSim) => string | null;
    veiculoDaLinha: (e: ErroSim) => string | null;
    abastecimentoDaLinha: (e: ErroSim) => string | null;
    ordemDaLinha: (e: ErroSim) => string | null;
  },
): ErroLinha[] {
  return erros.map((e) => {
    const abastecimento = e.tabela === "994" ? p.abastecimentoDaLinha(e) : null;
    const ordem = e.tabela === "995" ? p.ordemDaLinha(e) : null;
    const veiculo = p.veiculoDaLinha(e);
    return {
      tabela: e.tabela ?? null,
      placa: p.placaDaLinha(e) ?? "Arquivo",
      mensagem: semPrefixo(e.mensagem),
      dica: e.campo ? `Corrija o campo ${e.campo.replaceAll("_", " ")} no registro.` : "Abra o registro e confira os dados.",
      href: abastecimento ? `/abastecimentos/${abastecimento}` : ordem ? `/ordens-servico/${ordem}` : veiculo ? `/veiculos/${veiculo}` : null,
    };
  });
}

export type Resumo = { tabela: CodigoTabela; registros: number; sha256: string }[];

/** O resumo mudou desde o fechamento? Mês fechado não deveria mudar; se mudou, reabra. */
export function resumoMudou(fechado: Resumo, atual: Resumo): boolean {
  const chave = (r: Resumo) => JSON.stringify([...r].sort((a, b) => a.tabela.localeCompare(b.tabela)).map((x) => [x.tabela, x.registros, x.sha256]));
  return chave(fechado) !== chave(atual);
}

export const esquemaMes = z.object({ mes: z.string().regex(/^20\d{2}(0[1-9]|1[0-2])$/, "Mês inválido.").transform(Number) });
export const esquemaReabrir = esquemaMes.extend({ motivo: texto(10, 300, "Explique o motivo (pelo menos 10 letras).") });
export const esquemaEntrega = esquemaMes.extend({
  recebedor: texto(2, 60, "Digite o nome de quem recebeu na contabilidade."),
  data: data("Informe a data da entrega."),
});
