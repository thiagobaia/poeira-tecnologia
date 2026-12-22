"use client";

import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import {
  classificarCobranca,
  cobrancaConfirmadaComoPaga,
  mensagemRecusaMp,
  type TomCobranca,
} from "@/lib/mp-cobranca-status";
import { rotuloBandeiraMp } from "@/lib/mp-labels";
import { usePremiumPagination } from "@/components/ui/premium-pagination";
import { ChevronDown, CreditCard, FileText } from "lucide-react";
import { useState } from "react";

export type HistoricoCobrancaUI =
  | {
      kind: "assinatura";
      id: string;
      planNome: string;
      valor: string;
      status: string;
      mpStatus: string | null;
      criadaEm: string;
      mpPaymentId: string | null;
      metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
      cardLastFour: string | null;
      cardBrand: string | null;
    }
  | {
      kind: "upgrade";
      id: string;
      titulo: string;
      valor: string;
      status: string;
      mpStatus: string | null;
      criadaEm: string;
      mpPaymentId: string | null;
      metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
      cardLastFour: string | null;
      cardBrand: string | null;
    }
  | {
      kind: "evento";
      id: string;
        tipo: "DOWNGRADE_AGENDADO" | "DOWNGRADE_CANCELADO" | "CORTESIA_APLICADA";
      titulo: string;
      criadaEm: string;
    };

const ITENS_POR_PAGINA_OPCOES = [5, 10, 15, 20] as const;

function estiloTom(tom: TomCobranca): {
  dot: string;
  badge: string;
} {
  switch (tom) {
    case "pago":
      return {
        dot: "bg-emerald-500",
        badge: "bg-emerald-500/10 text-emerald-600",
      };
    case "confirmacao":
    case "processando":
      return {
        dot: "bg-amber-500",
        badge: "bg-amber-500/10 text-amber-600",
      };
    case "retry":
      return {
        dot: "bg-sky-500",
        badge: "bg-sky-500/10 text-sky-700",
      };
    case "recusado":
    case "cancelado":
    case "estorno":
      return {
        dot: "bg-red-500",
        badge: "bg-red-500/10 text-red-500",
      };
    case "nao_confirmado":
      return {
        dot: "bg-muted",
        badge: "bg-muted/20 text-muted",
      };
  }
}

function detalheStatus(
  item: Extract<HistoricoCobrancaUI, { kind: "assinatura" | "upgrade" }>,
  tom: TomCobranca,
  metodoAssinatura: "CARTAO" | "PIX" | "BOLETO" | null,
): string | null {
  if (tom === "confirmacao") {
    return "Assinatura autorizada — aguardando confirmação da primeira cobrança no Mercado Pago.";
  }
  if (tom === "retry") {
    const base =
      "Estamos tentando cobrar novamente. O Mercado Pago pode retentar até 4 vezes em cerca de 10 dias.";
    return metodoAssinatura === "CARTAO"
      ? `${base} Você pode trocar o cartão abaixo.`
      : base;
  }
  if (tom === "recusado") {
    return mensagemRecusaMp(item.mpStatus);
  }
  if (tom === "processando") {
    return "Cobrança em processamento. Você receberá um e-mail quando o pagamento for confirmado.";
  }
  if (tom === "estorno") {
    return "Pagamento estornado.";
  }
  if (tom === "nao_confirmado") {
    return "Não há confirmação de pagamento (approved + accredited) para esta cobrança.";
  }
  return null;
}

function metodoLabel(
  item: Extract<HistoricoCobrancaUI, { kind: "assinatura" | "upgrade" }>,
): string {
  if (item.metodoPagamento === "PIX" || item.cardBrand === "pix") return "Pix";
  if (
    item.metodoPagamento === "BOLETO" ||
    item.cardBrand === "bolbradesco" ||
    item.cardBrand === "boleto"
  ) {
    return "Boleto";
  }
  if (item.cardLastFour) {
    return `${rotuloBandeiraMp(item.cardBrand)} ·•••• ${item.cardLastFour}`;
  }
  if (item.cardBrand) return rotuloBandeiraMp(item.cardBrand);
  if (item.metodoPagamento === "CARTAO") return "Cartão";
  return "Pagamento";
}

function formatarDataHora(iso: string): {
  data: string;
  hora: string;
  completo: string;
} {
  const d = new Date(iso);
  const data = d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const hora = d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return { data, hora, completo: `${data} · ${hora}` };
}

function classificarUpgrade(item: Extract<HistoricoCobrancaUI, { kind: "upgrade" }>): {
  rotulo: string;
  tom: TomCobranca;
} {
  // Só entram upgrades ACREDITADO no feed — badge reflete o status real.
  if (item.status === "ACREDITADO" || cobrancaConfirmadaComoPaga(item.mpStatus)) {
    return { rotulo: "Pago", tom: "pago" };
  }
  return classificarCobranca({
    subscriptionStatus: "ATIVA",
    mpStatus: item.mpStatus,
  });
}

