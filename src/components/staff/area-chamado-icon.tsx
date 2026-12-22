import { AREA_CHAMADO_ICON } from "@/lib/chamados-ui";
import {
  Briefcase,
  DollarSign,
  Megaphone,
  MessageCircle,
  Shield,
  Wrench,
} from "lucide-react";

const ICONS = {
  MessageCircle,
  Briefcase,
  DollarSign,
  Megaphone,
  Wrench,
  Shield,
} as const;

export function AreaChamadoIcon({
  area,
  className = "h-3.5 w-3.5",
}: {
  area: string;
  className?: string;
}) {
  const name = AREA_CHAMADO_ICON[area] ?? "MessageCircle";
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
}
