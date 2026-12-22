import {
  BedDouble,
  CalendarDays,
  ClipboardList,
  Dog,
  Globe,
  Package,
  PawPrint,
  Repeat,
  ShoppingBag,
  Star,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Ícone de linha de cada módulo (o catálogo de módulos ainda guarda emoji). */
const ICONES: Record<string, LucideIcon> = {
  agenda: CalendarDays,
  atendimentos: ClipboardList,
  clientes: Users,
  tutores: Users,
  pets: PawPrint,
  passeios: Dog,
  hospedagem: BedDouble,
  catalogo: ShoppingBag,
  equipe: UserRound,
  produtos: Package,
  planos: Repeat,
  pacotes: Repeat,
  avaliacoes: Star,
  financeiro: Wallet,
  site: Globe,
};

export function IconeModulo({ id, className }: { id: string; className?: string }) {
  const Icone = ICONES[id] ?? ClipboardList;
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground/[0.06] text-foreground" aria-hidden>
      <Icone className={className ?? "size-[18px]"} strokeWidth={1.9} />
    </span>
  );
}
