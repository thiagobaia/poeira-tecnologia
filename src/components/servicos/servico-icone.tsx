import {
  Bot,
  Code,
  Database,
  Globe,
  Layers,
  Layout,
  Palette,
  Rocket,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { iconeServicoValido, type ServicoIconeNome } from "@/lib/servicos-icones";

const MAP: Record<ServicoIconeNome, LucideIcon> = {
  Code,
  Globe,
  Smartphone,
  Layers,
  Sparkles,
  Palette,
  Rocket,
  Wrench,
  Bot,
  Database,
  Layout,
  ShoppingBag,
};

export function ServicoIcone({
  nome,
  className,
}: {
  nome: string | null;
  className?: string;
}) {
  const Icon = MAP[iconeServicoValido(nome)];
  return <Icon className={className} aria-hidden />;
}
