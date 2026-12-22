/** Labels e cores compartilhados do módulo de chamados (todas as views). */

export type AreaIconName =
  | "MessageCircle"
  | "Briefcase"
  | "DollarSign"
  | "Megaphone"
  | "Wrench"
  | "Shield";

export const AREA_CHAMADO_ICON: Record<string, AreaIconName> = {
  SUPORTE: "MessageCircle",
  COMERCIAL: "Briefcase",
  FINANCEIRO: "DollarSign",
  MARKETING: "Megaphone",
  TECNICO: "Wrench",
  ADMIN: "Shield",
};

export const STATUS_CHAMADO_LABEL: Record<string, string> = {
  ABERTO: "Aberto",
  EM_ATENDIMENTO: "Em atendimento",
  AGUARDANDO_CLIENTE: "Aguardando cliente",
  AGUARDANDO_INTERNO: "Aguardando interno",
  RESOLVIDO: "Resolvido",
  FECHADO: "Fechado",
};

export const STATUS_CHAMADO_COR: Record<string, string> = {
  ABERTO:
    "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]",
  EM_ATENDIMENTO: "bg-amber-500/10 text-amber-800 dark:text-amber-200",
  AGUARDANDO_CLIENTE: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  AGUARDANDO_INTERNO: "bg-orange-500/10 text-orange-800 dark:text-orange-200",
  RESOLVIDO: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  FECHADO: "bg-[color-mix(in_srgb,var(--muted)_14%,transparent)] text-muted",
};

/** prioridade no schema ≈ urgência no brief (URGENTE = crítica). */
export const PRIORIDADE_CHAMADO_LABEL: Record<string, string> = {
  BAIXA: "Baixa",
  NORMAL: "Normal",
  ALTA: "Alta",
  URGENTE: "Crítica",
};

export const PRIORIDADE_CHAMADO_COR: Record<string, string> = {
  BAIXA: "bg-[color-mix(in_srgb,var(--muted)_14%,transparent)] text-muted",
  NORMAL:
    "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]",
  ALTA: "bg-amber-500/15 text-amber-900 dark:text-amber-200",
  URGENTE: "bg-red-500/15 text-red-700 dark:text-red-300 font-semibold",
};

export const AREA_CHAMADO_LABEL: Record<string, string> = {
  SUPORTE: "Suporte",
  COMERCIAL: "Comercial",
  FINANCEIRO: "Financeiro",
  MARKETING: "Marketing",
  TECNICO: "Técnico",
  ADMIN: "Admin",
};

export function codigoChamado(id: string): string {
  return `#${id.slice(-6)}`;
}

export function tempoRelativoCurto(data: Date | string): string {
  const ms = Date.now() - new Date(data).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

/** Endereço de um anexo da conversa (guardado em pasta privada; antigos podiam ser um link). */
export function urlDoAnexo(chamadoId: string, mensagemId: string, anexos: string[], n: number): string {
  const a = anexos[n] ?? "";
  return /^https?:\/\//.test(a) ? a : `/api/chamados/${chamadoId}/anexo?m=${encodeURIComponent(mensagemId)}&n=${n}`;
}
export const anexoEhFoto = (nome: string) => /\.(jpe?g|png|webp)$/i.test(nome);
