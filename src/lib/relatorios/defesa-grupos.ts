export const GRUPOS_DEFESA = {
  abastecimentos: "Abastecimentos",
  ordens: "Ordens de serviço",
  multas: "Multas e condutores",
  viagens: "Registros de uso",
  despesas: "Outras despesas",
  anexos: "Anexos (nome e código de conferência)",
  trilha: "Trilha de auditoria",
} as const;
export type GrupoDefesa = keyof typeof GRUPOS_DEFESA;
