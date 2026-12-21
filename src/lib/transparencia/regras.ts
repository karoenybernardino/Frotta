// LAI, pedidos dos titulares e chaves de API. Sem banco.
export const CANAIS = { esic: "e-SIC", ouvidoria: "Ouvidoria", presencial: "Presencial", email: "E-mail" } as const;
export const DECISOES = { atendido: "Atendido", parcial: "Atendido em parte", negado: "Negado" } as const;
export const TIPOS_TITULAR = { acesso: "Acesso aos dados", correcao: "Correção de dado", portabilidade: "Portabilidade", eliminacao: "Eliminação" } as const;
export const RECURSOS_API = ["veiculos", "abastecimentos", "manutencoes", "despesas"] as const;

/** Prazo da LAI: 20 dias, mais 10 se prorrogado. */
export const prazoLai = (prorrogado: boolean) => (prorrogado ? 30 : 20);
export const PRAZO_TITULAR = 15;
