/**
 * Regras puras de PaymentAttempt (sem Prisma / sem HTTP).
 */

import type { PaymentAttemptStatus } from "@/generated/prisma/client"

/** Tentativa ainda aberta (única permitida por subscription Pix). */
export function tentativaPixAberta(
  status: PaymentAttemptStatus | string,
): boolean {
  return status === "PENDENTE"
}

export function tentativaPixTerminal(
  status: PaymentAttemptStatus | string,
): boolean {
  return (
    status === "ACREDITADO" ||
    status === "EXPIRADO" ||
    status === "RECUSADO" ||
    status === "CANCELADO"
  )
}

export function chaveIdempotenciaTentativa(attemptId: string): string {
  return `payatt:${attemptId}`
}

export function tentativaExpiradaPorData(
  expiraEm: Date | string | null | undefined,
  agora: Date = new Date(),
): boolean {
  if (!expiraEm) return false
  const t = typeof expiraEm === "string" ? new Date(expiraEm) : expiraEm
  if (Number.isNaN(t.getTime())) return false
  return t.getTime() <= agora.getTime()
}

/** MP indica que o Pix não pode mais ser pago. */
export function mpIndicaPixExpiradoOuCancelado(opts: {
  status?: string | null
  statusDetail?: string | null
}): boolean {
  const s = (opts.status ?? "").trim().toLowerCase()
  const d = (opts.statusDetail ?? "").trim().toLowerCase()
  if (s === "cancelled" || s === "canceled" || s === "rejected") return true
  if (d.includes("expired") || d.includes("expir")) return true
  return false
}

export function deveReutilizarTentativaPix(opts: {
  status: PaymentAttemptStatus | string
  expiraEm?: Date | string | null
  mpPaymentId?: string | null
  agora?: Date
}): boolean {
  if (!tentativaPixAberta(opts.status)) return false
  if (tentativaExpiradaPorData(opts.expiraEm, opts.agora)) return false
  return Boolean(opts.mpPaymentId?.trim())
}

export function deveCriarNovaTentativaAposExpiracao(opts: {
  status: PaymentAttemptStatus | string
  expiraEm?: Date | string | null
  agora?: Date
}): boolean {
  if (opts.status === "EXPIRADO") return true
  if (
    tentativaPixAberta(opts.status) &&
    tentativaExpiradaPorData(opts.expiraEm, opts.agora)
  ) {
    return true
  }
  return false
}
