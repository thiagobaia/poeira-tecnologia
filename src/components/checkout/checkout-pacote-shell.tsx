"use client"

import { CheckoutPixPanel } from "@/components/checkout/checkout-pix-panel"
import { CheckoutSucessoCard } from "@/components/checkout/checkout-sucesso-card"
import { PremiumPageCard } from "@/components/ui/premium-card"
import { useCheckoutStatusPoll } from "@/hooks/use-checkout-status-poll"
import { dispararConfeteUmaVez } from "@/lib/checkout-confete"
import { formatarMoeda } from "@/lib/format"
import { getMpDeviceSessionId, ensureMpSecurityScript } from "@/lib/mp-device"
import type { PixQrData } from "@/lib/mp-pix"
import { CreditCard, Loader2, QrCode, ShieldCheck } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

export type CheckoutPacoteItem = {
  pacoteId: string
  nome: string
  quantidade: number
  precoMensal: number
  valorProporcional: number
}

export type CheckoutPacoteInfo = {
  subscriptionId: string
  itens: CheckoutPacoteItem[]
  valorProporcional: number
  valorMensalAcrescimo: number
  valorMensalAtual: number
  valorMensalNovo: number
  diasRestantes: number
  renovaEm: string | null
  renovaEmFmt: string
  planoNome: string
}

type Props = {
  compra: CheckoutPacoteInfo
  accountEmail: string
  accountCpf: string | null
  mpPublicKey: string
}

type MercadoPagoBricksFormData = Record<string, unknown>

declare global {
  interface Window {
    MercadoPago?: new (
      publicKey: string,
      options?: { locale?: string },
    ) => {
      bricks: () => {
        create: (
          brick: string,
          container: string,
          settings: Record<string, unknown>,
        ) => Promise<{ unmount?: () => void } | unknown>
      }
    }
  }
}

function getBrickTheme() {
  return "default"
}

