// Modo demonstração (decisão 0012). Só esta entidade fictícia aceita entrada sem senha.
export const DEMO_ENTIDADE = "de300000-0000-4000-8000-000000000001";

export type PerfilDemo = { codigo: string; rotulo: string; resumo: string; fator: boolean; comUnidade: boolean; inicio: string };

export const PERFIS_DEMO = {
  gestor_geral: { codigo: "DMO-0001", rotulo: "Gestor geral da frota", resumo: "Vê e gerencia a frota toda.", fator: true, comUnidade: false, inicio: "/inicio" },
  responsavel_transporte: { codigo: "DMO-0002", rotulo: "Responsável pelo transporte", resumo: "Cuida dos veículos e das viagens da secretaria.", fator: false, comUnidade: true, inicio: "/inicio" },
  motorista: { codigo: "DMO-0003", rotulo: "Motorista", resumo: "Telas do celular: saída, retorno e ocorrência.", fator: false, comUnidade: true, inicio: "/m" },
  controle_interno: { codigo: "DMO-0004", rotulo: "Controle interno", resumo: "Consulta e audita, sem alterar.", fator: true, comUnidade: false, inicio: "/inicio" },
  prefeito: { codigo: "DMO-0005", rotulo: "Prefeito", resumo: "Poucos números, no celular.", fator: false, comUnidade: false, inicio: "/prefeito" },
} satisfies Record<string, PerfilDemo>;

export type PapelDemo = keyof typeof PERFIS_DEMO;

export function perfilLiberado(papel: string, chave: string | undefined): PerfilDemo | null {
  return chave === "1" && Object.hasOwn(PERFIS_DEMO, papel) ? PERFIS_DEMO[papel as PapelDemo] : null;
}
