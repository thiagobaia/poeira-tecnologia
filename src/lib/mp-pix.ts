/**
 * Extrai dados de QR Pix da resposta do Payment API (create/get).
 */

export type PixQrData = {
  qrCode: string
  qrCodeBase64: string
  ticketUrl?: string
  expiresAt?: string
}

type MpPaymentPixLike = {
  date_of_expiration?: string | null
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string | null
      qr_code_base64?: string | null
      ticket_url?: string | null
    } | null
  } | null
}

export function extrairPixQrDoPayment(
  data: MpPaymentPixLike | null | undefined,
): PixQrData | null {
  const td = data?.point_of_interaction?.transaction_data
  const qrCode = td?.qr_code?.trim() ?? ""
  const qrCodeBase64 = td?.qr_code_base64?.trim() ?? ""
  if (!qrCode && !qrCodeBase64) return null

  const ticketUrl = td?.ticket_url?.trim() || undefined
  const expiresAt = data?.date_of_expiration?.trim() || undefined

  return {
    qrCode,
    qrCodeBase64,
    ...(ticketUrl ? { ticketUrl } : {}),
    ...(expiresAt ? { expiresAt } : {}),
  }
}

/** src da imagem do QR — aceita base64 puro ou data-URL. */
export function srcImagemQrPix(qrCodeBase64: string): string {
  const raw = qrCodeBase64.trim()
  if (!raw) return ""
  if (raw.startsWith("data:")) return raw
  return `data:image/png;base64,${raw}`
}
