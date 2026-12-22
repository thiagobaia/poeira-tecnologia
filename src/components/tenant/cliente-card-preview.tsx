"use client";

import { ClienteAvatar } from "@/components/tenant/cliente-avatar";
import { cn } from "@/lib/cn";
import { mascaraTelefoneBR } from "@/lib/phone-mask";

type ClienteCardPreviewProps = {
  nome: string;
  telefone: string;
  className?: string;
};

export function ClienteCardPreview({
  nome,
  telefone,
  className,
}: ClienteCardPreviewProps) {
  const nomeExibicao = nome.trim() || "Nome do cliente";
  const telefoneDigits = telefone.replace(/\D/g, "");
  const telefoneExibicao = telefoneDigits
    ? mascaraTelefoneBR(telefoneDigits)
    : "(00) 00000-0000";

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-card",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-4">
        <ClienteAvatar nome={nomeExibicao} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold text-foreground">
            {nomeExibicao}
          </h3>
          <p
            className={cn(
              "mt-1 text-base tabular-nums",
              telefoneDigits ? "text-muted" : "italic text-aco/60",
            )}
          >
            {telefoneExibicao}
          </p>
        </div>
      </div>
    </article>
  );
}
