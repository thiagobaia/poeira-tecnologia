import { cn } from "@/lib/cn";
import { getServicoIcon } from "@/lib/servico-icons";

type ServicoIconInlineProps = {
  iconeSlug?: string | null;
  imagemUrl?: string | null;
  nome: string;
  size?: number;
  className?: string;
};

export function ServicoIconInline({
  iconeSlug,
  imagemUrl,
  nome,
  size = 24,
  className,
}: ServicoIconInlineProps) {
  const icon = getServicoIcon(iconeSlug);

  if (imagemUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imagemUrl}
        alt=""
        aria-hidden
        className={cn("shrink-0 rounded object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  if (icon) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center text-current [&_svg]:h-full [&_svg]:w-full",
          className,
        )}
        style={{ width: size, height: size }}
        aria-hidden
      >
        {icon.svg}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center text-xs font-semibold text-accent",
        className,
      )}
      aria-hidden
      style={{ width: size, height: size }}
    >
      {nome.charAt(0).toUpperCase()}
    </span>
  );
}
