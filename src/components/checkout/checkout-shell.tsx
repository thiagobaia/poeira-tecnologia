"use client"

import { CheckoutPixPanel } from "@/components/checkout/checkout-pix-panel"
import { CheckoutResumoPainel } from "@/components/checkout/checkout-resumo-painel"
import { CheckoutSucessoCard } from "@/components/checkout/checkout-sucesso-card"
import {
  ProcessoFinanceiroAbertoPanel,
  extrairProcessoAberto,
} from "@/components/checkout/processo-financeiro-aberto-panel"
import { useCheckoutStatusPoll } from "@/hooks/use-checkout-status-poll"
import { dispararConfeteUmaVez } from "@/lib/checkout-confete"
import type { ProcessoAbertoInfo } from "@/lib/processo-financeiro/estado-aberto"
import type { PixQrData } from "@/lib/mp-pix"
import {
  ensureMpSecurityScript,
  getMpDeviceSessionId,
} from "@/lib/mp-device"
import { PremiumPageCard } from "@/components/ui/premium-card"
import { Check, CreditCard, QrCode, ShieldCheck, WalletCards } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

type CheckoutShellProps = {
  plano: {
    id: string
    nome: string
    preco: number
    precoOriginal?: number
    seloPromocao?: string | null
    descricao: string
    features: string[]
  }
  accountId: string
  accountEmail: string
  accountNome: string
  accountCpf: string | null
  cupomInicial: string | null
  descontoInicial: number
  codigoAfiliado: string | null
  mpPublicKey: string
}

type MetodoPagamentoCheckout = "cartao" | "pix"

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

function formatarMoeda(valor: number): string {
  return valor.toFixed(2).replace(".", ",")
}

