import { cn } from "@/lib/cn";
import type { PremiumAccentContext } from "@/components/ui/premium-card";
import type { ReactNode } from "react";

export const PREMIUM_TABLE_ACTIONS_COL = "whitespace-nowrap min-w-[8.5rem]";

export const PREMIUM_TABLE_TH = "premium-table-th";
export const PREMIUM_TABLE_TD = "premium-table-td";

type PremiumTableShellProps = {
  context: PremiumAccentContext;
  children: ReactNode;
  className?: string;
};

export function PremiumTableShell({
  context,
  children,
  className,
}: PremiumTableShellProps) {
  return (
    <div
      className={cn(
        "premium-table-shell premium-data-shell text-foreground",
        className,
      )}
      data-accent-context={context}
    >
      <table className="premium-table">{children}</table>
    </div>
  );
}

type PremiumEmptyStateProps = {
  children: ReactNode;
  className?: string;
};

export function PremiumEmptyState({ children, className }: PremiumEmptyStateProps) {
  return (
    <div className={cn("premium-empty-state text-foreground", className)}>
      {children}
    </div>
  );
}
