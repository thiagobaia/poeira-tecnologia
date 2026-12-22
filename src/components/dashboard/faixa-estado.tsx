"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Calendar } from "lucide-react";

/** Espelho serializado de `ResultadoEstadoContaCanonico` — seguro no client. */
export type EstadoCanonicoUi = {
  estado:
    | "TRIAL"
    | "PROVISORIO"
    | "ATIVO"
    | "AGUARDANDO_PIX"
    | "AGUARDANDO_CONFIRMACAO"
    | "RECUSADO"
    | "CANCELADO_COM_ACESSO"
    | "VENCIDO"
    | "CANCELADO"
    | "NENHUM_PLANO";
  mensagem: string | null;
  cta: "refazer checkout" | "renovar" | "atualizar cartão" | "reativar" | null;
  avisoRenovacao?: boolean;
  acessoProvisorioAte?: string | null;
  diasRestantes?: number | null;
  flags?: {
    upgradeEmVoo: boolean;
    downgradeAgendado: boolean;
    trocaMetodoAgendada: boolean;
    reconciliacaoPendente: boolean;
    chargebackDetectado: boolean;
  };
};

export type SeveridadeFaixaEstado =
  | "neutro"
  | "informativo"
  | "atencao"
  | "critico"
  | "convite";

export function derivarSeveridadeFaixaEstado(
  estado: EstadoCanonicoUi,
): SeveridadeFaixaEstado {
  switch (estado.estado) {
    case "ATIVO":
      return estado.avisoRenovacao ? "atencao" : "neutro";
    case "AGUARDANDO_PIX":
    case "AGUARDANDO_CONFIRMACAO":
    case "PROVISORIO":
      return "informativo";
    case "CANCELADO_COM_ACESSO":
      return "atencao";
    case "RECUSADO":
    case "VENCIDO":
    case "CANCELADO":
      return "critico";
    case "TRIAL":
    case "NENHUM_PLANO":
      return "convite";
    default: {
      const _exhaustive: never = estado.estado;
      return _exhaustive;
    }
  }
}

function rotuloCta(cta: NonNullable<EstadoCanonicoUi["cta"]>): string {
  switch (cta) {
    case "refazer checkout":
      return "Refazer checkout";
    case "renovar":
      return "Renovar plano";
    case "atualizar cartão":
      return "Atualizar cartão";
    case "reativar":
      return "Reativar plano";
    default: {
      const _exhaustive: never = cta;
      return _exhaustive;
    }
  }
}

function hrefCta(cta: NonNullable<EstadoCanonicoUi["cta"]>): string {
  if (cta === "atualizar cartão") return "#forma-pagamento";
  return "/precos";
}

const estiloPorSeveridade: Record<
  Exclude<SeveridadeFaixaEstado, "neutro">,
  { border: string; background: string; title: string }
> = {
  informativo: {
    border: "color-mix(in srgb, var(--status-aguardando) 40%, transparent)",
    background:
      "color-mix(in srgb, var(--status-aguardando) 12%, var(--surface))",
    title: "var(--foreground)",
  },
  atencao: {
    border: "color-mix(in srgb, var(--status-aguardando) 45%, transparent)",
    background:
      "color-mix(in srgb, var(--status-aguardando) 14%, var(--surface))",
    title: "var(--foreground)",
  },
  critico: {
    border: "color-mix(in srgb, var(--error) 35%, transparent)",
    background: "color-mix(in srgb, var(--error) 10%, var(--surface))",
    title: "var(--error)",
  },
  convite: {
    border: "color-mix(in srgb, var(--luz-servico) 30%, transparent)",
    background: "color-mix(in srgb, var(--luz-servico) 8%, var(--surface))",
    title: "var(--foreground)",
  },
};

type FaixaEstadoProps = {
  estado: EstadoCanonicoUi;
  /** Método real da assinatura — esconde CTA de cartão para Pix/boleto. */
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
  className?: string;
};

/**
 * Única fonte de mensagem de estado na tela Meu Plano.
 * ATIVO sem avisoRenovacao → não renderiza a faixa de estado,
 * mas ainda pode renderizar flags ortogonais (upgrade/downgrade/etc).
 */
