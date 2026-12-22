"use client"

import { CheckoutPixPanel } from "@/components/checkout/checkout-pix-panel"
import { CheckoutSucessoCard } from "@/components/checkout/checkout-sucesso-card"
import { useCheckoutStatusPoll } from "@/hooks/use-checkout-status-poll"
import { dispararConfeteUmaVez } from "@/lib/checkout-confete"
import { formatarMoeda } from "@/lib/format"
import { getMpDeviceSessionId, ensureMpSecurityScript } from "@/lib/mp-device"
import { rotuloBandeiraMp } from "@/lib/mp-labels"
import type { PixQrData } from "@/lib/mp-pix"
import { PremiumPageCard } from "@/components/ui/premium-card"
import {
  Check,
  CreditCard,
  Loader2,
  QrCode,
  ShieldCheck,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

export type CheckoutUpgradeInfo = {
  subscriptionId: string
  planoAtual: { id: string; nome: string; preco: number }
  planoNovo: {
    id: string
    nome: string
    preco: number
    descricao: string
    features: string[]
  }
  diferencaProporcional: number
  gratuito: boolean
  metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null
  /** Próxima cobrança / renovação (CENÁRIO 1 — texto do modal). */
  proximaCobranca: string | null
  /** CENÁRIO 1 = cartão salvo 1-clique; CENÁRIO 2 = Brick */
  cenarioCartao: "salvo" | "novo"
  cartao: {
    brand: string | null
    lastFour: string | null
    temCartaoSalvo: boolean
  } | null
}

type CheckoutUpgradeShellProps = {
  upgrade: CheckoutUpgradeInfo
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

function formatarValorCheckout(valor: number): string {
  return valor.toFixed(2).replace(".", ",")
}

export function CheckoutUpgradeShell({
  upgrade,
  accountEmail,
  accountCpf,
  mpPublicKey,
}: CheckoutUpgradeShellProps) {
  const confeteDisparado = useRef(false)
  const submitLock = useRef(false)
  const metodoRef = useRef<"cartao" | "pix" | null>(null)
  const cardBrickController = useRef<{ unmount?: () => void } | null>(null)
  const cardMontadoParaValor = useRef<number | null>(null)

  const cenario1 = upgrade.cenarioCartao === "salvo"
  const proximaCobrancaLabel = upgrade.proximaCobranca
    ? new Date(upgrade.proximaCobranca).toLocaleDateString("pt-BR")
    : null
  const [metodo, setMetodo] = useState<"cartao" | "pix" | null>(
    cenario1 ? "cartao" : null,
  )
  const [cardVisivelUmaVez, setCardVisivelUmaVez] = useState(false)
  const [bricksCarregado, setBricksCarregado] = useState(false)
  const [cartaoEnviado, setCartaoEnviado] = useState(false)
  const [pixData, setPixData] = useState<PixQrData | null>(null)
  const [gerandoPix, setGerandoPix] = useState(false)
  const [pagandoCartao, setPagandoCartao] = useState(false)
  const [trocandoMetodo, setTrocandoMetodo] = useState(false)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [subscriptionId, setSubscriptionId] = useState<string | null>(
    upgrade.subscriptionId,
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

  const planoAtivado = sucessoLocal || statusDuravel === "ativado"
  const pagamentoConcluido =
    planoAtivado || statusDuravel === "identificado"
  const metodosBloqueados =
    pagamentoConcluido || cartaoEnviado || trocandoMetodo

  const valorDiferenca = Number(upgrade.diferencaProporcional.toFixed(2))

  useEffect(() => {
    ensureMpSecurityScript()
  }, [])

  useEffect(() => {
    if (!planoAtivado || confeteDisparado.current) return
    confeteDisparado.current = true
    if (!prefersReducedMotion()) dispararConfeteUmaVez()
  }, [planoAtivado])

  // Card Payment Brick — CENÁRIO 2 (Pix→Cartão)
  useEffect(() => {
    if (cenario1) return
    if (!cardVisivelUmaVez) return
    if (cardMontadoParaValor.current === valorDiferenca) return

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

      const container = document.getElementById("mp-card-bricks-upgrade")
      if (container) container.innerHTML = ""

      setBricksCarregado(false)

      const mp = new window.MercadoPago(mpPublicKey, { locale: "pt-BR" })
      const bricksBuilder = mp.bricks()
      const theme = getBrickTheme()
      const valorNoMount = valorDiferenca

      try {
        const controller = await bricksBuilder.create(
          "cardPayment",
          "mp-card-bricks-upgrade",
          {
            initialization: {
              amount: valorNoMount,
              payer: { email: accountEmail },
            },
            customization: {
              visual: {
                style: { theme },
              },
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
                  const res = await fetch("/api/dashboard/plano/upgrade", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      planId: upgrade.planoNovo.id,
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
                    planoNome?: string
                  }

                  if (!res.ok || result.status === "rejected") {
                    submitLock.current = false
                    toast.error(
                      result.error ??
                        "O pagamento da diferença foi recusado. Seu plano atual não foi alterado.",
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
                    toast.success(
                      result.message ??
                        `Upgrade para ${result.planoNome ?? upgrade.planoNovo.nome} concluído.`,
                    )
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
                      "Estamos confirmando o pagamento. Aguarde alguns instantes.",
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
                  toast.error("Erro ao processar o upgrade. Tente novamente.")
                  throw err
                }
              },
              onError: (error: unknown) => {
                console.error("MP Card Brick (upgrade) error:", error)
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
        console.error("[checkout-upgrade] Falha ao montar Card Brick", err)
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
    cenario1,
    cardVisivelUmaVez,
    valorDiferenca,
    mpPublicKey,
    accountEmail,
    upgrade.planoNovo.id,
    upgrade.planoNovo.nome,
    setStatusUi,
  ])

  async function chamarUpgrade(opts: {
    metodo: "CARTAO" | "PIX"
    forcarNovoPix?: boolean
  }) {
    if (submitLock.current) {
      toast.error("Pagamento já em processamento. Aguarde.")
      return null
    }
    submitLock.current = true
    setStatusUi("gerando_cobranca")
    try {
      const res = await fetch("/api/dashboard/plano/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: upgrade.planoNovo.id,
          metodo: opts.metodo,
          forcarNovoPix: opts.forcarNovoPix === true,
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
        planoNome?: string
        gratuito?: boolean
      }

      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível processar o upgrade.")
        setStatusUi("recusado")
        submitLock.current = false
        return null
      }

      if (data.status === "approved") {
        setSucessoLocal(true)
        setStatusUi("ativado")
        setPagamentoEmAndamento(false)
        submitLock.current = false
        toast.success(
          data.message ??
            `Upgrade para ${data.planoNome ?? upgrade.planoNovo.nome} concluído.`,
        )
        return data
      }

      if (data.status === "pending" && data.pix) {
        setPixData(data.pix)
        if (data.attemptId) setAttemptId(data.attemptId)
        if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
        setPagamentoEmAndamento(true)
        setStatusUi("aguardando")
        toast.success("Pix gerado! Escaneie o QR ou copie o código.")
        submitLock.current = false
        return data
      }

      if (data.status === "pending") {
        if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
        if (data.attemptId) setAttemptId(data.attemptId)
        setPagamentoEmAndamento(true)
        setStatusUi("aguardando")
        toast.message(
          data.message ??
            "Estamos confirmando o pagamento. Aguarde alguns instantes.",
        )
        submitLock.current = false
        return data
      }

      submitLock.current = false
      return data
    } catch {
      toast.error("Erro ao processar o upgrade. Tente novamente.")
      setStatusUi("falha_comunicacao")
      submitLock.current = false
      return null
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
        subscriptionId?: string
        attemptId?: string
        error?: string
      }

      if (data.ativado || data.confirmado) {
        if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
        if (data.attemptId) setAttemptId(data.attemptId)
        setPagamentoEmAndamento(true)
        setStatusUi("identificado")
        toast.message("Pagamento já identificado — aplicando o upgrade.")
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
      toast.error("Não foi possível cancelar o Pix. Tente novamente.")
      return false
    } finally {
      setTrocandoMetodo(false)
    }
  }

  async function selecionarMetodo(proximo: "cartao" | "pix") {
    if (proximo === metodo) return
    if (metodosBloqueados) return

    if (proximo === "cartao" && pixGerado) {
      const ok = window.confirm(
        "O código Pix atual será cancelado. Deseja continuar?",
      )
      if (!ok) return
      const liberado = await abandonarPixParaCartao()
      if (!liberado) return
    }

    setMetodo(proximo)
    if (proximo === "cartao" && !cenario1) {
      setCardVisivelUmaVez(true)
    }
  }

  async function pagarComCartaoSalvo() {
    if (pagandoCartao || pagamentoConcluido) return
    setPagandoCartao(true)
    try {
      await chamarUpgrade({ metodo: "CARTAO" })
    } finally {
      setPagandoCartao(false)
    }
  }

  async function gerarPix(cpf: string, opts?: { novaAposExpiracao?: boolean }) {
    if (gerandoPix || pagamentoConcluido) return
    setGerandoPix(true)
    try {
      void cpf
      await chamarUpgrade({
        metodo: "PIX",
        forcarNovoPix: opts?.novaAposExpiracao === true,
      })
    } finally {
      setGerandoPix(false)
    }
  }

  async function confirmarGratuito() {
    if (pagandoCartao || pagamentoConcluido) return
    setPagandoCartao(true)
    try {
      await chamarUpgrade({
        metodo: cenario1 ? "CARTAO" : "PIX",
      })
    } finally {
      setPagandoCartao(false)
    }
  }

  const ctaDiferenca = upgrade.gratuito
    ? "Confirmar upgrade"
    : `Confirmar upgrade`

  const cartaoLabel = upgrade.cartao
    ? `${rotuloBandeiraMp(upgrade.cartao.brand)}${
        upgrade.cartao.lastFour
          ? ` ·•••• ${upgrade.cartao.lastFour}`
          : ""
      }`
    : "Cartão vinculado"

  const cartaoUltimos = upgrade.cartao?.lastFour
    ? `****${upgrade.cartao.lastFour}`
    : null

  if (planoAtivado) {
    return (
      <div className="checkout-shell">
        <div className="mx-auto max-w-lg">
          <CheckoutSucessoCard
            planoNome={upgrade.planoNovo.nome}
            proximaCobranca={null}
            titulo={`Upgrade concluído — bem-vindo ao ${upgrade.planoNovo.nome}!`}
            subtitulo="Seu novo plano já está ativo."
          />
        </div>
      </div>
    )
  }

  return (
    <div className="checkout-shell">
      <div className="mb-8 max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Upgrade para {upgrade.planoNovo.nome}
        </h1>
        <p className="checkout-typo-aux mt-2 text-base">
          Pague só a diferença proporcional agora. No próximo ciclo, a cobrança
          mensal será de {formatarMoeda(upgrade.planoNovo.preco)}.
        </p>
      </div>

      <div className="checkout-grid">
        <section
          className="checkout-grid__main space-y-4"
          aria-label="Pagamento do upgrade"
        >
          <PremiumPageCard
            context="clientes"
            className="checkout-card checkout-card--pagamento"
          >
            <h2 className="checkout-typo-title">Forma de pagamento</h2>
            <p className="checkout-typo-aux mt-2">
              {upgrade.gratuito
                ? "Nenhuma cobrança agora — o ciclo está quase no fim."
                : "Escolha como pagar a diferença proporcional."}
            </p>

            {upgrade.gratuito ? (
              <button
                type="button"
                disabled={pagandoCartao}
                onClick={() => void confirmarGratuito()}
                className="checkout-cta mt-6 w-full"
              >
                {pagandoCartao ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Confirmando…
                  </span>
                ) : (
                  ctaDiferenca
                )}
              </button>
            ) : (
              <>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void selecionarMetodo("cartao")}
                    disabled={metodosBloqueados}
                    aria-pressed={metodo === "cartao"}
                    className="checkout-metodo"
                  >
                    <span className="flex w-full items-start justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <CreditCard
                          className="h-5 w-5 text-accent"
                          aria-hidden
                        />
                        <span className="text-base font-semibold text-foreground">
                          {cenario1 ? "Cartão vinculado" : "Cartão de crédito"}
                        </span>
                      </span>
                      {metodo === "cartao" ? (
                        <span className="checkout-metodo__check" aria-hidden>
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      ) : null}
                    </span>
                    <span className="checkout-typo-aux pl-7">
                      {cenario1
                        ? cartaoLabel
                        : "Renovação automática a partir do próximo ciclo"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void selecionarMetodo("pix")}
                    disabled={metodosBloqueados}
                    aria-pressed={metodo === "pix"}
                    className="checkout-metodo"
                  >
                    <span className="flex w-full items-start justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <QrCode className="h-5 w-5 text-accent" aria-hidden />
                        <span className="text-base font-semibold text-foreground">
                          Pix
                        </span>
                      </span>
                      {metodo === "pix" ? (
                        <span className="checkout-metodo__check" aria-hidden>
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      ) : null}
                    </span>
                    <span className="checkout-typo-aux pl-7">
                      Pagar a diferença agora
                    </span>
                  </button>
                </div>

                {/* CENÁRIO 1 — cartão salvo, 1 clique */}
                {metodo === "cartao" && cenario1 ? (
                  <div className="mt-6 space-y-4">
                    <div className="rounded-xl border border-border bg-[color-mix(in_srgb,var(--accent)_6%,var(--surface))] p-4">
                      <p className="text-sm font-medium text-foreground">
                        Seu plano sobe agora para {upgrade.planoNovo.nome}
                        {cartaoUltimos
                          ? ` — cartão terminado em ${cartaoUltimos}`
                          : ""}
                      </p>
                      <p className="checkout-typo-aux mt-1">
                        A diferença proporcional de{" "}
                        {formatarMoeda(upgrade.diferencaProporcional)} não será
                        cobrada agora. A mensalidade de{" "}
                        {formatarMoeda(upgrade.planoNovo.preco)}/mês entra no
                        próximo ciclo
                        {proximaCobrancaLabel
                          ? `, dia ${proximaCobrancaLabel}`
                          : ""}
                        .
                      </p>
                    </div>
                    <p className="checkout-typo-aux flex items-center gap-2">
                      <ShieldCheck
                        className="h-4 w-4 shrink-0 text-accent"
                        aria-hidden
                      />
                      Assinatura gerenciada com segurança pelo Mercado Pago
                    </p>
                    <button
                      type="button"
                      disabled={pagandoCartao || pagamentoConcluido}
                      onClick={() => void pagarComCartaoSalvo()}
                      className="checkout-cta w-full"
                    >
                      {pagandoCartao ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden
                          />
                          Processando…
                        </span>
                      ) : (
                        "Confirmar upgrade"
                      )}
                    </button>
                  </div>
                ) : null}

                {/* CENÁRIO 2 — Brick completo (mantém montado ao alternar) */}
                {!cenario1 && cardVisivelUmaVez ? (
                  <div
                    className={`mt-6 space-y-4 ${
                      metodo === "cartao" ? "" : "hidden"
                    }`}
                    aria-hidden={metodo !== "cartao"}
                  >
                    <div className="rounded-xl border border-border bg-[color-mix(in_srgb,var(--accent)_6%,var(--surface))] p-4">
                      <p className="text-sm font-medium text-foreground">
                        Ao continuar, sua assinatura passa a ser recorrente
                        automática no cartão a partir do próximo ciclo
                      </p>
                      <p className="checkout-typo-aux mt-1">
                        Agora cobramos só a diferença de{" "}
                        {formatarMoeda(upgrade.diferencaProporcional)}. A
                        mensalidade de{" "}
                        {formatarMoeda(upgrade.planoNovo.preco)} começa no
                        próximo ciclo.
                      </p>
                    </div>
                    {!bricksCarregado ? (
                      <p className="checkout-typo-aux flex items-center gap-2">
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden
                        />
                        Carregando formulário de cartão…
                      </p>
                    ) : null}
                    <div id="mp-card-bricks-upgrade" />
                    <p className="checkout-typo-aux flex items-center gap-2">
                      <ShieldCheck
                        className="h-4 w-4 shrink-0 text-accent"
                        aria-hidden
                      />
                      Pagamento processado com segurança pelo Mercado Pago
                    </p>
                  </div>
                ) : null}

                {/* CENÁRIO 3 (e Pix genérico) */}
                {metodo === "pix" ? (
                  <div className="mt-6">
                    <CheckoutPixPanel
                      accountEmail={accountEmail}
                      accountCpf={accountCpf}
                      gerando={gerandoPix}
                      pix={pixData}
                      onGerarPix={(cpf) => gerarPix(cpf)}
                      expirado={false}
                      regeneracaoDisponivel
                      onGerarNovoPix={() => {
                        const digits = (accountCpf ?? "").replace(/\D/g, "")
                        if (digits.length !== 11) {
                          toast.error(
                            "Informe um CPF válido para gerar um novo Pix.",
                          )
                          return
                        }
                        void gerarPix(digits, { novaAposExpiracao: true })
                      }}
                    />
                    {!pixGerado ? (
                      <p className="checkout-typo-aux mt-3 text-center">
                        Valor do Pix:{" "}
                        <strong className="text-foreground">
                          {formatarMoeda(upgrade.diferencaProporcional)}
                        </strong>
                      </p>
                    ) : null}
                    {cenario1 && cartaoUltimos ? (
                      <p className="checkout-typo-aux mt-3 text-center">
                        Seu cartão terminado em {cartaoUltimos} continua sendo
                        usado para as próximas mensalidades
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
          </PremiumPageCard>

          {(statusUi === "aguardando" ||
            statusUi === "identificado" ||
            statusUi === "verificando" ||
            statusUi === "gerando_cobranca" ||
            statusUi === "falha_comunicacao" ||
            statusUi === "recusado") &&
          !planoAtivado ? (
            <div
              role="status"
              className="rounded-xl border border-border bg-surface p-4 shadow-card"
            >
              <p className="text-base font-semibold text-foreground">
                {statusUi === "recusado"
                  ? "Pagamento recusado"
                  : statusUi === "identificado"
                    ? "Pagamento identificado"
                    : "Aguardando confirmação"}
              </p>
              <p className="checkout-typo-aux mt-1">
                {statusUi === "recusado"
                  ? "Seu plano atual não foi alterado. Tente novamente."
                  : statusUi === "identificado"
                    ? "Liberando o upgrade…"
                    : "Assim que o pagamento for confirmado, o upgrade é aplicado."}
              </p>
              {(statusUi === "aguardando" ||
                statusUi === "identificado" ||
                statusUi === "verificando" ||
                statusUi === "falha_comunicacao") && (
                <button
                  type="button"
                  onClick={() => void verificarPagamento()}
                  disabled={verificandoManual}
                  className="mt-3 text-sm font-semibold text-accent underline-offset-4 hover:underline disabled:opacity-60"
                >
                  {verificandoManual ? "Verificando…" : "Verificar pagamento"}
                </button>
              )}
            </div>
          ) : null}
        </section>

        <aside className="checkout-grid__aside" aria-label="Resumo do upgrade">
          <PremiumPageCard context="servicos" className="checkout-card">
            <p className="checkout-typo-label uppercase tracking-[0.14em]">
              Resumo do upgrade
            </p>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="text-muted">Plano atual</span>
                <span className="text-right font-semibold text-foreground">
                  {upgrade.planoAtual.nome}
                  <span className="mt-0.5 block text-xs font-normal text-muted">
                    {formatarMoeda(upgrade.planoAtual.preco)}/mês
                  </span>
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-muted">Plano novo</span>
                <span className="text-right font-semibold text-foreground">
                  {upgrade.planoNovo.nome}
                  <span className="mt-0.5 block text-xs font-normal text-muted">
                    {formatarMoeda(upgrade.planoNovo.preco)}/mês
                  </span>
                </span>
              </div>
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-base font-semibold text-foreground">
                  Diferença agora
                </span>
                <span className="checkout-typo-price text-right">
                  {upgrade.gratuito
                    ? "Grátis"
                    : `R$ ${formatarValorCheckout(upgrade.diferencaProporcional)}`}
                </span>
              </div>
              <p className="checkout-typo-aux mt-2">
                Proporcional aos dias restantes do ciclo atual.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-border bg-[color-mix(in_srgb,var(--accent)_5%,var(--surface))] p-4">
              <p className="text-sm font-semibold text-foreground">
                A partir do próximo ciclo
              </p>
              <p className="checkout-typo-price mt-1">
                R$ {formatarValorCheckout(upgrade.planoNovo.preco)}
                <span className="ml-1 text-sm font-normal text-concreto">
                  /mês
                </span>
              </p>
            </div>

            {upgrade.planoNovo.features.length > 0 ? (
              <div className="mt-6">
                <p className="checkout-typo-label uppercase tracking-[0.14em]">
                  Incluído no plano
                </p>
                <ul className="mt-3 space-y-2.5">
                  {upgrade.planoNovo.features.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-base leading-snug text-foreground"
                    >
                      <Check
                        className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                        strokeWidth={2.5}
                        aria-hidden
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <Link
              href="/precos"
              className="mt-6 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              Voltar aos planos
            </Link>
          </PremiumPageCard>
        </aside>
      </div>
    </div>
  )
}
