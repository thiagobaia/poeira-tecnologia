/**
 * Regras de quem pode acessar /checkout.
 * Seguro em Client Components (sem Prisma).
 */

import type { EstadoContaCanonico } from "@/lib/estado-conta-canonico"

/**
 * Estados que podem iniciar /checkout (reativar, trocar ou assinar).
 * CANCELADO_COM_ACESSO libera reativação/troca antes do fim do período pago.
 * Bloqueados: ATIVO, AGUARDANDO_CONFIRMACAO, PROVISORIO (+ AGUARDANDO_PIX).
 */
export const ESTADOS_CHECKOUT_PERMITIDOS: readonly EstadoContaCanonico[] = [
  "TRIAL",
  "RECUSADO",
  "VENCIDO",
  "CANCELADO",
  "CANCELADO_COM_ACESSO",
  "NENHUM_PLANO",
] as const

export function podeAcessarCheckout(estado: EstadoContaCanonico): boolean {
  return (ESTADOS_CHECKOUT_PERMITIDOS as readonly string[]).includes(estado)
}

/**
 * Aviso exibido no painel quando o usuário tenta /checkout sem poder.
 */
export function mensagemCheckoutBloqueado(
  estado: EstadoContaCanonico,
  _opts?: { acessoAte?: Date | string | null },
): string {
  switch (estado) {
    case "ATIVO":
      return "Você já tem um plano ativo. Para fazer upgrade ou downgrade, escolha outro plano em Preços.";
    case "AGUARDANDO_CONFIRMACAO":
    case "PROVISORIO":
    case "AGUARDANDO_PIX":
      return "Estamos confirmando seu pagamento. Você poderá fazer um novo checkout se ele for recusado.";
    default:
      return "Você não pode iniciar um novo checkout neste momento.";
  }
}

/** Query param do redirect /dashboard?avisoCheckout=… */
export type AvisoCheckoutQuery =
  | "ATIVO"
  | "AGUARDANDO_CONFIRMACAO"
  | "PROVISORIO"
  | "AGUARDANDO_PIX"

export function avisoCheckoutQueryDeEstado(
  estado: EstadoContaCanonico,
): AvisoCheckoutQuery | null {
  switch (estado) {
    case "ATIVO":
    case "AGUARDANDO_CONFIRMACAO":
    case "PROVISORIO":
    case "AGUARDANDO_PIX":
      return estado
    default:
      return null
  }
}

export function mensagemDeAvisoCheckoutQuery(
  aviso: string | null | undefined,
  opts?: { acessoAte?: Date | string | null },
): string | null {
  if (!aviso) return null
  const estado = aviso as EstadoContaCanonico
  if (!avisoCheckoutQueryDeEstado(estado)) return null
  return mensagemCheckoutBloqueado(estado, opts)
}
