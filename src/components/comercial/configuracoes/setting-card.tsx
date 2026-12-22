import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

type SettingCardProps = {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

/**
 * Sub-card elevado das configurações (card-dentro-do-card).
 */
export function SettingCard({
  title,
  description,
  children,
  footer,
  className,
}: SettingCardProps) {
  return (
    <section
      className={cn(
        "rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-card-elevated)] shadow-[0_1px_3px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.04)]",
        className,
      )}
    >
      <header className="border-b border-[var(--color-border-subtle)] px-5 py-3.5 sm:px-6 sm:py-4">
        <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
        {description ? (
          <p className="mt-0.5 text-[13px] text-muted">{description}</p>
        ) : null}
      </header>
      <div className="space-y-4 p-5 sm:p-6">{children}</div>
      {footer ? (
        <footer className="flex items-center justify-end gap-3 border-t border-[var(--color-border-subtle)] bg-[color-mix(in_srgb,var(--muted)_3%,transparent)] px-5 py-3 sm:px-6">
          {footer}
        </footer>
      ) : null}
    </section>
  );
}

export const configInputClass =
  "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-[15px] text-foreground outline-none transition-colors placeholder:text-muted/60 focus:border-[var(--accent)]/60 focus:ring-2 focus:ring-[var(--accent)]/15";

export const configLabelClass =
  "mb-1.5 block text-[13px] font-medium text-muted";

export const configPrimaryButtonClass =
  "inline-flex items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60";

export const configSecondaryButtonClass =
  "inline-flex items-center justify-center rounded-lg border border-border bg-[var(--color-card)] px-4 py-2 text-[13px] font-medium text-foreground transition-colors hover:border-foreground/25 disabled:opacity-60";
