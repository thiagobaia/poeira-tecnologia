"use client";

import { plural } from "@/lib/plural";
import type { AssinaturaItem } from "@/components/tenant/planos/types";
import { cn } from "@/lib/cn";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { RowMenu } from "@/components/ui/row-menu";

type AssinaturaCardProps = {
  assinatura: AssinaturaItem;
  onRenovar: () => void;
  onCancelar: () => void;
  onVerUsos: () => void;
};

const STATUS_LABELS: Record<AssinaturaItem["status"], string> = {
  ATIVA: "Ativa",
  VENCIDA: "Vencida",
  CANCELADA: "Cancelada",
  PENDENTE: "Pendente",
};

export function AssinaturaCard({
  assinatura: a,
  onRenovar,
  onCancelar,
  onVerUsos,
}: AssinaturaCardProps) {
  const limite = a.plano.limiteUsos;
  const pctUso =
    limite != null && limite > 0
      ? Math.min(100, Math.round((a.usosConsumidos / limite) * 100))
      : null;
  const venceu = a.status === "VENCIDA" || (a.diasRestantes != null && a.diasRestantes < 0);
  const perto = !venceu && a.diasRestantes != null && a.diasRestantes <= 7;
  const dias = Math.abs(a.diasRestantes ?? 0);
  const validade =
    a.status === "CANCELADA"
      ? "Cancelada"
      : a.diasRestantes == null
        ? STATUS_LABELS[a.status]
        : a.diasRestantes < 0
          ? `Venceu há ${dias} ${plural(dias, "dia", "dias")}`
          : a.diasRestantes === 0
            ? "Vence hoje"
            : `Vence em ${dias} ${plural(dias, "dia", "dias")}`;

  return (
    <li className={cn("linha-folha flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl px-3 py-3 sm:flex-nowrap", a.status === "CANCELADA" && "opacity-60")}>
      <span className="flex min-w-0 flex-1 basis-56 items-center gap-3">
        <AvatarIniciais nome={a.cliente.nome} />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-medium">{a.cliente.nome}</span>
          <span className="block truncate text-sm text-aco">{a.plano.nome}</span>
        </span>
      </span>
      <span className="order-last w-full sm:order-none sm:w-44">
        <span className="block text-sm text-aco">{limite == null ? "Usa sem limite" : `Usou ${a.usosConsumidos} de ${limite}`}</span>
        {pctUso != null ? (
          <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
            <span className={cn("block h-full rounded-full", pctUso >= 80 ? "bg-[var(--pop)]" : "bg-[var(--accent)]")} style={{ width: `${pctUso}%` }} />
          </span>
        ) : null}
      </span>
      <span className={cn("shrink-0 text-right text-[15px] sm:w-36", venceu ? "font-medium text-status-cancelado" : perto ? "font-medium" : "text-aco")}>{validade}</span>
      <span className={cn("shrink-0 sm:flex sm:w-28 sm:justify-end", !(venceu && a.status !== "CANCELADA") && "max-sm:hidden")}>
        {venceu && a.status !== "CANCELADA" ? (
          <button type="button" onClick={onRenovar} className="btn-tinta">
            Renovar
          </button>
        ) : null}
      </span>
      <span className="shrink-0">
        <RowMenu
          label={`Ações de ${a.cliente.nome}`}
          itens={[
            ...(a.status === "ATIVA" ? [{ label: "Renovar", onSelect: onRenovar }] : []),
            { label: "Ver usos", onSelect: onVerUsos },
            ...(a.status === "ATIVA" ? [{ label: "Cancelar", destrutivo: true, onSelect: onCancelar }] : []),
          ]}
        />
      </span>
    </li>
  );
}
