import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function DashboardBackLink({ href = "/admin" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted transition hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      Voltar para o dashboard
    </Link>
  );
}