export function FaixaEstado({
  estado,
  metodoPagamento = null,
  className,
}: FaixaEstadoProps) {
  // Recycling/aviso de renovação é conceito de cartão — Pix/boleto não exibem.
  const avisoRenovacaoVisivel =
    !(
      estado.estado === "ATIVO" &&
      estado.avisoRenovacao &&
      metodoPagamento !== "CARTAO"
    ) && Boolean(estado.avisoRenovacao || estado.estado !== "ATIVO");

  const severidade = avisoRenovacaoVisivel
    ? derivarSeveridadeFaixaEstado(estado)
    : "neutro";

  const flags = estado.flags;
  const mensagensFlags: string[] = [];
  // upgradeEmVoo / downgradeAgendado / trocaMetodoAgendada têm blocos
  // dedicados em AbaPlano / FormaPagamento — não empilhar faixa laranja.
  // Em CANCELADO_COM_ACESSO o downgrade some por completo (Bug C).
  if (flags?.reconciliacaoPendente) {
    mensagensFlags.push("Confirmando pagamento com o Mercado Pago…");
  }
  if (flags?.chargebackDetectado) {
    mensagensFlags.push("Detectamos um estorno ou chargeback recente nesta conta.");
  }

  const faixaEstado =
    severidade === "neutro"
      ? null
      : (() => {
          const mensagem =
            estado.mensagem?.trim() ||
            (severidade === "convite"
              ? estado.estado === "TRIAL"
                ? estado.diasRestantes != null
                  ? `Período de teste — ${estado.diasRestantes} dias restantes.`
                  : "Período de teste."
                : "Nenhum plano ativo. Escolha um plano para começar."
              : null);
          if (!mensagem) return null;

          const ctaBruto = estado.cta;
          const ctaGated =
            estado.estado === "NENHUM_PLANO"
              ? null
              : ctaBruto === "atualizar cartão" && metodoPagamento !== "CARTAO"
                ? null
                : ctaBruto;
          const ctaEfetivo =
            ctaGated ??
            (severidade === "convite" ? ("escolher plano" as const) : null);

          const estilo = estiloPorSeveridade[severidade];
          const acessoProvisorioFmt =
            estado.estado === "PROVISORIO" && estado.acessoProvisorioAte
              ? (() => {
                  const d = new Date(estado.acessoProvisorioAte);
                  return Number.isNaN(d.getTime())
                    ? null
                    : d.toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                })()
              : null;

          const rotulo =
            ctaEfetivo === "escolher plano"
              ? "Escolher plano"
              : ctaEfetivo
                ? rotuloCta(ctaEfetivo)
                : null;
          const href =
            ctaEfetivo === "escolher plano"
              ? "/precos"
              : ctaEfetivo
                ? hrefCta(ctaEfetivo)
                : null;

          return (
            <div
              className={cn("mt-6 rounded-xl border p-5 sm:p-6", className)}
              style={{
                borderColor: estilo.border,
                background: estilo.background,
              }}
              role={severidade === "critico" ? "alert" : "status"}
            >
              <p
                className="text-base font-semibold leading-relaxed"
                style={{ color: estilo.title }}
              >
                {mensagem}
              </p>
              {acessoProvisorioFmt ? (
                <p className="mt-2 text-[15px] text-[var(--slate)]">
                  Válido até {acessoProvisorioFmt}.
                </p>
              ) : null}
              {rotulo && href ? (
                <Button
                  href={href}
                  variant="primary"
                  size="sm"
                  className="mt-4 !bg-[var(--luz-servico)] !text-white !shadow-none hover:!bg-[var(--accent-hover)]"
                >
                  {rotulo}
                </Button>
              ) : null}
            </div>
          );
        })();

  if (!faixaEstado && mensagensFlags.length === 0) return null;

  return (
    <>
      {faixaEstado}
      {mensagensFlags.length > 0 ? (
        <ul
          className={cn(
            "mt-4 flex list-none flex-col gap-2 p-0",
            !faixaEstado && "mt-6",
            className,
          )}
          role="status"
          aria-label="Transições em andamento"
        >
          {mensagensFlags.map((msg) => (
            <li
              key={msg}
              className="rounded-xl border px-4 py-3 text-[15px] font-medium leading-relaxed text-[var(--ink)]"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--status-aguardando) 40%, transparent)",
                background:
                  "color-mix(in srgb, var(--status-aguardando) 10%, var(--surface))",
              }}
            >
              {msg}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/** Zona de ciclo: uma linha, mutuamente exclusiva. */
export function ZonaCicloPlano({
  variante,
  dataIso,
  className,
}: {
  variante: "proxima_cobranca" | "acesso_ate" | "venceu_em" | null;
  dataIso: string | null;
  className?: string;
}) {
  if (!variante || !dataIso) return null;
  const data = new Date(dataIso);
  if (Number.isNaN(data.getTime())) return null;

  const rotulo =
    variante === "proxima_cobranca"
      ? "Próxima cobrança"
      : variante === "acesso_ate"
        ? "Acesso até"
        : "Venceu em";

  return (
    <div
      className={cn(
        "mt-6 flex items-center gap-4 rounded-2xl border p-6",
        className,
      )}
      style={{
        borderColor: "color-mix(in srgb, var(--luz-servico) 20%, transparent)",
        background: "color-mix(in srgb, var(--luz-servico) 5%, var(--surface))",
      }}
    >
      <div
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
        style={{
          background: "color-mix(in srgb, var(--luz-servico) 15%, transparent)",
        }}
      >
        <Calendar
          className="h-6 w-6"
          style={{ color: "var(--luz-servico)" }}
          aria-hidden
        />
      </div>
      <div>
        <p className="text-base font-medium text-[var(--slate)]">{rotulo}</p>
        <p className="mt-1 text-base font-semibold text-[var(--ink)]">
          {data.toLocaleDateString("pt-BR")}
        </p>
      </div>
    </div>
  );
}
