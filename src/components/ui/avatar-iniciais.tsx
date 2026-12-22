import { cn } from "@/lib/cn";

/** Iniciais de um nome: "Ana Beatriz Moura" → "AM". */
export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

/** Avatar sem foto: iniciais na cor do nicho sobre o fundo suave. */
export function AvatarIniciais({
  nome,
  foto,
  className,
}: {
  nome: string;
  foto?: string | null;
  className?: string;
}) {
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={foto}
        alt=""
        className={cn("size-10 shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-semibold text-[var(--accent-text,var(--accent))]",
        className,
      )}
      aria-hidden
    >
      {iniciais(nome)}
    </span>
  );
}
