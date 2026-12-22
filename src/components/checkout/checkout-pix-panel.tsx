"use client"

import { srcImagemQrPix, type PixQrData } from "@/lib/mp-pix"
import { useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"

type CheckoutPixPanelProps = {
  accountEmail: string
  accountCpf: string | null
  gerando: boolean
  pix: PixQrData | null
  onGerarPix: (cpf: string) => Promise<void>
  /** Pix expirado (servidor ou countdown). */
  expirado?: boolean
  /**
   * Fase 1: botão visível mas ainda não conectado à regeneração idempotente.
   * Fase 2 conecta `onGerarNovoPix`.
   */
  onGerarNovoPix?: () => void
  regeneracaoDisponivel?: boolean
  /** Após identificado/ativado: só resumo discreto. */
  colapsado?: boolean
  statusResumo?: string
}

function formatarCpf(valor: string): string {
  const d = valor.replace(/\D/g, "").slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

function formatarRestante(ms: number): string {
  if (ms <= 0) return "00:00"
  const totalSeg = Math.floor(ms / 1000)
  const h = Math.floor(totalSeg / 3600)
  const m = Math.floor((totalSeg % 3600) / 60)
  const s = totalSeg % 60
  const mm = String(m).padStart(2, "0")
  const ss = String(s).padStart(2, "0")
  if (h > 0) return `${h}:${mm}:${ss}`
  return `${mm}:${ss}`
}

function useCountdown(expiresAt?: string) {
  const [restanteMs, setRestanteMs] = useState<number | null>(() => {
    if (!expiresAt) return null
    const t = new Date(expiresAt).getTime()
    if (Number.isNaN(t)) return null
    return Math.max(0, t - Date.now())
  })

  useEffect(() => {
    if (!expiresAt) {
      setRestanteMs(null)
      return
    }
    const alvo = new Date(expiresAt).getTime()
    if (Number.isNaN(alvo)) {
      setRestanteMs(null)
      return
    }

    const tick = () => setRestanteMs(Math.max(0, alvo - Date.now()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [expiresAt])

  return restanteMs
}

export function CheckoutPixPanel({
  accountEmail,
  accountCpf,
  gerando,
  pix,
  onGerarPix,
  expirado: expiradoProp,
  onGerarNovoPix,
  regeneracaoDisponivel = false,
  colapsado = false,
  statusResumo,
}: CheckoutPixPanelProps) {
  const cpfInicial = (accountCpf ?? "").replace(/\D/g, "")
  const [cpf, setCpf] = useState(
    cpfInicial.length === 11 ? formatarCpf(cpfInicial) : "",
  )
  const [copiado, setCopiado] = useState(false)
  const [mostrarCodigo, setMostrarCodigo] = useState(false)
  const restanteMs = useCountdown(pix?.expiresAt)
  const expirado =
    Boolean(expiradoProp) || (restanteMs !== null && restanteMs <= 0)

  async function handleGerar(e: FormEvent) {
    e.preventDefault()
    const digits = cpf.replace(/\D/g, "")
    if (digits.length !== 11) {
      toast.error("Informe um CPF válido.")
      return
    }
    await onGerarPix(digits)
  }

  async function copiarCodigo() {
    if (!pix?.qrCode || expirado) return
    try {
      await navigator.clipboard.writeText(pix.qrCode)
      setCopiado(true)
      toast.success("Código Pix copiado!")
      window.setTimeout(() => setCopiado(false), 2500)
    } catch {
      toast.error("Não foi possível copiar. Selecione o código manualmente.")
    }
  }

  function handleGerarNovo() {
    if (regeneracaoDisponivel && onGerarNovoPix) {
      onGerarNovoPix()
      return
    }
    toast.message(
      "A regeneração de Pix estará disponível em breve. Por enquanto, aguarde ou volte aos planos.",
    )
  }

  if (colapsado && pix) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-foreground">Pix</p>
          <p className="checkout-typo-aux truncate">
            {statusResumo ?? "Pagamento em processamento"}
          </p>
        </div>
      </div>
    )
  }

  if (pix && (pix.qrCode || pix.qrCodeBase64)) {
    const imgSrc = pix.qrCodeBase64 ? srcImagemQrPix(pix.qrCodeBase64) : ""

    return (
      <div className="space-y-5">
        {restanteMs !== null ? (
          <p
            className={`text-center text-base tabular-nums ${
              expirado
                ? "font-semibold text-[var(--error)]"
                : "checkout-typo-aux"
            }`}
          >
            {expirado
              ? "Este Pix expirou"
              : `Expira em ${formatarRestante(restanteMs)}`}
          </p>
        ) : (
          <p className="checkout-typo-aux text-center">
            Escaneie o QR no app do seu banco
          </p>
        )}

        {imgSrc && !expirado ? (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgSrc}
              alt="QR Code Pix"
              width={280}
              height={280}
              className="rounded-xl bg-[var(--surface)] p-4 shadow-[0_0_0_1px_var(--border)]"
            />
          </div>
        ) : null}

        {pix.qrCode && !expirado ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void copiarCodigo()}
              className="checkout-cta w-full"
            >
              {copiado ? "Código copiado!" : "Copiar código Pix"}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setMostrarCodigo((v) => !v)}
                className="checkout-focus-ring inline-flex min-h-11 items-center rounded-lg px-2 text-[0.9375rem] font-semibold text-accent underline-offset-4 hover:underline"
              >
                {mostrarCodigo ? "Ocultar código" : "Ver código"}
              </button>
            </div>

            {mostrarCodigo ? (
              <textarea
                readOnly
                value={pix.qrCode}
                rows={3}
                className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-foreground"
              />
            ) : null}
          </div>
        ) : null}

        {expirado ? (
          <button
            type="button"
            onClick={handleGerarNovo}
            className="checkout-cta w-full"
          >
            Gerar novo Pix
          </button>
        ) : null}

        <p className="checkout-typo-aux text-center">
          O próximo período exigirá um novo pagamento. Sem fidelidade — você
          paga mês a mês.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={(e) => void handleGerar(e)} className="space-y-4">
      <div className="space-y-1.5">
        <label className="checkout-typo-label" htmlFor="pix-email">
          E-mail
        </label>
        <input
          id="pix-email"
          type="email"
          value={accountEmail}
          readOnly
          className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base text-foreground outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label className="checkout-typo-label" htmlFor="pix-cpf">
          CPF
        </label>
        <input
          id="pix-cpf"
          inputMode="numeric"
          autoComplete="off"
          value={cpf}
          onChange={(e) => setCpf(formatarCpf(e.target.value))}
          placeholder="000.000.000-00"
          className="checkout-focus-ring min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2.5 font-mono text-base text-foreground outline-none focus:border-accent"
        />
      </div>

      <button type="submit" disabled={gerando} className="checkout-cta w-full">
        {gerando ? "Gerando Pix..." : "Gerar Pix"}
      </button>
    </form>
  )
}
