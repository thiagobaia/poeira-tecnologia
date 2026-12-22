import { CARGO_LABELS } from "@/lib/cargo-nav";
import type { CargoPlataforma } from "@/generated/prisma/client";

type StaffCargoHomeProps = {
  cargo: CargoPlataforma;
  descricao: string;
};

/** Home mínima por cargo — evita 404 após login; conteúdo rico vem nas frentes seguintes. */
export function StaffCargoHome({ cargo, descricao }: StaffCargoHomeProps) {
  const label = CARGO_LABELS[cargo];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-muted">
          Painel {label}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
          Olá — área {label}
        </h1>
        <p className="mt-2 max-w-xl text-[15px] text-muted">{descricao}</p>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-6">
        <div className="mb-3 h-0.5 w-12 rounded-full bg-[var(--marca-operacional)]" />
        <p className="text-[15px] text-foreground">
          Use o menu à esquerda para navegar nas ferramentas deste cargo. Os
          itens de outros cargos (incluindo Suporte) não aparecem aqui.
        </p>
      </div>
    </div>
  );
}
