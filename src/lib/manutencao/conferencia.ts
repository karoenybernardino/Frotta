// Conferência mostrada enquanto a pessoa digita (T51). Só ajuda: quem decide é o banco, na hora de salvar.
export type Fatos = {
  ultimaLeitura: number; // maior hodômetro do veículo (ficha)
  temDestinacao: boolean;
  destinacao: string; // texto: órgão e unidade
};
export type Entrada = { data_os: string; data_empenho: string; odometro: string; descricao: string; veiculo: string };
export type Item = { nivel: "ok" | "er" | "ne"; titulo: string; detalhe: string };

const br = (iso: string) => iso.split("-").reverse().join("/");
const num = (n: number) => n.toLocaleString("pt-BR");
const iso = /^\d{4}-\d{2}-\d{2}$/;

export function conferir(e: Entrada, f: Fatos | null): Item[] {
  const itens: Item[] = [];
  itens.push(
    !iso.test(e.data_os) || !iso.test(e.data_empenho)
      ? { nivel: "ne", titulo: "Empenho antes da ordem", detalhe: "Informe as duas datas" }
      : e.data_empenho > e.data_os
        ? { nivel: "er", titulo: "Ordem antes do empenho", detalhe: `Ordem em ${br(e.data_os)}, empenho em ${br(e.data_empenho)}` }
        : { nivel: "ok", titulo: "Empenho antes da ordem", detalhe: br(e.data_empenho) },
  );
  itens.push(
    !f
      ? { nivel: "ne", titulo: "Destinação", detalhe: "Escolha o veículo" }
      : f.temDestinacao
        ? { nivel: "ok", titulo: "Destinação ativa", detalhe: f.destinacao }
        : { nivel: "er", titulo: "Sem destinação ativa", detalhe: "Lance a destinação antes da ordem." },
  );
  const km = /^\d{1,6}$/.test(e.odometro.trim()) ? Number(e.odometro) : NaN;
  itens.push(
    !f || e.odometro.trim() === ""
      ? { nivel: "ne", titulo: "Hodômetro", detalhe: "Escolha o veículo e informe" }
      : Number.isNaN(km)
        ? { nivel: "er", titulo: "Hodômetro inválido", detalhe: "Só números, até 999.999 km." }
        : km < f.ultimaLeitura
          ? { nivel: "er", titulo: "Hodômetro não cresce", detalhe: `A última leitura é ${num(f.ultimaLeitura)} km.` }
          : { nivel: "ok", titulo: "Hodômetro coerente", detalhe: `${num(km - f.ultimaLeitura)} km desde a última leitura` },
  );
  itens.push(
    e.descricao.length > 255
      ? { nivel: "er", titulo: "Serviço longo demais", detalhe: `${e.descricao.length} de 255 letras` }
      : { nivel: "ne", titulo: "Serviço", detalhe: `${e.descricao.length} de 255 letras` },
  );
  return itens;
}

export const travas = (itens: Item[]) => itens.filter((i) => i.nivel === "er").length;
