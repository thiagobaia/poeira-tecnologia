import { cn } from "@/lib/cn";
import { iniciaisPet } from "@/lib/petshop";
import { normalizeUploadPublicUrl } from "@/lib/upload-public-url";

type PetAvatarSize = "sm" | "md" | "lg" | "xl";

const sizeClass: Record<PetAvatarSize, string> = {
  sm: "h-10 w-10 text-sm",
  md: "h-12 w-12 text-base",
  lg: "h-16 w-16 text-xl",
  xl: "h-24 w-24 text-2xl",
};

type PetAvatarProps = {
  nome: string;
  fotoUrl?: string | null;
  size?: PetAvatarSize;
  className?: string;
};

export function PetAvatar({
  nome,
  fotoUrl,
  size = "md",
  className,
}: PetAvatarProps) {
  const src = normalizeUploadPublicUrl(fotoUrl);
  const displayNome = nome.trim() || "Pet";

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={displayNome}
        className={cn(
          "shrink-0 rounded-full object-cover object-[50%_22%]",
          sizeClass[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        // Sem foto: iniciais na cor do nicho sobre o fundo suave.
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-semibold text-[var(--accent-text,var(--accent))]",
        sizeClass[size],
        className,
      )}
      aria-hidden
    >
      {iniciaisPet(displayNome)}
    </span>
  );
}
