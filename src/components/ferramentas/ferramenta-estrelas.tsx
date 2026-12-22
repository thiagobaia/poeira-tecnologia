export function FerramentaEstrelas({
  nota,
  tamanho = "md",
}: {
  nota: number;
  tamanho?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    tamanho === "lg" ? "text-[28px]" : tamanho === "sm" ? "text-[14px]" : "text-[18px]";
  const cheia = Math.round(Math.min(5, Math.max(0, nota)));

  return (
    <span
      className={`inline-flex leading-none ${sizeClass} text-amber-500`}
      aria-label={`${nota.toFixed(1)} de 5`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} aria-hidden>
          {i < cheia ? "★" : "☆"}
        </span>
      ))}
    </span>
  );
}
