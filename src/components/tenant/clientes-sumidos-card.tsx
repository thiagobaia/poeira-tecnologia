import { mensagemClienteSumido } from "@/lib/clientes-config";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * "N clientes não voltam há X dias" (X do nicho): abre a lista de sumidos, onde cada
 * linha tem o WhatsApp com a mensagem pronta do nicho. Some com N = 0.
 */
export function ClientesSumidosCard({
  total,
  dias,
  href,
  nicho,
  rotuloClientes,
  rodape,
}: {
  total: number;
  /** Limite de "sumido" do nicho (padroes-nicho). */
  dias: number;
  href: string;
  nicho: string | null;
  rotuloClientes: string;
  /** Linha extra embaixo (ex.: Norte em exemplo). */
  rodape?: ReactNode;
}) {
  if (total <= 0) return null;
  const rotulo = total === 1 ? rotuloClientes.replace(/s$/, "") : rotuloClientes;
  return (
    <section
      data-clientes-sumidos
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-foreground">
          {total} {rotulo.toLowerCase()} não {total === 1 ? "volta" : "voltam"} há {dias} dias
        </p>
        <p className="mt-0.5 truncate text-sm text-aco">
          Mensagem pronta: “{mensagemClienteSumido(nicho, "Fulano")}”
        </p>
      </div>
      <Link
        href={href}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        <MessageCircle className="size-4" aria-hidden />
        Chamar no WhatsApp
      </Link>
      </div>
      {rodape}
    </section>
  );
}
