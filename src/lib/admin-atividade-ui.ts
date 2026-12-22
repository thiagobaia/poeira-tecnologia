import type { LucideIcon } from "lucide-react";
import {
  Ban,
  Bell,
  Briefcase,
  CalendarClock,
  CalendarX,
  Handshake,
  LifeBuoy,
  MessageCircle,
  Package,
  UserPlus,
  Wrench,
} from "lucide-react";

/**
 * Esquema visual compartilhado pela timeline do dashboard e pelo sino:
 * o mesmo tipo de evento tem sempre o mesmo ícone e a mesma cor.
 */
type TomAtividade =
  | "verde"
  | "azul"
  | "amarelo"
  | "laranja"
  | "vermelho"
  | "violeta"
  | "neutro";

const TOM_CLASS: Record<TomAtividade, string> = {
  verde: "bg-emerald-500/12 text-emerald-500",
  azul: "bg-blue-500/12 text-blue-500",
  amarelo: "bg-amber-400/15 text-amber-500",
  laranja: "bg-orange-500/12 text-orange-500",
  vermelho: "bg-red-500/12 text-red-500",
  violeta: "bg-violet-500/12 text-violet-500",
  neutro: "bg-foreground/[0.06] text-muted",
};

type UiAtividade = { label: string; Icon: LucideIcon; className: string };

const TIPOS: Record<string, { label: string; tom: TomAtividade; Icon: LucideIcon }> = {
  NOVA_CONTA: { label: "Nova conta", tom: "verde", Icon: UserPlus },
  COMPRA_FERRAMENTA: { label: "Ferramenta vendida", tom: "azul", Icon: Package },
  NOVO_AFILIADO: { label: "Novo afiliado", tom: "amarelo", Icon: Handshake },
  CONTRATO_SERVICO: { label: "Serviço contratado", tom: "laranja", Icon: Briefcase },
  TRIAL_VENCIDO: { label: "Trial vencido", tom: "vermelho", Icon: CalendarX },
  TRIAL_VENCENDO: { label: "Trial vencendo", tom: "vermelho", Icon: CalendarClock },
  CANCELAMENTO: { label: "Cancelamento", tom: "neutro", Icon: Ban },
  CHAMADO: { label: "Chamado", tom: "violeta", Icon: LifeBuoy },
  PEDIU_CONFIGURACAO: { label: "Pediu configuração", tom: "laranja", Icon: Wrench },
  CONTATO_FRIO_CONVERTIDO: { label: "Contato frio convertido", tom: "verde", Icon: UserPlus },
  NOVO_LEAD: { label: "Novo lead", tom: "azul", Icon: MessageCircle },
};

export function uiDaAtividade(tipo: string): UiAtividade {
  const t = TIPOS[tipo] ?? { label: "Aviso", tom: "neutro" as const, Icon: Bell };
  return { label: t.label, Icon: t.Icon, className: TOM_CLASS[t.tom] };
}
