import type { NichoValue } from "@/lib/nicho";

export const LEARNING_PAINEL_OPTIONS = [
  { value: "TENANT", label: "Negócio" },
  { value: "DASHBOARD", label: "Cliente" },
  { value: "FERRAMENTAS", label: "Ferramentas" },
  { value: "SERVICOS", label: "Serviços" },
  { value: "AFILIADOS", label: "Afiliados" },
] as const;

export type LearningPainelValue = (typeof LEARNING_PAINEL_OPTIONS)[number]["value"];

export function isLearningPainelValue(value: string): value is LearningPainelValue {
  return LEARNING_PAINEL_OPTIONS.some((option) => option.value === value);
}

export function labelLearningPainel(painel: string): string {
  return (
    LEARNING_PAINEL_OPTIONS.find((option) => option.value === painel)?.label ??
    painel
  );
}

export const APRENDIZADO_NICHO_TABS: {
  value: NichoValue;
  label: string;
  emBreve: boolean;
}[] = [
  { value: "BARBEARIA", label: "Barbearia", emBreve: false },
  { value: "PETSHOP", label: "Petshop", emBreve: false },
  { value: "ACADEMIA", label: "Academia", emBreve: true },
  { value: "ESTETICA", label: "Estética", emBreve: true },
];

export function isAprendizadoNichoAberto(nicho: NichoValue): boolean {
  return nicho === "BARBEARIA" || nicho === "PETSHOP";
}

export function hrefAdminAprendizado(opts?: {
  nicho?: string | null;
  painel?: string | null;
}): string {
  const params = new URLSearchParams();
  if (opts?.nicho && opts.nicho !== "BARBEARIA") {
    params.set("nicho", opts.nicho);
  }
  if (opts?.painel) params.set("painel", opts.painel);
  const qs = params.toString();
  return qs ? `/admin/conteudo?${qs}` : "/admin/conteudo";
}

export function hrefAdminAprendizadoNovo(nicho?: string | null): string {
  if (nicho && nicho !== "BARBEARIA") {
    return `/admin/aprendizado/novo?nicho=${nicho}`;
  }
  return "/admin/aprendizado/novo";
}
