"use client"

import { BillingFrame } from "@/components/billing"
import { srcImagemQrPix, type PixQrData } from "@/lib/mp-pix"
import {
  AlertCircle,
  Clock,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

/**
 * Pós-checkout — consome `estado` canônico de `/api/checkout/status`.
 * Em AGUARDANDO_*, o status reconcilia Payment/PreApproval no MP.
 * Ao detectar ATIVO → redireciona para /dashboard (celebração no painel).
 */

type EstadoCanonicoApi =
  | "TRIAL"
  | "PROVISORIO"
  | "ATIVO"
  | "AGUARDANDO_PIX"
  | "AGUARDANDO_CONFIRMACAO"
  | "RECUSADO"
  | "CANCELADO_COM_ACESSO"
  | "VENCIDO"
  | "CANCELADO"
  | "NENHUM_PLANO"

type EstadoUi =
  | "aguardando"
  | "provisorio"
  | "aguardando_pix"
  | "rejeitado"
  | "trial"
  | "vencido"
  | "cancelado"
  | "nenhum_plano"
  | "erro"

/** Polling mais agressivo no início — Pix costuma accreditar em segundos. */
const INTERVALOS_POLL_MS = [
  3_000, 4_000, 5_000, 8_000, 12_000, 20_000, 30_000, 60_000,
] as const

/** Bug 5: cliente precisa ler a mensagem antes do redirect automático. */
const REDIRECT_MIN_MS = 30_000

function intervaloPoll(tentativa: number): number {
  const idx = Math.min(tentativa, INTERVALOS_POLL_MS.length - 1)
  return INTERVALOS_POLL_MS[idx]
}

function estadoCanonicoParaUi(estado: EstadoCanonicoApi): EstadoUi | "sucesso" {
  switch (estado) {
    case "ATIVO":
      return "sucesso"
    // CANCELADO_COM_ACESSO no legado não é prova de pagamento desta sessão —
    // pode ser período pago antigo com nova tentativa em voo (Bug 5/6).
    case "CANCELADO_COM_ACESSO":
      return "cancelado"
    case "PROVISORIO":
      return "provisorio"
    case "AGUARDANDO_PIX":
      return "aguardando_pix"
    case "RECUSADO":
      return "rejeitado"
    case "TRIAL":
      return "trial"
    case "VENCIDO":
      return "vencido"
    case "CANCELADO":
      return "cancelado"
    case "NENHUM_PLANO":
      return "nenhum_plano"
    case "AGUARDANDO_CONFIRMACAO":
    default:
      return "aguardando"
  }
}

function formatarExpiracao(iso?: string): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function CardShell({
  children,
  icon,
  iconTone = "accent",
}: {
  children: ReactNode
  icon: ReactNode
  iconTone?: "accent" | "ok" | "warn" | "error"
}) {
  const toneClass =
    iconTone === "ok"
      ? "bg-[color-mix(in_srgb,var(--status-confirmado)_14%,var(--surface))] text-[var(--status-confirmado)]"
      : iconTone === "warn"
        ? "bg-[color-mix(in_srgb,var(--status-aguardando)_14%,var(--surface))] text-[var(--status-aguardando)]"
        : iconTone === "error"
          ? "bg-[color-mix(in_srgb,var(--error)_12%,var(--surface))] text-[var(--error)]"
          : "bg-[color-mix(in_srgb,var(--accent)_14%,var(--surface))] text-accent"

  return (
    <BillingFrame
      className="pagamento-pendente-card checkout-card w-full max-w-[40rem] text-center"
      aria-live="polite"
    >
      <div
        className={`mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-full ${toneClass}`}
      >
        {icon}
      </div>
      {children}
    </BillingFrame>
  )
}

function CtaPainel() {
  return (
    <Link href="/dashboard" className="checkout-cta mt-8 w-full">
      Ir para o painel
    </Link>
  )
}

function CtaSecundario({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className="checkout-focus-ring mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-surface px-6 py-3 text-base font-semibold text-foreground transition-colors hover:bg-[color-mix(in_srgb,var(--concreto)_4%,var(--surface))]"
    >
      {children}
    </Link>
  )
}

export function PagamentoConfirmacaoClient() {
  const [estado, setEstado] = useState<EstadoUi>("aguardando")
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [pix, setPix] = useState<PixQrData | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [segundosRedirect, setSegundosRedirect] = useState<number | null>(null)
  const pixCarregado = useRef(false)
  const redirecionando = useRef(false)
  const sucessoDetectadoEm = useRef<number | null>(null)
  const montadoEm = useRef<number>(Date.now())

  useEffect(() => {
    let cancelled = false
    let tentativas = 0
    const maxTentativas = 40
    let timeoutId: number | undefined
    let redirectTimeoutId: number | undefined
    let countdownIntervalId: number | undefined

    async function carregarPixPendente() {
      if (pixCarregado.current) return
      try {
        const res = await fetch("/api/checkout/pix-pendente")
        if (!res.ok) return
        const data = (await res.json()) as {
          pix?: PixQrData | null
          acreditado?: boolean
        }
        if (cancelled) return
        if (data.acreditado) {
          agendarRedirectSucesso()
          return
        }
        if (data.pix?.qrCode || data.pix?.qrCodeBase64) {
          pixCarregado.current = true
          setPix(data.pix)
        }
      } catch {
        /* opcional */
      }
    }

    function irParaPainelAgora() {
      if (redirecionando.current || cancelled) return
      redirecionando.current = true
      window.location.href = "/dashboard"
    }

    function agendarRedirectSucesso() {
      if (cancelled || redirecionando.current) return
      if (sucessoDetectadoEm.current == null) {
        sucessoDetectadoEm.current = Date.now()
      }
      setEstado("aguardando")
      setMensagem(
        "Pagamento confirmado. Você pode ir ao painel agora ou aguardar o redirecionamento automático.",
      )

      const decorrido = Date.now() - montadoEm.current
      const restante = Math.max(0, REDIRECT_MIN_MS - decorrido)
      const ate = Date.now() + restante

      const tick = () => {
        if (cancelled) return
        const s = Math.max(0, Math.ceil((ate - Date.now()) / 1000))
        setSegundosRedirect(s)
      }
      tick()
      if (countdownIntervalId !== undefined) {
        window.clearInterval(countdownIntervalId)
      }
      countdownIntervalId = window.setInterval(tick, 500)

      if (redirectTimeoutId !== undefined) {
        window.clearTimeout(redirectTimeoutId)
      }
      redirectTimeoutId = window.setTimeout(() => {
        irParaPainelAgora()
      }, restante)
    }

    async function checar() {
      try {
        const res = await fetch("/api/checkout/status")
        if (!res.ok) {
          if (res.status === 401) {
            if (!cancelled) setEstado("erro")
            return
          }
          throw new Error("status")
        }
        const data = (await res.json()) as {
          statusCheckout?:
            | "aguardando"
            | "identificado"
            | "ativado"
            | "expirado"
            | "recusado"
          estado?: EstadoCanonicoApi
          mensagem?: string | null
          confirmado?: boolean
          acessoProvisorio?: boolean
          aguardandoPix?: boolean
          rejeitado?: boolean
          error?: string
        }
        if (cancelled) return

        // Preferência pelo contrato durável; legado como fallback.
        // CANCELADO_COM_ACESSO no legado não dispara redirect de “pagamento ok”.
        const ativadoReal =
          (data.statusCheckout === "ativado" || data.confirmado) &&
          data.estado !== "CANCELADO_COM_ACESSO"

        if (ativadoReal) {
          agendarRedirectSucesso()
          return
        }
        if (data.statusCheckout === "recusado" || data.rejeitado) {
          const msg =
            data.mensagem?.trim() ||
            data.error?.trim() ||
            "Não conseguimos confirmar seu pagamento. Refaça o checkout para continuar usando o sistema."
          setMensagem(msg)
          toast.error(msg)
          setEstado("rejeitado")
          return
        }
        if (data.statusCheckout === "identificado") {
          if (data.mensagem) setMensagem(data.mensagem)
          setEstado("aguardando")
          tentativas += 1
          if (cancelled || redirecionando.current) return
          if (tentativas >= maxTentativas) return
          timeoutId = window.setTimeout(() => {
            void checar()
          }, intervaloPoll(tentativas - 1))
          return
        }
        if (data.statusCheckout === "expirado") {
          setEstado("aguardando_pix")
          void carregarPixPendente()
          // continua polling até terminal ou max
        }

        const estadoCanonico = data.estado
        let ui: EstadoUi | "sucesso"
        if (
          estadoCanonico === "CANCELADO_COM_ACESSO" &&
          (data.statusCheckout === "aguardando" ||
            data.acessoProvisorio ||
            data.aguardandoPix)
        ) {
          // Nova tentativa em voo sob período cancelado — acompanhar, não “sucesso”.
          ui = data.acessoProvisorio
            ? "provisorio"
            : data.aguardandoPix
              ? "aguardando_pix"
              : "aguardando"
        } else if (estadoCanonico) {
          ui = estadoCanonicoParaUi(estadoCanonico)
        } else if (data.confirmado) {
          ui = "sucesso"
        } else if (data.acessoProvisorio) {
          ui = "provisorio"
        } else if (
          data.aguardandoPix ||
          data.statusCheckout === "aguardando"
        ) {
          ui = "aguardando_pix"
        } else if (data.rejeitado) {
          ui = "rejeitado"
        } else {
          ui = "aguardando"
        }

        if (data.mensagem) setMensagem(data.mensagem)
        else if (data.error) setMensagem(data.error)

        if (ui === "sucesso") {
          agendarRedirectSucesso()
          return
        }

        if (ui === "rejeitado") {
          const msg =
            data.mensagem?.trim() ||
            data.error?.trim() ||
            "Não conseguimos confirmar seu pagamento. Refaça o checkout para continuar usando o sistema."
          setMensagem(msg)
          toast.error(msg)
          setEstado("rejeitado")
          return
        }

        if (ui === "vencido" || ui === "cancelado" || ui === "nenhum_plano") {
          setEstado(ui)
          return
        }

        if (ui === "aguardando_pix") {
          void carregarPixPendente()
        }

        setEstado(ui)
      } catch {
        // continua — webhook / reconcile podem atrasar
      }

      tentativas += 1
      if (cancelled || redirecionando.current) return
      if (tentativas >= maxTentativas) return
      timeoutId = window.setTimeout(() => {
        void checar()
      }, intervaloPoll(tentativas - 1))
    }

    void checar()

    return () => {
      cancelled = true
      if (timeoutId !== undefined) window.clearTimeout(timeoutId)
      if (redirectTimeoutId !== undefined) window.clearTimeout(redirectTimeoutId)
      if (countdownIntervalId !== undefined) {
        window.clearInterval(countdownIntervalId)
      }
    }
  }, [])

  async function copiarCodigo() {
    if (!pix?.qrCode) return
    try {
      await navigator.clipboard.writeText(pix.qrCode)
      setCopiado(true)
      toast.success("Código Pix copiado!")
      window.setTimeout(() => setCopiado(false), 2500)
    } catch {
      toast.error("Não foi possível copiar. Selecione o código manualmente.")
    }
  }

  if (estado === "provisorio") {
    return (
      <CardShell
        icon={<ShieldCheck className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">
          Estamos processando seu pagamento
        </h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          Seu acesso já está liberado. Você pode começar a usar o Poeira Tecnologia agora
          mesmo enquanto o Mercado Pago confirma a cobrança.
        </p>
        <p className="mt-5 rounded-xl border border-border bg-[color-mix(in_srgb,var(--concreto)_4%,var(--surface))] px-4 py-3 text-left text-base leading-relaxed text-[var(--concreto)]">
          Se algo der errado com o pagamento, avisamos por e-mail e você não
          perde nada.
        </p>
        <CtaPainel />
      </CardShell>
    )
  }

  if (estado === "aguardando_pix") {
    const imgSrc = pix?.qrCodeBase64 ? srcImagemQrPix(pix.qrCodeBase64) : ""
    const expira = formatarExpiracao(pix?.expiresAt)

    return (
      <CardShell
        iconTone="warn"
        icon={<Clock className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Aguardando pagamento</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          {mensagem ??
            "Pague em qualquer app do seu banco. Assim que confirmarmos, você vai para o painel."}
        </p>

        {imgSrc ? (
          <div className="mt-6 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgSrc}
              alt="QR Code Pix"
              width={200}
              height={200}
              className="rounded-lg border border-border bg-white p-3 shadow-card"
            />
          </div>
        ) : null}

        {pix?.qrCode ? (
          <div className="mt-4 space-y-2 text-left">
            <textarea
              readOnly
              value={pix.qrCode}
              rows={3}
              className="w-full resize-none rounded-lg border border-border bg-[color-mix(in_srgb,var(--concreto)_3%,var(--surface))] px-3 py-2 font-mono text-xs text-foreground"
            />
            <button
              type="button"
              onClick={() => void copiarCodigo()}
              className="checkout-cta w-full"
            >
              {copiado ? "Código copiado!" : "Copiar código Pix"}
            </button>
          </div>
        ) : null}

        {expira ? (
          <p className="checkout-typo-aux mt-3">Válido até {expira}</p>
        ) : null}

        <p className="checkout-typo-aux mt-6">
          Verificando confirmação automaticamente…
        </p>
      </CardShell>
    )
  }

  if (estado === "trial") {
    return (
      <CardShell
        iconTone="ok"
        icon={<ShieldCheck className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Seu trial continua ativo</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          {mensagem ??
            "Você ainda pode usar o sistema no período de teste. Se quiser, refaça o checkout quando estiver pronto."}
        </p>
        <CtaPainel />
        <CtaSecundario href="/precos">Ver planos</CtaSecundario>
      </CardShell>
    )
  }

  if (estado === "rejeitado") {
    return (
      <CardShell
        iconTone="error"
        icon={<XCircle className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Pagamento recusado</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          {mensagem ??
            "Não conseguimos confirmar seu pagamento. Refaça o checkout para continuar usando o sistema."}
        </p>
        <Link href="/precos" className="checkout-cta mt-8 w-full">
          Refazer checkout
        </Link>
      </CardShell>
    )
  }

  if (estado === "vencido") {
    return (
      <CardShell
        iconTone="warn"
        icon={<Clock className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Seu plano venceu</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          {mensagem ?? "Seu plano venceu. Renove para continuar."}
        </p>
        <Link href="/precos" className="checkout-cta mt-8 w-full">
          Renovar
        </Link>
      </CardShell>
    )
  }

  if (estado === "cancelado") {
    return (
      <CardShell
        iconTone="warn"
        icon={<Clock className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Assinatura cancelada</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          {mensagem ??
            "Sua assinatura foi cancelada. Você ainda pode acessar o painel se o período pago estiver vigente, ou escolher um plano para voltar."}
        </p>
        <CtaPainel />
        <CtaSecundario href="/precos">Escolher plano</CtaSecundario>
      </CardShell>
    )
  }

  if (estado === "nenhum_plano") {
    return (
      <CardShell
        iconTone="warn"
        icon={<AlertCircle className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Nenhum plano ativo</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          {mensagem ?? "Nenhum plano ativo. Escolha um plano para começar."}
        </p>
        <Link href="/precos" className="checkout-cta mt-8 w-full">
          Escolher plano
        </Link>
      </CardShell>
    )
  }

  if (estado === "erro") {
    return (
      <CardShell
        iconTone="warn"
        icon={<AlertCircle className="h-7 w-7" strokeWidth={2.5} aria-hidden />}
      >
        <h1 className="checkout-typo-title">Aguardando confirmação</h1>
        <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
          Faça login novamente e acompanhe o status no painel. Você receberá um
          e-mail quando o pagamento for confirmado.
        </p>
        <Link href="/login" className="checkout-cta mt-8 w-full">
          Ir para o login
        </Link>
      </CardShell>
    )
  }

  return (
    <CardShell
      icon={
        segundosRedirect != null ? (
          <ShieldCheck className="h-7 w-7" strokeWidth={2.5} aria-hidden />
        ) : (
          <Loader2
            className="h-7 w-7 animate-spin"
            strokeWidth={2.5}
            aria-hidden
          />
        )
      }
      iconTone={segundosRedirect != null ? "ok" : "accent"}
    >
      <h1 className="checkout-typo-title">
        {segundosRedirect != null
          ? "Pagamento confirmado"
          : "Processando pagamento"}
      </h1>
      <p className="checkout-typo-body mt-4 text-base font-medium text-foreground">
        {mensagem ??
          (segundosRedirect != null
            ? "Tudo certo. Você pode ir ao painel agora ou aguardar o redirecionamento."
            : "Estamos confirmando com o Mercado Pago. Assim que o pagamento for acreditado, você vai para o painel.")}
      </p>
      {segundosRedirect != null ? (
        <p className="checkout-typo-aux mt-6 tabular-nums">
          Redirecionando em {segundosRedirect}s…
        </p>
      ) : (
        <p className="checkout-typo-aux mt-6">Verificando automaticamente…</p>
      )}
      <CtaPainel />
    </CardShell>
  )
}
