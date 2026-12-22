import { cn } from "@/lib/cn";
import { labelSubSegmento } from "@/lib/nicho";

type BadgeSubSegmentoProps = {
  nicho: string;
  subSegmento?: string | null;
  className?: string;
};

export function BadgeSubSegmento({
  nicho,
  subSegmento,
  className,
}: BadgeSubSegmentoProps) {
  const label = labelSubSegmento(nicho, subSegmento);
  if (!label) return null;
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        className,
      )}
    >
      {label}
    </span>
  );
}