function loadMercadoPagoSdk(): Promise<void> {
  if (window.MercadoPago) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.mercadopago.com/js/v2"]',
    )
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true })
      existing.addEventListener("error", () => reject(new Error("MP SDK failed")), {
        once: true,
      })
      return
    }
    const script = document.createElement("script")
    script.src = "https://sdk.mercadopago.com/js/v2"
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("MP SDK failed"))
    document.head.appendChild(script)
  })
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function CheckoutPacoteShell({
  compra,
  accountEmail,
  accountCpf,
  mpPublicKey,
}: Props) {
  const confeteDisparado = useRef(false)
  const submitLock = useRef(false)
  const metodoRef = useRef<"cartao" | "pix" | null>(null)
  const cardBrickController = useRef<{ unmount?: () => void } | null>(null)
  const cardMontadoParaValor = useRef<number | null>(null)

  const [metodo, setMetodo] = useState<"cartao" | "pix" | null>(null)
  const [cardVisivelUmaVez, setCardVisivelUmaVez] = useState(false)
  const [bricksCarregado, setBricksCarregado] = useState(false)
  const [cartaoEnviado, setCartaoEnviado] = useState(false)
  const [pixData, setPixData] = useState<PixQrData | null>(null)
  const [gerandoPix, setGerandoPix] = useState(false)
  const [trocandoMetodo, setTrocandoMetodo] = useState(false)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [subscriptionId, setSubscriptionId] = useState<string | null>(
    compra.subscriptionId,
  )
  const [pagamentoEmAndamento, setPagamentoEmAndamento] = useState(false)
  const [sucessoLocal, setSucessoLocal] = useState(false)

  metodoRef.current = metodo

  const pixGerado = Boolean(pixData?.qrCode || pixData?.qrCodeBase64)
  const pollAtivo =
    Boolean(subscriptionId || attemptId) &&
    (pixGerado || pagamentoEmAndamento || cartaoEnviado) &&
    !sucessoLocal

  const { statusUi, statusDuravel, setStatusUi, verificarPagamento, verificandoManual } =
    useCheckoutStatusPoll({
      attemptId,
      subscriptionId,
      ativo: pollAtivo,
    })

  const concluido = sucessoLocal || statusDuravel === "ativado"
  const metodosBloqueados =
    concluido || cartaoEnviado || trocandoMetodo
  const valorCobrar = Number(compra.valorProporcional.toFixed(2))
  const rotuloPacotes =
    compra.itens.length === 1
      ? compra.itens[0]!.nome
      : `${compra.itens.length} pacotes`

  useEffect(() => {
    ensureMpSecurityScript()
  }, [])

  useEffect(() => {
    if (!concluido || confeteDisparado.current) return
    confeteDisparado.current = true
    if (!prefersReducedMotion()) dispararConfeteUmaVez()
  }, [concluido])

  useEffect(() => {
    if (!cardVisivelUmaVez) return
    if (cardMontadoParaValor.current === valorCobrar) return

    let cancelled = false

    async function montarCardBrick() {
      try {
        ensureMpSecurityScript()
        await loadMercadoPagoSdk()
      } catch {
        if (!cancelled) toast.error("Erro ao carregar Mercado Pago.")
        return
      }
      if (cancelled || !window.MercadoPago) return

      try {
        cardBrickController.current?.unmount?.()
      } catch {
        /* ignore */
      }
      cardBrickController.current = null

      const container = document.getElementById("mp-card-bricks-pacote")
      if (container) container.innerHTML = ""
      setBricksCarregado(false)

      const mp = new window.MercadoPago(mpPublicKey, { locale: "pt-BR" })
      const bricksBuilder = mp.bricks()
      const theme = getBrickTheme()
      const valorNoMount = valorCobrar

      try {
        const controller = await bricksBuilder.create(
          "cardPayment",
          "mp-card-bricks-pacote",
          {
            initialization: {
              amount: valorNoMount,
              payer: { email: accountEmail },
            },
            customization: {
              visual: { style: { theme } },
            },
            callbacks: {
              onReady: () => {
                if (!cancelled) {
                  cardMontadoParaValor.current = valorNoMount
                  setBricksCarregado(true)
                }
              },
              onSubmit: async (formData: MercadoPagoBricksFormData) => {
                if (metodoRef.current !== "cartao") {
                  throw new Error("metodo_invalido")
                }
                if (submitLock.current) {
                  toast.error("Pagamento já em processamento. Aguarde.")
                  throw new Error("double_submit")
                }
                submitLock.current = true
                setStatusUi("gerando_cobranca")
                try {
                  const res = await fetch("/api/dashboard/pacotes/comprar", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      itens: compra.itens.map((i) => ({
                        pacoteId: i.pacoteId,
                        quantidade: i.quantidade,
                      })),
                      metodo: "CARTAO",
                      formData,
                      deviceSessionId: getMpDeviceSessionId(),
                    }),
                  })
                  const result = (await res.json().catch(() => ({}))) as {
                    error?: string
                    status?: string
                    message?: string
                    attemptId?: string
                    subscriptionId?: string
                  }

                  if (!res.ok || result.status === "rejected") {
                    submitLock.current = false
                    toast.error(
                      result.error ??
                        "O pagamento do pacote foi recusado.",
                    )
                    setStatusUi("recusado")
                    return
                  }

                  if (result.status === "approved") {
                    setSucessoLocal(true)
                    setStatusUi("ativado")
                    setPagamentoEmAndamento(false)
                    setCartaoEnviado(true)
                    submitLock.current = false
                    toast.success(result.message ?? "Pacote ativado.")
                    return
                  }

                  if (result.subscriptionId) {
                    setSubscriptionId(result.subscriptionId)
                  }
                  if (result.attemptId) setAttemptId(result.attemptId)
                  setCartaoEnviado(true)
                  setPagamentoEmAndamento(true)
                  setStatusUi("aguardando")
                  toast.message(
                    result.message ??
                      "Estamos confirmando o pagamento. Aguarde.",
                  )
                } catch (err) {
                  if (
                    err instanceof Error &&
                    err.message === "double_submit"
                  ) {
                    throw err
                  }
                  submitLock.current = false
                  setStatusUi("falha_comunicacao")
                  toast.error("Erro ao processar o pagamento. Tente novamente.")
                  throw err
                }
              },
              onError: (error: unknown) => {
                console.error("MP Card Brick (pacote) error:", error)
              },
            },
          },
        )
        if (!cancelled) {
          cardBrickController.current =
            controller && typeof controller === "object"
              ? (controller as { unmount?: () => void })
              : null
          cardMontadoParaValor.current = valorNoMount
        }
      } catch (err) {
        console.error("[checkout-pacote] Falha ao montar Card Brick", err)
        if (!cancelled) {
          toast.error("Erro ao carregar formulário de cartão.")
          cardMontadoParaValor.current = null
        }
      }
    }

    void montarCardBrick()
    return () => {
      cancelled = true
    }
  }, [
    cardVisivelUmaVez,
    valorCobrar,
    mpPublicKey,
    accountEmail,
    compra.itens,
    setStatusUi,
  ])

  async function chamarPix(opts?: { forcarNovoPix?: boolean }) {
    if (submitLock.current) {
      toast.error("Pagamento já em processamento. Aguarde.")
      return
    }
    submitLock.current = true
    setStatusUi("gerando_cobranca")
    try {
      const res = await fetch("/api/dashboard/pacotes/comprar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: compra.itens.map((i) => ({
            pacoteId: i.pacoteId,
            quantidade: i.quantidade,
          })),
          metodo: "PIX",
          forcarNovoPix: opts?.forcarNovoPix === true,
          deviceSessionId: getMpDeviceSessionId(),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        status?: string
        message?: string
        attemptId?: string
        subscriptionId?: string
        pix?: PixQrData | null
      }

      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível gerar o Pix.")
        setStatusUi("recusado")
        submitLock.current = false
        return
      }

      if (data.status === "approved") {
        setSucessoLocal(true)
        setStatusUi("ativado")
        setPagamentoEmAndamento(false)
        submitLock.current = false
        toast.success(data.message ?? "Pacote ativado.")
        return
      }

      if (data.status === "pending" && data.pix) {
        setPixData(data.pix)
        if (data.attemptId) setAttemptId(data.attemptId)
        if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
        setPagamentoEmAndamento(true)
        setStatusUi("aguardando")
        toast.success("Pix gerado! Escaneie o QR ou copie o código.")
        submitLock.current = false
        return
      }

      if (data.attemptId) setAttemptId(data.attemptId)
      if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
      setPagamentoEmAndamento(true)
      setStatusUi("aguardando")
      toast.message(data.message ?? "Aguardando confirmação.")
      submitLock.current = false
    } catch {
      toast.error("Erro ao gerar o Pix. Tente novamente.")
      setStatusUi("falha_comunicacao")
      submitLock.current = false
    }
  }

  async function abandonarPixParaCartao(): Promise<boolean> {
    setTrocandoMetodo(true)
    try {
      const res = await fetch("/api/checkout/abandonar-pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId, attemptId }),
      })
      const data = (await res.json()) as {
        abandonado?: boolean
        ativado?: boolean
        confirmado?: boolean
        error?: string
      }
      if (data.ativado || data.confirmado) {
        setPagamentoEmAndamento(true)
        setStatusUi("identificado")
        toast.message("Pagamento já identificado.")
        return false
      }
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível cancelar o Pix.")
        return false
      }
      setPixData(null)
      setAttemptId(null)
      setPagamentoEmAndamento(false)
      setStatusUi("idle")
      return true
    } catch {
      toast.error("Não foi possível cancelar o Pix.")
      return false
    } finally {
      setTrocandoMetodo(false)
    }
  }

  async function selecionarMetodo(proximo: "cartao" | "pix") {
    if (proximo === metodo || metodosBloqueados) return
    if (proximo === "cartao" && pixGerado) {
      const ok = window.confirm(
        "O código Pix atual será cancelado. Deseja continuar?",
      )
      if (!ok) return
      const liberado = await abandonarPixParaCartao()
      if (!liberado) return
    }
    setMetodo(proximo)
    if (proximo === "cartao") setCardVisivelUmaVez(true)
  }

  if (concluido) {
    return (
      <div className="mx-auto max-w-lg">
        <CheckoutSucessoCard
          planoNome={rotuloPacotes}
          proximaCobranca={compra.renovaEm}
          titulo="Pacote ativado"
          subtitulo={`${rotuloPacotes} já está liberado. A partir de ${compra.renovaEmFmt}, a mensalidade será ${formatarMoeda(compra.valorMensalNovo)}.`}
        />
        <div className="mt-4 text-center">
          <Link
            href="/dashboard?aba=pacotes"
            className="text-sm font-medium text-[var(--luz-servico)] hover:underline"
          >
            Voltar aos pacotes
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="checkout-shell">
      <div className="mb-8 max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Comprar pacote
        </h1>
        <p className="checkout-typo-aux mt-2 text-base">
          Cobramos agora só o proporcional até a renovação. Depois o valor
          mensal soma no seu plano.
        </p>
      </div>

      <div className="checkout-grid">
        <section className="checkout-grid__main space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={metodosBloqueados}
              onClick={() => void selecionarMetodo("cartao")}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                metodo === "cartao"
                  ? "border-[var(--luz-servico)] bg-[var(--luz-servico)]/10 text-foreground"
                  : "border-border text-muted hover:border-foreground/30"
              }`}
            >
              <CreditCard className="size-5 shrink-0" />
              Cartão
            </button>
            <button
              type="button"
              disabled={metodosBloqueados}
              onClick={() => void selecionarMetodo("pix")}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                metodo === "pix"
                  ? "border-[var(--luz-servico)] bg-[var(--luz-servico)]/10 text-foreground"
                  : "border-border text-muted hover:border-foreground/30"
              }`}
            >
              <QrCode className="size-5 shrink-0" />
              Pix
            </button>
          </div>

          {metodo === "cartao" && (
            <div>
              {!bricksCarregado && (
                <div className="mb-3 flex items-center gap-2 text-sm text-muted">
                  <Loader2 className="size-4 animate-spin" />
                  Carregando formulário…
                </div>
              )}
              <div id="mp-card-bricks-pacote" />
            </div>
          )}

          {metodo === "pix" && (
            <div>
              <CheckoutPixPanel
                accountEmail={accountEmail}
                accountCpf={accountCpf}
                gerando={gerandoPix}
                pix={pixData}
                onGerarPix={async () => {
                  setGerandoPix(true)
                  try {
                    await chamarPix()
                  } finally {
                    setGerandoPix(false)
                  }
                }}
                regeneracaoDisponivel
                onGerarNovoPix={() => {
                  void (async () => {
                    setGerandoPix(true)
                    try {
                      await chamarPix({ forcarNovoPix: true })
                    } finally {
                      setGerandoPix(false)
                    }
                  })()
                }}
              />
              {!pixGerado ? (
                <p className="checkout-typo-aux mt-3 text-center">
                  Valor do Pix:{" "}
                  <strong className="text-foreground">
                    {formatarMoeda(compra.valorProporcional)}
                  </strong>
                </p>
              ) : null}
              {pixGerado ? (
                <button
                  type="button"
                  onClick={() => void verificarPagamento()}
                  disabled={verificandoManual}
                  className="mt-3 w-full text-center text-sm font-medium text-[var(--luz-servico)] hover:underline disabled:opacity-60"
                >
                  {verificandoManual ? "Verificando…" : "Já paguei — verificar"}
                </button>
              ) : null}
            </div>
          )}

          <p className="flex items-center gap-2 text-xs text-muted">
            <ShieldCheck className="size-3.5" />
            Pagamento processado pelo Mercado Pago.
          </p>
        </section>

        <aside className="checkout-grid__aside">
          <PremiumPageCard context="servicos">
            <div className="p-6">
              <h2 className="font-display text-lg font-bold text-foreground">
                Resumo
              </h2>
              <ul className="mt-4 space-y-3 text-sm">
                {compra.itens.map((item) => (
                  <li key={item.pacoteId} className="flex justify-between gap-3">
                    <span className="text-muted">
                      {item.nome}
                      {item.quantidade > 1 ? ` ×${item.quantidade}` : ""}
                    </span>
                    <span className="font-medium text-foreground">
                      {formatarMoeda(item.precoMensal * item.quantidade)}/mês
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted">
                    {compra.diasRestantes > 0
                      ? `Proporcional (${compra.diasRestantes} dias)`
                      : "1º mês (renovação hoje)"}
                  </span>
                  <span className="font-semibold text-foreground">
                    {formatarMoeda(compra.valorProporcional)}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  Cobrado agora — escolha cartão ou Pix.
                </p>
              </div>

              <div className="mt-5 space-y-1 border-t border-border pt-4 text-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">
                  A partir de {compra.renovaEmFmt}
                </p>
                <p className="text-foreground">
                  Plano {compra.planoNome} + pacote
                </p>
                <p className="font-semibold text-foreground">
                  {formatarMoeda(compra.valorMensalNovo)}/mês
                </p>
                <p className="text-xs text-muted">
                  Hoje: {formatarMoeda(compra.valorMensalAtual)}/mês → +
                  {formatarMoeda(compra.valorMensalAcrescimo)}
                </p>
              </div>

              <Link
                href="/dashboard?aba=pacotes"
                className="mt-6 block text-center text-sm text-muted hover:text-foreground"
              >
                Voltar aos pacotes
              </Link>
            </div>
          </PremiumPageCard>
        </aside>
      </div>
    </div>
  )
}
