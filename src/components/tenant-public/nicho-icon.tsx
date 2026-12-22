type NichoKey = "BARBEARIA" | "ACADEMIA" | "PETSHOP" | "ESTETICA" | string;

export function NichoIcon({
  nicho,
  className = "h-10 w-10",
}: {
  nicho: NichoKey;
  className?: string;
}) {
  switch (nicho) {
    case "BARBEARIA":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <path d="M8.12 8.12 20 20M8.12 15.88 20 4" />
        </svg>
      );
    case "ACADEMIA":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M6.5 10.5h-2a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h2" />
          <path d="M17.5 10.5h2a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-2" />
          <path d="M9 12h6" />
          <path d="M10.5 8.5v7M13.5 8.5v7" />
        </svg>
      );
    case "PETSHOP":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <ellipse cx="12" cy="16" rx="4" ry="3.5" />
          <circle cx="7" cy="10" r="2" />
          <circle cx="17" cy="10" r="2" />
          <circle cx="9.5" cy="6.5" r="1.8" />
          <circle cx="14.5" cy="6.5" r="1.8" />
        </svg>
      );
    case "ESTETICA":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" />
          <path d="M5 19c2-2 4.5-3 7-3s5 1 7 3" />
        </svg>
      );
    default:
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 21h18" />
          <path d="M5 21V7l7-4 7 4v14" />
          <path d="M9 21v-6h6v6" />
        </svg>
      );
  }
}
