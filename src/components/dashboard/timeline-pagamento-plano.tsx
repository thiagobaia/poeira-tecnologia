"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { SnapshotTimelinePagamento } from "@/lib/timeline-pagamento";
import {
  derivarModoApresentacaoPagamento,
  snapshotTimelineEhTentativaRecusada,
} from "@/lib/timeline-pagamento";
import { Check, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** Polling alinhado ao rate limit do endpoint (12s). */
const INTERVALOS_POLL_MS = [
  12_000, 15_000, 20_000, 30_000, 45_000, 60_000,
] as const;

function intervaloPoll(tentativa: number): number {
  const idx = Math.min(tentativa, INTERVALOS_POLL_MS.length - 1);
  return INTERVALOS_POLL_MS[idx]!;
}

function formatarHora(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatarDataHora(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatarDiaMes(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
}

function formatarDataCurta(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

type EtapaStatus = "done" | "active" | "pending" | "error" | "warning";

type EtapaTimeline = {
  id: string;
  label: string;
  status: EtapaStatus;
  timestamp: string | null;
};

function montarEtapas(snapshot: SnapshotTimelinePagamento): EtapaTimeline[] {
  const checkoutEm = formatarDataHora(snapshot.criadaEm);
  const processandoEm = formatarDataHora(
    snapshot.acessoProvisorioIniciadoEm ?? snapshot.criadaEm,
  );
  const resultadoEm = formatarDataHora(
    snapshot.canceladaEm ??
      (snapshot.estado === "ATIVO"
        ? (snapshot.confirmadoEm ?? snapshot.ultimaAtualizacao)
        : null),
  );
  const proximaDiaMes = formatarDiaMes(snapshot.proximaCobranca);

  const ehPixOuBoleto =
    snapshot.estado === "AGUARDANDO_PIX" ||
    snapshot.metodoPagamento === "PIX" ||
    snapshot.metodoPagamento === "BOLETO";
  const ehCartao = snapshot.metodoPagamento === "CARTAO";

  const checkout: EtapaTimeline = {
    id: "checkout",
    label: "Checkout iniciado",
    status: "done",
    timestamp: checkoutEm,
  };

  if (snapshot.estado === "AGUARDANDO_PIX") {
    return [
      checkout,
      {
        id: "pix",
        label: "Aguardando pagamento",
        status: "active",
        timestamp: processandoEm,
      },
      {
        id: "resultado",
        label: "Resultado",
        status: "pending",
        timestamp: null,
      },
    ];
  }

  if (
    snapshot.estado === "PROVISORIO" ||
    snapshot.estado === "AGUARDANDO_CONFIRMACAO"
  ) {
    return [
      checkout,
      {
        id: "processando",
        label: ehPixOuBoleto
          ? "Aguardando pagamento"
          : "Pagamento em processamento",
        status: "active",
        timestamp: processandoEm,
      },
      {
        id: "resultado",
        label: "Em análise",
        status: "warning",
        timestamp: formatarDataHora(snapshot.ultimaAtualizacao),
      },
    ];
  }

  if (snapshot.estado === "ATIVO") {
    if (ehPixOuBoleto) {
      const rotuloMetodo =
        snapshot.metodoPagamento === "BOLETO" ? "Boleto" : "Pix";
      const labelConfirmado = proximaDiaMes
        ? `Confirmado · próxima cobrança manual em ${proximaDiaMes}`
        : "Confirmado";
      const pagoEm = formatarDataHora(
        snapshot.confirmadoEm ??
          snapshot.acessoProvisorioIniciadoEm ??
          snapshot.criadaEm,
      );
      return [
        checkout,
        {
          id: "processando",
          label: `Pagamento via ${rotuloMetodo}`,
          status: "done",
          timestamp: pagoEm,
        },
        {
          id: "resultado",
          label: labelConfirmado,
          status: "done",
          timestamp: pagoEm ?? resultadoEm,
        },
      ];
    }

    if (ehCartao) {
      const labelConfirmado = proximaDiaMes
        ? `Confirmado · renovação automática em ${proximaDiaMes}`
        : "Confirmado";
      const autorizadoIso =
        snapshot.acessoProvisorioIniciadoEm ?? snapshot.criadaEm;
      const autorizadoEm = formatarDataHora(autorizadoIso);
      const cobradoEm = snapshot.acessoProvisorioIniciadoEm
        ? (formatarDataHora(snapshot.confirmadoEm) ??
          resultadoEm ??
          autorizadoEm)
        : autorizadoEm;
      return [
        checkout,
        {
          id: "autorizado",
          label: "Cartão autorizado",
          status: "done",
          timestamp: autorizadoEm,
        },
        {
          id: "cobranca",
          label: "Cobrança aprovada",
          status: "done",
          timestamp: cobradoEm,
        },
        {
          id: "resultado",
          label: labelConfirmado,
          status: "done",
          timestamp: cobradoEm,
        },
      ];
    }

    return [
      checkout,
      {
        id: "processando",
        label: "Pagamento em processamento",
        status: "done",
        timestamp: processandoEm,
      },
      {
        id: "resultado",
        label: "Confirmado",
        status: "done",
        timestamp: resultadoEm,
      },
    ];
  }

  // Fallback — estados sem tentativa viva (não usado no modo processando)
  return [
    checkout,
    {
      id: "processando",
      label: "Pagamento em processamento",
      status: "pending",
      timestamp: null,
    },
    {
      id: "resultado",
      label: "Resultado",
      status: "pending",
      timestamp: null,
    },
  ];
}

function Dot({ status }: { status: EtapaStatus }) {
  if (status === "active") {
    return (
      <span className="relative flex h-4 w-4 items-center justify-center">
        <span
          className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50"
          style={{ background: "var(--status-aguardando)" }}
        />
        <span
          className="relative h-3.5 w-3.5 rounded-full border-2"
          style={{
            borderColor: "var(--status-aguardando)",
            background: "var(--status-aguardando)",
          }}
        />
      </span>
    );
  }
  if (status === "done") {
    return (
      <span
        className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white"
        style={{ background: "var(--status-confirmado)" }}
      >
        ✓
      </span>
    );
  }
  if (status === "error") {
    return (
      <span
        className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white"
        style={{ background: "var(--error)" }}
      >
        ✕
      </span>
    );
  }
  if (status === "warning") {
    return (
      <span
        className="flex h-4 w-4 items-center justify-center rounded-full border-2"
        style={{
          borderColor: "var(--status-aguardando)",
          background:
            "color-mix(in srgb, var(--status-aguardando) 18%, var(--surface))",
        }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: "var(--status-aguardando)" }}
        />
      </span>
    );
  }
  return (
    <span className="h-4 w-4 rounded-full border-2 border-border bg-surface" />
  );
}

function LinhaConfirmadoRecente({ confirmadoEm }: { confirmadoEm: string }) {
  const data = formatarDataCurta(confirmadoEm) ?? formatarDataHora(confirmadoEm);
  return (
    <p
      className="mt-6 flex items-center gap-2 text-sm text-muted"
      role="status"
    >
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
        style={{ background: "var(--status-confirmado)" }}
        aria-hidden
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      <span>
        Pagamento confirmado
        {data ? (
          <>
            {" "}
            em <time dateTime={confirmadoEm}>{data}</time>
          </>
        ) : null}
      </span>
    </p>
  );
}

/**
 * Bloco único de acompanhamento no Meu Plano.
 * Recebe o snapshot (estado canônico serializado + confirmação) e deriva
 * o que renderizar — sem prop booleana de visibilidade.
 */
export function TimelinePagamentoPlano({
  initialSnapshot,
  onSnapshotChange,
}: {
  initialSnapshot: SnapshotTimelinePagamento;
  onSnapshotChange?: (snapshot: SnapshotTimelinePagamento) => void;
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [atualizando, setAtualizando] = useState(false);
  const [cooldownAte, setCooldownAte] = useState<number | null>(null);
  const pollTentativa = useRef(0);
  const atualizandoRef = useRef(false);
  const onSnapshotChangeRef = useRef(onSnapshotChange);
  onSnapshotChangeRef.current = onSnapshotChange;

  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  useEffect(() => {
    if (cooldownAte == null) return;
    const restante = cooldownAte - Date.now();
    if (restante <= 0) {
      setCooldownAte(null);
      return;
    }
    const t = window.setTimeout(() => setCooldownAte(null), restante);
    return () => window.clearTimeout(t);
  }, [cooldownAte]);

  const modo = derivarModoApresentacaoPagamento(
    snapshot.estado,
    snapshot.confirmadoEm,
    {
      mpStatus: snapshot.mpStatus,
      // Usa o relógio do snapshot (SSR / última sync) — evita mismatch de hydration.
      agora: new Date(snapshot.ultimaAtualizacao),
      aindaProcessando: snapshot.aindaProcessando,
    },
  );

  const consultarMpRef = useRef<(opts?: { silencioso?: boolean }) => Promise<void>>(
    async () => {},
  );

  consultarMpRef.current = async (opts?: { silencioso?: boolean }) => {
    if (atualizandoRef.current) return;
    if (!opts?.silencioso) {
      const emCooldown = cooldownAte != null && cooldownAte > Date.now();
      if (emCooldown) return;
    }
    atualizandoRef.current = true;
    if (!opts?.silencioso) setAtualizando(true);
    try {
      const res = await fetch("/api/dashboard/assinatura/atualizar", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        retryAfterMs?: number;
        snapshot?: SnapshotTimelinePagamento | null;
        outcome?: string;
      };

      if (data.snapshot) {
        setSnapshot(data.snapshot);
        onSnapshotChangeRef.current?.(data.snapshot);
      }

      if (res.status === 429) {
        const retry = data.retryAfterMs ?? 12_000;
        setCooldownAte(Date.now() + retry);
        if (!opts?.silencioso) {
          toast.message(
            data.error?.trim() ||
              "Aguarde alguns segundos antes de atualizar de novo.",
          );
        }
        return;
      }

      if (!res.ok) {
        if (!opts?.silencioso) {
          toast.error(
            data.error?.trim() ||
              "Não foi possível atualizar as informações. Tente novamente.",
          );
        }
        return;
      }

      setCooldownAte(Date.now() + 12_000);

      if (opts?.silencioso) return;

      if (data.snapshot?.aindaProcessando) {
        toast.message(
          `Ainda em processamento · última checagem ${formatarHora(data.snapshot.ultimaAtualizacao) ?? "agora"}`,
        );
      } else if (data.snapshot?.estado === "ATIVO") {
        toast.success("Pagamento confirmado.");
      } else if (
        data.snapshot?.estado === "RECUSADO" ||
        snapshotTimelineEhTentativaRecusada(data.snapshot)
      ) {
        toast.error("Pagamento recusado.");
      } else {
        toast.success("Informações atualizadas.");
      }
    } catch {
      if (!opts?.silencioso) {
        toast.error("Erro ao consultar o pagamento. Tente novamente.");
      }
    } finally {
      atualizandoRef.current = false;
      setAtualizando(false);
    }
  };

  // Polling só em AGUARDANDO/PROCESSANDO.
  useEffect(() => {
    if (modo !== "processando") {
      pollTentativa.current = 0;
      return;
    }

    let cancelled = false;
    let timer: number | undefined;

    function agendar() {
      const delay = intervaloPoll(pollTentativa.current);
      timer = window.setTimeout(() => {
        if (cancelled) return;
        void (async () => {
          await consultarMpRef.current({ silencioso: true });
          if (cancelled) return;
          pollTentativa.current += 1;
          agendar();
        })();
      }, delay);
    }

    agendar();
    return () => {
      cancelled = true;
      if (timer != null) window.clearTimeout(timer);
    };
  }, [modo, snapshot.subscriptionId]);

  if (modo === "oculto") return null;

  if (modo === "confirmado_recente" && snapshot.confirmadoEm) {
    return <LinhaConfirmadoRecente confirmadoEm={snapshot.confirmadoEm} />;
  }

  // RECUSADO: mensagem + CTA ficam só na <FaixaEstado /> — não repetir aqui.
  if (modo === "recusado") {
    return null;
  }

  // processando — timeline completa + botão
  const etapas = montarEtapas(snapshot);
  const emCooldown = cooldownAte != null && cooldownAte > Date.now();
  const ultimaHora = formatarHora(snapshot.ultimaAtualizacao);

  return (
    <div className="mt-6 rounded-2xl border border-border/80 bg-gradient-to-br from-foreground/[0.02] to-transparent p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            Acompanhe seu pagamento
          </p>
          <p className="mt-1 text-sm text-muted">
            Status da tentativa em tempo real com o Mercado Pago.
          </p>
        </div>
      </div>

      <ol className="mt-6 space-y-0">
        {etapas.map((etapa, index) => {
          const isLast = index === etapas.length - 1;
          const linhaAtiva =
            etapa.status === "done" ||
            etapa.status === "active" ||
            etapa.status === "error" ||
            etapa.status === "warning";

          return (
            <li key={etapa.id} className="relative flex gap-4 pb-6 last:pb-0">
              {!isLast ? (
                <span
                  className={cn(
                    "absolute left-[7px] top-4 h-[calc(100%-8px)] w-px",
                    !linhaAtiva && "bg-border",
                  )}
                  style={
                    linhaAtiva
                      ? {
                          background:
                            "color-mix(in srgb, var(--luz-servico, #1F5C3F) 40%, transparent)",
                        }
                      : undefined
                  }
                  aria-hidden
                />
              ) : null}
              <div className="relative z-[1] mt-0.5 shrink-0">
                <Dot status={etapa.status} />
              </div>
              <div className="min-w-0 flex-1 pt-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      etapa.status === "pending" && "text-muted",
                      (etapa.status === "done" && etapa.id !== "resultado") ||
                        etapa.status === "warning"
                        ? "text-foreground"
                        : null,
                    )}
                    style={
                      etapa.status === "active"
                        ? { color: "var(--status-aguardando)" }
                        : etapa.status === "error"
                          ? { color: "var(--error)" }
                          : etapa.status === "done" && etapa.id === "resultado"
                            ? { color: "var(--status-confirmado)" }
                            : undefined
                    }
                  >
                    {etapa.label}
                    {etapa.status === "active" ? (
                      <Loader2
                        className="ml-2 inline h-3.5 w-3.5 animate-spin"
                        style={{ color: "var(--status-aguardando)" }}
                        aria-hidden
                      />
                    ) : null}
                    {etapa.status === "done" && etapa.id === "resultado"
                      ? " ✅"
                      : null}
                    {etapa.status === "error" ? " ❌" : null}
                  </p>
                  {etapa.timestamp ? (
                    <time className="text-xs tabular-nums text-muted">
                      {etapa.timestamp}
                    </time>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-2 flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          {ultimaHora
            ? `Última atualização: ${ultimaHora}`
            : "Última atualização: —"}
          {snapshot.aindaProcessando ? (
            <span
              className="ml-2"
              style={{ color: "var(--status-aguardando)" }}
            >
              · Ainda em processamento
            </span>
          ) : null}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={atualizando || emCooldown}
          onClick={() => void consultarMpRef.current()}
          className="gap-2"
        >
          {atualizando ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden />
          )}
          {atualizando ? "Consultando…" : "Atualizar informações"}
        </Button>
      </div>
    </div>
  );
}

/** Compat: renderiza só se o snapshot existir; visibilidade vem do modo derivado. */
export function AcompanhamentoPagamentoMeuPlano({
  snapshot,
  onSnapshotChange,
}: {
  /** Retorno serializado de `estadoContaCanonico` + dados da tentativa/confirmação. */
  snapshot: SnapshotTimelinePagamento | null;
  onSnapshotChange?: (snapshot: SnapshotTimelinePagamento) => void;
}) {
  if (!snapshot) return null;
  return (
    <TimelinePagamentoPlano
      initialSnapshot={snapshot}
      onSnapshotChange={onSnapshotChange}
    />
  );
}
