import { cn } from "@/lib/cn";

type ClienteAvatarSize = "sm" | "md" | "lg";

const sizeClasses: Record<ClienteAvatarSize, string> = {
  sm: "h-9 w-9 text-sm",
  md: "h-11 w-11 text-base",
  lg: "h-16 w-16 text-xl",
};

function getInitials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

type ClienteAvatarProps = {
  nome: string;
  size?: ClienteAvatarSize;
  className?: string;
};

export function ClienteAvatar({
  nome,
  size = "md",
  className,
}: ClienteAvatarProps) {
  const displayNome = nome.trim() || "Cliente";
  const inicial = getInitials(displayNome);

  return (
    <span
      className={cn(
        // Sem foto: iniciais na cor do nicho sobre o fundo suave.
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-semibold text-[var(--accent-text,var(--accent))]",
        sizeClasses[size],
        className,
      )}
      aria-hidden
    >
      {inicial}
    </span>
  );
}