function SkeletonCheckout() {
  return (
    <div
      className="checkout-skeleton checkout-grid"
      aria-busy="true"
      aria-label="Carregando checkout"
    >
      <div className="checkout-grid__main">
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-card">
          <div className="h-8 w-56 animate-pulse rounded bg-border/70 motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-border/50 motion-reduce:animate-none" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="h-24 animate-pulse rounded-xl bg-border/40 motion-reduce:animate-none" />
            <div className="h-24 animate-pulse rounded-xl bg-border/40 motion-reduce:animate-none" />
          </div>
          <div className="mt-4 h-40 animate-pulse rounded-xl bg-border/30 motion-reduce:animate-none" />
        </div>
      </div>
      <div className="checkout-grid__aside space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="h-3 w-28 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
        <div className="flex gap-3">
          <div className="h-11 w-11 animate-pulse rounded-xl bg-border/50 motion-reduce:animate-none" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-32 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
            <div className="h-4 w-48 animate-pulse rounded bg-border/40 motion-reduce:animate-none" />
          </div>
        </div>
        <div className="h-9 w-36 animate-pulse rounded bg-border/50 motion-reduce:animate-none" />
        <div className="space-y-2 pt-2">
          <div className="h-4 w-full animate-pulse rounded bg-border/35 motion-reduce:animate-none" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-border/35 motion-reduce:animate-none" />
          <div className="h-4 w-4/6 animate-pulse rounded bg-border/35 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  )
}

export function CheckoutShell({
  plano,
  accountEmail,
  accountCpf,
  cupomInicial,
  descontoInicial,
  codigoAfiliado,
  mpPublicKey,
}: CheckoutShellProps) {
  const submitLock = useRef(false)
  const cardBrickController = useRef<{ unmount?: () => void } | null>(null)
  const cardMontadoParaValor = useRef<number | null>(null)
  const metodoRef = useRef<MetodoPagamentoCheckout | null>(null)
  const cupomValidoRef = useRef(!!cupomInicial)
  const cupomRef = useRef(cupomInicial ?? "")
  const termosAceitosRef = useRef(false)
  const confeteDisparado = useRef(false)
  const trocandoMetodoRef = useRef(false)

  const [cupom, setCupom] = useState(cupomInicial ?? "")
  const [desconto, setDesconto] = useState(descontoInicial)
  const [verificandoCupom, setVerificandoCupom] = useState(false)
  const [cupomValido, setCupomValido] = useState(!!cupomInicial)
  const [cupomAberto, setCupomAberto] = useState(
    Boolean(cupomInicial && descontoInicial > 0),
  )
  const [bricksCarregado, setBricksCarregado] = useState(false)
  const [cardVisivelUmaVez, setCardVisivelUmaVez] = useState(false)
  const [termosAceitos, setTermosAceitos] = useState(false)
  const [metodoSelecionado, setMetodoSelecionado] =
    useState<MetodoPagamentoCheckout | null>(null)
  const [processoAberto, setProcessoAberto] = useState<ProcessoAbertoInfo | null>(
    null,
  )
  const [pixData, setPixData] = useState<PixQrData | null>(null)
  const [gerandoPix, setGerandoPix] = useState(false)
  const [recuperandoPix, setRecuperandoPix] = useState(true)
  const [trocandoMetodo, setTrocandoMetodo] = useState(false)
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [cartaoEnviado, setCartaoEnviado] = useState(false)
  const [pagamentoEmAndamento, setPagamentoEmAndamento] = useState(false)
  const [resumoMobileAberto, setResumoMobileAberto] = useState(false)

  const precoFinal = plano.preco * (1 - desconto / 100)
  const precoFinalArredondado = Math.round(precoFinal * 100) / 100
  const pixGerado = Boolean(pixData?.qrCode || pixData?.qrCodeBase64)
  /** Poll só com tentativa/subscription desta sessão — nunca estado da conta. */
  const pollAtivo =
    Boolean(subscriptionId || attemptId) &&
    (pixGerado || cartaoEnviado || pagamentoEmAndamento) &&
    !processoAberto &&
    !trocandoMetodo

  metodoRef.current = metodoSelecionado
  cupomValidoRef.current = cupomValido
  cupomRef.current = cupom
  termosAceitosRef.current = termosAceitos

  const {
    statusUi,
    statusDuravel,
    expiresAt: expiresAtStatus,
    proximaCobranca,
    verificandoManual,
    verificarPagamento,
    setStatusUi,
  } = useCheckoutStatusPoll({
    subscriptionId,
    attemptId,
    ativo: pollAtivo,
  })

  const pixExpirado =
    statusDuravel === "expirado" ||
    Boolean(
      (expiresAtStatus || pixData?.expiresAt) &&
        new Date(expiresAtStatus || pixData?.expiresAt || 0).getTime() <=
          Date.now(),
    )

  const pagamentoConcluido =
    statusDuravel === "identificado" || statusDuravel === "ativado"
  const planoAtivado = statusDuravel === "ativado"
  const colunaEsquerdaColapsada = pagamentoConcluido

  // Confete uma vez ao ativar
  useEffect(() => {
    if (!planoAtivado || confeteDisparado.current) return
    confeteDisparado.current = true
    if (!prefersReducedMotion()) {
      dispararConfeteUmaVez()
    }
  }, [planoAtivado])

  // Prefetch SDK + device id
  useEffect(() => {
    ensureMpSecurityScript()
    void loadMercadoPagoSdk().catch(() => {
      /* Brick tenta de novo ao montar cartão */
    })
  }, [])

  // Recupera Pix pendente (mesmo QR) — sem gerar outro.
  useEffect(() => {
    let cancelled = false
    async function recuperar() {
      setRecuperandoPix(true)
      try {
        const res = await fetch(
          `/api/checkout/pix-pendente?planId=${encodeURIComponent(plano.id)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as {
          pix?: PixQrData | null
          acreditado?: boolean
          subscriptionId?: string
          attemptId?: string
        }
        if (cancelled) return
        if (data.acreditado) {
          if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
          if (data.attemptId) setAttemptId(data.attemptId)
          setMetodoSelecionado("pix")
          setPagamentoEmAndamento(true)
          setStatusUi("identificado")
          return
        }
        if (data.pix?.qrCode || data.pix?.qrCodeBase64) {
          setPixData(data.pix)
          setMetodoSelecionado("pix")
          setPagamentoEmAndamento(true)
          if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
          if (data.attemptId) setAttemptId(data.attemptId)
        }
      } catch {
        /* silencioso — usuário ainda pode gerar */
      } finally {
        if (!cancelled) setRecuperandoPix(false)
      }
    }
    void recuperar()
    return () => {
      cancelled = true
    }
  }, [plano.id, setStatusUi])

  async function verificarCupom() {
    if (!cupom.trim()) return
    setVerificandoCupom(true)
    try {
      const res = await fetch(
        `/api/checkout/verificar-cupom?codigo=${cupom.toUpperCase()}`,
      )
      const data = await res.json()
      if (data.valido) {
        setDesconto(data.desconto)
        setCupomValido(true)
        toast.success(`Cupom aplicado! ${data.desconto}% de desconto.`)
      } else {
        setCupomValido(false)
        setDesconto(0)
        toast.error("Cupom inválido ou expirado.")
      }
    } catch {
      toast.error("Erro ao verificar cupom.")
    }
    setVerificandoCupom(false)
  }

  async function abandonarPixParaCartao(): Promise<boolean> {
    setTrocandoMetodo(true)
    trocandoMetodoRef.current = true
    try {
      const res = await fetch("/api/checkout/abandonar-pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionId,
          attemptId,
        }),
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
        toast.message("Pagamento já identificado — liberando o acesso.")
        return false
      }

      if (!res.ok || !data.abandonado) {
        toast.error(data.error ?? "Não foi possível cancelar o Pix.")
        return false
      }

      if (data.subscriptionId) setSubscriptionId(data.subscriptionId)
      setPixData(null)
      setAttemptId(null)
      setPagamentoEmAndamento(false)
      submitLock.current = false
      setStatusUi("idle")
      return true
    } catch {
      toast.error("Erro ao trocar forma de pagamento.")
      return false
    } finally {
      setTrocandoMetodo(false)
      trocandoMetodoRef.current = false
    }
  }

  async function selecionarMetodo(metodo: MetodoPagamentoCheckout) {
    if (metodo === metodoSelecionado) return
    if (pagamentoConcluido) return
    if (cartaoEnviado) {
      toast.message("Pagamento do cartão em andamento — aguarde a confirmação.")
      return
    }
    if (trocandoMetodo || trocandoMetodoRef.current) return
    if (processoAberto) return

    // Pix gerado → cartão: confirma e abandona a attempt aberta.
    if (metodo === "cartao" && pixGerado) {
      const ok = window.confirm(
        "O código Pix atual será cancelado. Deseja continuar?",
      )
      if (!ok) return
      const liberado = await abandonarPixParaCartao()
      if (!liberado) return
      setProcessoAberto(null)
      setMetodoSelecionado("cartao")
      setCardVisivelUmaVez(true)
      return
    }

    // Cartão (Brick visível, sem envio) → Pix: só troca UI.
    // Pix de novo após abandono: gera NOVA attempt no submit (nunca ressuscita).
    setProcessoAberto(null)
    setMetodoSelecionado(metodo)
    if (metodo === "cartao") {
      setCardVisivelUmaVez(true)
    }
  }

  async function gerarPix(cpf: string, opts?: { novaAposExpiracao?: boolean }) {
    if (submitLock.current) {
      toast.error(
        "Pagamento já em processamento. Aguarde — tentativas repetidas podem ser recusadas.",
      )
      return
    }
    submitLock.current = true
    setGerandoPix(true)
    setStatusUi("gerando_cobranca")
    try {
      const res = await fetch("/api/checkout/processar-pagamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formData: {
            payment_method_id: "pix",
            payer: {
              email: accountEmail,
              identification: { type: "CPF", number: cpf },
            },
          },
          planId: plano.id,
          cupom: cupomValido ? cupom : null,
          codigoAfiliado,
          deviceSessionId: getMpDeviceSessionId(),
          forcarNovaAposExpiracao: Boolean(opts?.novaAposExpiracao),
        }),
      })
      const result = await res.json()

      if (
        result.ativado ||
        result.confirmado ||
        result.code === "PROCESSO_ATIVADO"
      ) {
        if (result.subscriptionId) setSubscriptionId(result.subscriptionId)
        if (result.attemptId) setAttemptId(String(result.attemptId))
        setPagamentoEmAndamento(true)
        setStatusUi("identificado")
        submitLock.current = false
        return
      }

      if (res.status === 409 || result.code === "PROCESSO_FINANCEIRO_ABERTO") {
        const processo = extrairProcessoAberto(result)
        if (processo) {
          setProcessoAberto(processo)
          toast.error(processo.mensagem)
        } else {
          toast.error(
            result.error ??
              "Já existe um pagamento em processamento. Aguarde a confirmação antes de tentar novamente.",
          )
        }
        setStatusUi("idle")
        submitLock.current = false
        return
      }

      if (result.status === "rejected" || !res.ok) {
        submitLock.current = false
        if (result.attemptId) setAttemptId(String(result.attemptId))
        const msg = result.error ?? "Pagamento não aprovado."
        toast.error(msg)
        setStatusUi("recusado")
        return
      }

      const pix = result.pix as PixQrData | undefined
      if (pix?.qrCode || pix?.qrCodeBase64) {
        setPixData(pix)
        if (result.subscriptionId) setSubscriptionId(result.subscriptionId)
        if (result.attemptId) setAttemptId(String(result.attemptId))
        setPagamentoEmAndamento(true)
        setStatusUi("aguardando")
        toast.success(
          result.novaTentativa
            ? "Novo Pix gerado! Escaneie o QR ou copie o código."
            : "Pix gerado! Escaneie o QR ou copie o código.",
        )
        submitLock.current = false
        return
      }

      if (result.subscriptionId) {
        setSubscriptionId(result.subscriptionId)
        if (result.attemptId) setAttemptId(String(result.attemptId))
        setPagamentoEmAndamento(true)
        setStatusUi("aguardando")
        submitLock.current = false
        return
      }

      toast.error("Não foi possível exibir o Pix. Tente novamente.")
      setStatusUi("idle")
      submitLock.current = false
    } catch {
      submitLock.current = false
      setStatusUi("falha_comunicacao")
      toast.error("Erro ao gerar Pix. Tente novamente.")
    } finally {
      setGerandoPix(false)
    }
  }

  function gerarNovoPixAposExpiracao() {
    const digits = (accountCpf ?? "").replace(/\D/g, "")
    if (digits.length !== 11) {
      toast.error("Informe um CPF válido para gerar um novo Pix.")
      return
    }
    void gerarPix(digits, { novaAposExpiracao: true })
  }

  // Card Payment Brick — monta uma vez; só esconde ao alternar.
  useEffect(() => {
    if (!cardVisivelUmaVez) return
    if (cardMontadoParaValor.current === precoFinalArredondado) return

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

      const container = document.getElementById("mp-card-bricks-container")
      if (container) container.innerHTML = ""

      setBricksCarregado(false)

      const mp = new window.MercadoPago(mpPublicKey, { locale: "pt-BR" })
      const bricksBuilder = mp.bricks()
      const theme = getBrickTheme()
      const valorNoMount = precoFinalArredondado

      try {
        const controller = await bricksBuilder.create(
          "cardPayment",
          "mp-card-bricks-container",
          {
            initialization: {
              amount: valorNoMount,
              payer: { email: accountEmail },
            },
            customization: {
              paymentMethods: {
                maxInstallments: 1,
              },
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
                if (!termosAceitosRef.current) {
                  toast.error("Aceite os termos para continuar.")
                  throw new Error("termos")
                }
                if (submitLock.current) {
                  toast.error(
                    "Pagamento já em processamento. Aguarde — tentativas repetidas podem ser recusadas.",
                  )
                  throw new Error("double_submit")
                }
                submitLock.current = true
                setStatusUi("gerando_cobranca")
                try {
                  const res = await fetch(
                    "/api/checkout/criar-assinatura-cartao",
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        formData,
                        planId: plano.id,
                        cupom: cupomValidoRef.current ? cupomRef.current : null,
                        codigoAfiliado,
                        deviceSessionId: getMpDeviceSessionId(),
                      }),
                    },
                  )
                  const result = await res.json()
                  if (
                    result.ativado ||
                    result.confirmado ||
                    result.code === "PROCESSO_ATIVADO"
                  ) {
                    if (result.subscriptionId) {
                      setSubscriptionId(result.subscriptionId)
                    }
                    setCartaoEnviado(true)
                    setPagamentoEmAndamento(true)
                    setStatusUi("identificado")
                    return
                  }
                  if (
                    res.status === 409 ||
                    result.code === "PROCESSO_FINANCEIRO_ABERTO"
                  ) {
                    const processo = extrairProcessoAberto(result)
                    if (processo) {
                      setProcessoAberto(processo)
                      toast.error(processo.mensagem)
                    } else {
                      toast.error(
                        result.error ??
                          "Já existe um pagamento em processamento. Aguarde a confirmação antes de tentar novamente.",
                      )
                    }
                    setStatusUi("idle")
                    submitLock.current = false
                    return
                  }
                  if (result.status === "rejected") {
                    submitLock.current = false
                    const msg = result.error ?? "Pagamento não aprovado."
                    toast.error(msg)
                    setStatusUi("recusado")
                    return
                  }
                  // PreApproval authorized → acesso provisório; tela dedicada.
                  // Não fica preso em "Aguardando confirmação do cartão".
                  const preapprovalStatus = String(
                    result.preapprovalStatus ?? "",
                  )
                    .trim()
                    .toLowerCase()
                  if (preapprovalStatus === "authorized") {
                    setCartaoEnviado(false)
                    setPagamentoEmAndamento(false)
                    window.location.href = "/pagamento/pendente"
                    return
                  }
                  if (result.subscriptionId) {
                    setSubscriptionId(result.subscriptionId)
                  }
                  setCartaoEnviado(true)
                  setPagamentoEmAndamento(true)
                  setStatusUi("aguardando")
                } catch (err) {
                  if (
                    err instanceof Error &&
                    (err.message === "double_submit" || err.message === "termos")
                  ) {
                    throw err
                  }
                  submitLock.current = false
                  setStatusUi("falha_comunicacao")
                  throw err
                }
              },
              onError: (error: unknown) => {
                console.error("MP Card Brick error:", error)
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
        console.error("[checkout] Falha ao montar Card Brick", err)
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
    precoFinalArredondado,
    accountEmail,
    mpPublicKey,
    plano.id,
    codigoAfiliado,
    setStatusUi,
  ])

  useEffect(() => {
    return () => {
      try {
        cardBrickController.current?.unmount?.()
      } catch {
        /* ignore */
      }
    }
  }, [])

  const mostrandoCartao =
    metodoSelecionado === "cartao" &&
    cardVisivelUmaVez &&
    !colunaEsquerdaColapsada
  const mostrandoPix =
    metodoSelecionado === "pix" && !processoAberto && !colunaEsquerdaColapsada

  const metodosBloqueados =
    Boolean(processoAberto) ||
    cartaoEnviado ||
    pagamentoConcluido ||
    trocandoMetodo

  const propsResumo = {
    plano,
    precoFinal: precoFinalArredondado,
    desconto,
    cupomValido,
    cupomCodigo: cupom,
    codigoAfiliado,
    metodo: metodoSelecionado,
    statusUi,
    verificandoManual,
    onVerificarPagamento: () => {
      void verificarPagamento()
    },
    cupomAberto,
    onAbrirCupom: () => setCupomAberto(true),
    onCupomChange: (valor: string) => {
      setCupom(valor)
      setCupomValido(false)
      setDesconto(0)
    },
    onAplicarCupom: () => {
      void verificarCupom()
    },
    verificandoCupom,
    cupomBloqueado: pixGerado || cartaoEnviado || pagamentoConcluido,
    ocultarCtaPainel: planoAtivado,
  }

  if (recuperandoPix) {
    return (
      <div className="checkout-shell">
        <SkeletonCheckout />
      </div>
    )
  }

  return (
    <div className="checkout-shell">
      {/* Mobile/tablet: resumo compacto no topo (fora do grid) */}
      <div className="checkout-resumo-mobile">
        <CheckoutResumoPainel
          {...propsResumo}
          variante="compacto"
          resumoAberto={resumoMobileAberto}
          onToggleResumo={() => setResumoMobileAberto((v) => !v)}
        />
      </div>

      {/* Desktop: exatamente 2 filhos — section + aside */}
      <div className="checkout-grid">
        <section
          className="checkout-grid__main"
          aria-label="Pagamento da assinatura"
        >
          {planoAtivado ? (
            <div className="checkout-transicao-sucesso space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-card">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-foreground">
                    {metodoSelecionado === "pix"
                      ? "Pix"
                      : "Cartão de crédito"}
                  </p>
                  <p className="checkout-typo-aux truncate">Plano ativado</p>
                </div>
              </div>
              <CheckoutSucessoCard
                planoNome={plano.nome}
                proximaCobranca={proximaCobranca}
              />
            </div>
          ) : colunaEsquerdaColapsada ? (
            <div className="checkout-transicao-identificado flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-card">
              <div className="min-w-0">
                <p className="text-base font-semibold text-foreground">
                  {metodoSelecionado === "pix"
                    ? "Pix"
                    : "Cartão de crédito"}
                </p>
                <p className="checkout-typo-aux truncate">
                  Pagamento identificado — liberando o acesso…
                </p>
              </div>
            </div>
          ) : (
            <>
              {processoAberto ? (
                <ProcessoFinanceiroAbertoPanel
                  processo={processoAberto}
                  onAguardar={() => {
                    if (processoAberto.subscriptionId) {
                      setSubscriptionId(processoAberto.subscriptionId)
                    }
                    setProcessoAberto(null)
                    setPagamentoEmAndamento(true)
                    setStatusUi("aguardando")
                  }}
                  onCancelado={() => {
                    setProcessoAberto(null)
                    setMetodoSelecionado(null)
                    setPixData(null)
                    setCartaoEnviado(false)
                    setPagamentoEmAndamento(false)
                    setSubscriptionId(null)
                    setAttemptId(null)
                    submitLock.current = false
                    setStatusUi("idle")
                  }}
                  onAtivado={() => {
                    if (processoAberto.subscriptionId) {
                      setSubscriptionId(processoAberto.subscriptionId)
                    }
                    setProcessoAberto(null)
                    setPagamentoEmAndamento(true)
                    setStatusUi("identificado")
                  }}
                  onAtualizado={(processo) => {
                    setProcessoAberto(processo)
                  }}
                  onLiberado={() => {
                    setProcessoAberto(null)
                    setMetodoSelecionado(null)
                    setPagamentoEmAndamento(false)
                    setAttemptId(null)
                    submitLock.current = false
                    setStatusUi("idle")
                  }}
                />
              ) : null}

              <PremiumPageCard
                context="clientes"
                className="checkout-card checkout-card--pagamento"
                aria-labelledby="checkout-forma-pagamento"
              >
                <h2
                  id="checkout-forma-pagamento"
                  className="checkout-typo-title"
                >
                  Forma de pagamento
                </h2>
                <p className="checkout-typo-aux mt-2">
                  Escolha como deseja pagar a assinatura mensal.
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void selecionarMetodo("cartao")}
                    disabled={metodosBloqueados}
                    aria-pressed={metodoSelecionado === "cartao"}
                    className="checkout-metodo"
                  >
                    <span className="flex w-full items-start justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <CreditCard
                          className="h-5 w-5 text-accent"
                          aria-hidden
                        />
                        <span className="text-base font-semibold text-foreground">
                          Cartão de crédito
                        </span>
                      </span>
                      {metodoSelecionado === "cartao" ? (
                        <span className="checkout-metodo__check" aria-hidden>
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      ) : null}
                    </span>
                    <span className="checkout-typo-aux pl-7">
                      Renovação automática todo mês
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void selecionarMetodo("pix")}
                    disabled={metodosBloqueados || recuperandoPix}
                    aria-pressed={metodoSelecionado === "pix"}
                    className="checkout-metodo"
                  >
                    <span className="flex w-full items-start justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <QrCode className="h-5 w-5 text-accent" aria-hidden />
                        <span className="text-base font-semibold text-foreground">
                          Pix
                        </span>
                      </span>
                      {metodoSelecionado === "pix" ? (
                        <span className="checkout-metodo__check" aria-hidden>
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      ) : null}
                    </span>
                    <span className="checkout-typo-aux pl-7">
                      Pagamento manual a cada mês
                    </span>
                  </button>
                </div>

                {pixGerado && !pagamentoConcluido ? (
                  <p className="checkout-typo-aux mt-3">
                    Quer pagar com cartão? Selecione acima — o Pix atual será
                    cancelado.
                  </p>
                ) : null}

                {/* Cartão */}
                <div
                  className={`mt-6 transition-opacity duration-300 ${
                    mostrandoCartao ? "opacity-100" : "hidden opacity-0"
                  }`}
                  aria-hidden={!mostrandoCartao}
                >
                  <div className="rounded-xl border border-border bg-surface p-4">
                    <div id="mp-card-bricks-container" />
                    {mostrandoCartao && !bricksCarregado ? (
                      <div className="space-y-3 py-4" aria-busy="true">
                        <div className="h-10 animate-pulse rounded-lg bg-border/40 motion-reduce:animate-none" />
                        <div className="h-10 animate-pulse rounded-lg bg-border/40 motion-reduce:animate-none" />
                        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-border/30 motion-reduce:animate-none" />
                        <p className="checkout-typo-aux pt-2 text-center">
                          Carregando formulário seguro…
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <label className="checkout-typo-body mt-4 flex min-h-11 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={termosAceitos}
                      onChange={(e) => setTermosAceitos(e.target.checked)}
                      className="mt-1 h-5 w-5 rounded border-border accent-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                    />
                    <span>
                      Li e concordo com os termos de uso e a cobrança mensal
                      recorrente no cartão.
                    </span>
                  </label>

                  <p className="checkout-typo-aux mt-3 flex items-center gap-2">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-accent"
                      aria-hidden
                    />
                    Pagamento processado com segurança pelo Mercado Pago
                  </p>
                </div>

                {/* Pix */}
                {mostrandoPix ? (
                  <div className="mt-6 transition-opacity duration-300">
                    <CheckoutPixPanel
                      accountEmail={accountEmail}
                      accountCpf={accountCpf}
                      gerando={gerandoPix}
                      pix={pixData}
                      onGerarPix={gerarPix}
                      expirado={pixExpirado && pixGerado}
                      regeneracaoDisponivel
                      onGerarNovoPix={gerarNovoPixAposExpiracao}
                    />
                  </div>
                ) : null}

                {!metodoSelecionado && !processoAberto ? (
                  <div className="checkout-placeholder" role="status">
                    <span className="checkout-placeholder__icon" aria-hidden>
                      <WalletCards className="h-6 w-6" />
                    </span>
                    <p className="text-base font-semibold text-foreground">
                      Escolha como pagar para continuar
                    </p>
                    <p className="checkout-typo-aux max-w-sm">
                      Selecione Pix ou cartão de crédito acima para liberar o
                      formulário de pagamento.
                    </p>
                  </div>
                ) : null}
              </PremiumPageCard>
            </>
          )}
        </section>

        <aside
          className="checkout-grid__aside"
          aria-label="Resumo do pedido"
        >
          <CheckoutResumoPainel {...propsResumo} variante="completo" />
        </aside>
      </div>

      {/* Mobile: zona de estado (quando não há card de sucesso em destaque) */}
      {!planoAtivado ? (
        <div className="checkout-estado-mobile mt-6">
          <CheckoutResumoPainel {...propsResumo} variante="estado" />
        </div>
      ) : null}

      {/* Mobile CTA fixo */}
      {!pagamentoConcluido && !processoAberto ? (
        <div className="checkout-mobile-bar">
          <div className="mx-auto flex max-w-[75rem] items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="checkout-typo-label uppercase tracking-[0.12em]">
                Total
              </p>
              <p className="checkout-typo-price">
                R$ {formatarMoeda(precoFinalArredondado)}
                <span className="ml-1 text-sm font-normal text-concreto">
                  /mês
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const alvo = document.getElementById(
                  "checkout-forma-pagamento",
                )
                alvo?.scrollIntoView({ behavior: "smooth", block: "start" })
                if (!metodoSelecionado) {
                  toast.message("Escolha Pix ou cartão para continuar.")
                }
              }}
              className="checkout-cta shrink-0"
            >
              {metodoSelecionado === "pix" && !pixGerado
                ? "Gerar Pix"
                : metodoSelecionado === "cartao"
                  ? "Pagar com cartão"
                  : pixGerado
                    ? "Ver pagamento"
                    : "Continuar"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
