export type DominioStatusUi =
  | "PENDENTE"
  | "PROPAGANDO"
  | "ATIVO"
  | "ERRO"
  | "ERRO_DNS"
  | "DESCONECTADO";

export const DOMINIO_STATUS_META: Record<
  DominioStatusUi,
  { label: string; cor: string; bg: string }
> = {
  ATIVO: { label: "Conectado", cor: "#22c55e", bg: "rgba(34,197,94,0.12)" },
  PENDENTE: {
    label: "Configurando DNS",
    cor: "#eab308",
    bg: "rgba(234,179,8,0.12)",
  },
  PROPAGANDO: {
    label: "Propagando",
    cor: "#3b82f6",
    bg: "rgba(59,130,246,0.12)",
  },
  ERRO: { label: "Erro DNS", cor: "#ef4444", bg: "rgba(239,68,68,0.12)" },
  ERRO_DNS: { label: "Erro DNS", cor: "#ef4444", bg: "rgba(239,68,68,0.12)" },
  DESCONECTADO: {
    label: "Desconectado",
    cor: "#6b7280",
    bg: "rgba(107,114,128,0.12)",
  },
};

export function normalizarStatusUi(status: string): DominioStatusUi {
  if (status === "ERRO" || status === "ERRO_DNS") return "ERRO_DNS";
  if (status === "ATIVO") return "ATIVO";
  if (status === "PROPAGANDO") return "PROPAGANDO";
  if (status in DOMINIO_STATUS_META) return status as DominioStatusUi;
  return "PENDENTE";
}

export function labelStatusDominio(status: string): string {
  return DOMINIO_STATUS_META[normalizarStatusUi(status)].label;
}

export const NICHO_DOMINIO_META: Record<
  string,
  { label: string; icone: "scissors" | "dumbbell" | "paw" | "sparkles" }
> = {
  BARBEARIA: { label: "Barbearia", icone: "scissors" },
  ACADEMIA: { label: "Academia", icone: "dumbbell" },
  PETSHOP: { label: "Pet shop", icone: "paw" },
  ESTETICA: { label: "Estética", icone: "sparkles" },
};
