import { isNichoPetshop } from "@/lib/nicho";
import { PawPrint } from "lucide-react";
import type { ReactNode, SVGProps } from "react";

export function PawIcon({
  size = 24,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className={className}
      {...props}
    >
      <ellipse cx="12" cy="16.2" rx="4.2" ry="3.4" />
      <circle cx="6.6" cy="10" r="2.05" />
      <circle cx="17.4" cy="10" r="2.05" />
      <circle cx="9.2" cy="6.3" r="1.85" />
      <circle cx="14.8" cy="6.3" r="1.85" />
    </svg>
  );
}

export function NichoDecorIcon({
  nicho,
  fallback,
  size = 24,
  className,
}: {
  nicho?: string | null;
  fallback: ReactNode;
  size?: number;
  className?: string;
}) {
  if (isNichoPetshop(nicho)) {
    return <PawPrint size={size} className={className} aria-hidden />;
  }
  return fallback;
}
