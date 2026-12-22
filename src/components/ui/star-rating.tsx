import { cn } from "@/lib/cn";

type StarRatingProps = {
  nota: number;
  max?: number;
  size?: "sm" | "md";
};

export function StarRating({ nota, max = 5, size = "md" }: StarRatingProps) {
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={`${nota} de ${max} estrelas`}
      role="img"
    >
      {Array.from({ length: max }, (_, index) => (
        <span
          key={index}
          className={cn(
            size === "sm" ? "text-sm" : "text-base",
            index < nota ? "text-accent" : "text-border",
          )}
        >
          ★
        </span>
      ))}
    </div>
  );
}