export function HistoricoCobrancas({
  items,
  metodoAssinatura = null,
}: {
  items: HistoricoCobrancaUI[];
  /** Método da subscription vigente — controla copy de retry (trocar cartão). */
  metodoAssinatura?: "CARTAO" | "PIX" | "BOLETO" | null;
}) {
  const [itensPorPagina, setItensPorPagina] = useState(5);
  const paginacao = usePremiumPagination(items, itensPorPagina);
  const [abertoId, setAbertoId] = useState<string | null>(
    items.length === 1 ? (items[0]?.id ?? null) : null,
  );

  if (items.length === 0) {
    return (
      <p className="text-base text-muted">Nenhuma cobrança registrada.</p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-border">
        {paginacao.paginatedItems.map((cobrança, index) => {
          const aberto = abertoId === cobrança.id;
          const { data, hora, completo } = formatarDataHora(cobrança.criadaEm);

          if (cobrança.kind === "evento") {
            return (
              <div
                key={cobrança.id}
                className={cn(
                  "border-border bg-background",
                  index > 0 && "border-t",
                )}
              >
                <div className="flex w-full items-center gap-4 px-4 py-4 sm:px-5">
                  <div className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold text-foreground">
                      {cobrança.titulo}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      <span className="sm:hidden">{completo}</span>
                      <span className="hidden sm:inline">
                        {data}
                        <span className="mx-1.5 text-border">·</span>
                        {hora}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            );
          }

          const { rotulo, tom } =
            cobrança.kind === "upgrade"
              ? classificarUpgrade(cobrança)
              : classificarCobranca({
                  subscriptionStatus: cobrança.status,
                  mpStatus: cobrança.mpStatus,
                });
          const estilo = estiloTom(tom);
          const detalhe = detalheStatus(cobrança, tom, metodoAssinatura);
          const meio = metodoLabel(cobrança);
          const titulo =
            cobrança.kind === "upgrade"
              ? cobrança.titulo
              : `Plano ${cobrança.planNome}`;
          const mostrarNota =
            cobrança.kind === "assinatura" &&
            cobrancaConfirmadaComoPaga(cobrança.mpStatus);

          return (
            <div
              key={cobrança.id}
              className={cn(
                "border-border bg-background transition-colors",
                index > 0 && "border-t",
                aberto && "bg-[#1F5C3F]/5",
              )}
            >
              <button
                type="button"
                aria-expanded={aberto}
                onClick={() =>
                  setAbertoId((atual) =>
                    atual === cobrança.id ? null : cobrança.id,
                  )
                }
                className="flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-[#1F5C3F]/5 sm:px-5"
              >
                <div
                  className={cn(
                    "mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full",
                    estilo.dot,
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="truncate text-base font-semibold text-foreground">
                      {titulo}
                    </p>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        estilo.badge,
                      )}
                    >
                      {rotulo}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    <span className="sm:hidden">{completo}</span>
                    <span className="hidden sm:inline">
                      {data}
                      <span className="mx-1.5 text-border">·</span>
                      {hora}
                    </span>
                    <span className="mx-1.5 text-border">·</span>
                    <span className="inline-flex items-center gap-1">
                      <CreditCard
                        className="hidden h-3.5 w-3.5 sm:inline"
                        aria-hidden
                      />
                      {meio}
                    </span>
                  </p>
                </div>
                <p className="shrink-0 text-base font-bold tabular-nums text-foreground">
                  {formatarMoeda(cobrança.valor)}
                </p>
                <ChevronDown
                  className={cn(
                    "h-5 w-5 shrink-0 text-muted transition-transform duration-200",
                    aberto && "rotate-180 text-[#1F5C3F]",
                  )}
                  aria-hidden
                />
              </button>

              <div
                className={cn(
                  "grid transition-[grid-template-rows] duration-200 ease-out",
                  aberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <div className="overflow-hidden">
                  <div className="space-y-4 border-t border-border/60 px-4 py-4 sm:px-5">
                    {detalhe ? (
                      <p className="text-sm text-muted">{detalhe}</p>
                    ) : null}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-border/80 bg-surface/40 px-4 py-3">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted">
                          Data e hora
                        </p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {completo}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border/80 bg-surface/40 px-4 py-3">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted">
                          Forma de pagamento
                        </p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {meio}
                        </p>
                        {cobrança.cardLastFour ? (
                          <p className="mt-0.5 text-xs text-muted">
                            Final {cobrança.cardLastFour} ·{" "}
                            {rotuloBandeiraMp(cobrança.cardBrand)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {cobrança.mpPaymentId ? (
                      <p className="text-xs text-muted">
                        ID Mercado Pago{" "}
                        <span className="font-mono text-foreground/70">
                          {cobrança.mpPaymentId}
                        </span>
                      </p>
                    ) : null}

                    {mostrarNota ? (
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`/api/fatura/${cobrança.id}`}
                          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-[#1F5C3F] hover:text-[#1F5C3F]"
                          download
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FileText className="h-4 w-4" aria-hidden />
                          Baixar nota
                        </a>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label
            htmlFor="historico-itens-por-pagina"
            className="shrink-0 text-sm text-muted"
          >
            Itens por página
          </label>
          <select
            id="historico-itens-por-pagina"
            value={itensPorPagina}
            onChange={(event) =>
              setItensPorPagina(Number(event.target.value))
            }
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-[#1F5C3F]"
          >
            {ITENS_POR_PAGINA_OPCOES.map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </select>
        </div>
        <nav
          className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3"
          aria-label="Paginação do histórico"
        >
          <button
            type="button"
            onClick={paginacao.goToPrevious}
            disabled={paginacao.page <= 1}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-[#1F5C3F] hover:text-[#1F5C3F] disabled:cursor-not-allowed disabled:opacity-45 sm:px-4"
          >
            Anterior
          </button>
          <span className="min-w-0 text-sm font-semibold tabular-nums text-foreground">
            Página {paginacao.page} de {paginacao.totalPages}
          </span>
          <button
            type="button"
            onClick={paginacao.goToNext}
            disabled={paginacao.page >= paginacao.totalPages}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-[#1F5C3F] hover:text-[#1F5C3F] disabled:cursor-not-allowed disabled:opacity-45 sm:px-4"
          >
            Próximo
          </button>
        </nav>
      </div>
    </div>
  );
}
