"use client"

import { BillingFrame, BillingMoney } from "@/components/billing"
import {
  copyStatusCheckout,
  type StatusCheckoutUi,
} from "@/lib/checkout-status"
import {
  Check,
  ChevronDown,
  Headphones,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import Link from "next/link"

type CheckoutResumoPainelProps = {
  plano: {
    nome: string
    preco: number
    precoOriginal?: number
    seloPromocao?: string | null
    descricao: string
    features: string[]
  }
  precoFinal: number
  desconto: number
  cupomValido: boolean
  cupomCodigo: string
  codigoAfiliado: string | null
  metodo: "cartao" | "pix" | null
  statusUi: StatusCheckoutUi
  mensagem?: string | null
  verificandoManual?: boolean
  onVerificarPagamento?: () => void
  cupomAberto?: boolean
  onAbrirCupom?: () => void
  onCupomChange?: (valor: string) => void
  onAplicarCupom?: () => void
  verificandoCupom?: boolean
  cupomBloqueado?: boolean
  /**
   * completo — resumo + zona de estado (desktop sticky)
   * compacto — topo mobile/tablet recolhível
   * estado — só a zona de estado (mobile, abaixo do pagamento)
   */
  variante?: "completo" | "compacto" | "estado"
  resumoAberto?: boolean
  onToggleResumo?: () => void
  /** Esconde CTA "Ir para o painel" quando o card de sucesso já o mostra. */
  ocultarCtaPainel?: boolean
}

function formatarMoeda(valor: number): string {
  return valor.toFixed(2).replace(".", ",")
}

function InicialPlano({ nome }: { nome: string }) {
  const letra = (nome.trim().charAt(0) || "K").toUpperCase()
  return (
    <span
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))] font-display text-lg font-bold text-accent"
      aria-hidden
    >
      {letra}
    </span>
  )
}

export function CheckoutResumoPainel({
  plano,
  precoFinal,
  desconto,
  cupomValido,
  cupomCodigo,
  codigoAfiliado,
  metodo,
  statusUi,
  mensagem,
  verificandoManual,
  onVerificarPagamento,
  cupomAberto = false,
  onAbrirCupom,
  onCupomChange,
  onAplicarCupom,
  verificandoCupom = false,
  cupomBloqueado = false,
  variante = "completo",
  resumoAberto = true,
  onToggleResumo,
  ocultarCtaPainel = false,
}: CheckoutResumoPainelProps) {
  const itensInclusos = plano.features
  const copy = copyStatusCheckout(statusUi, metodo)
  const mostrarZonaEstado = statusUi !== "idle" || metodo != null
  const pollando =
    statusUi === "aguardando" ||
    statusUi === "identificado" ||
    statusUi === "verificando" ||
    statusUi === "gerando_cobranca" ||
    statusUi === "falha_comunicacao"

  const zonaEstado = mostrarZonaEstado ? (
    <div
      role="status"
      aria-live="polite"
      className="checkout-estado-zona rounded-xl border border-border bg-surface p-4 transition-opacity duration-300"
      data-checkout-status={statusUi}
    >
      <div className="flex items-start gap-3">
        <StatusDot status={statusUi} />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-foreground">
            {copy.titulo}
          </p>
          <p className="checkout-typo-aux mt-1">{copy.descricao}</p>
          {mensagem && statusUi === "falha_comunicacao" ? (
            <p className="checkout-typo-aux mt-2">{mensagem}</p>
          ) : null}
          {mensagem && statusUi === "recusado" ? (
            <p className="mt-2 text-[0.9375rem] leading-normal text-[var(--error)]">
              {mensagem}
            </p>
          ) : null}
        </div>
      </div>

      {pollando && onVerificarPagamento ? (
        <button
          type="button"
          onClick={onVerificarPagamento}
          disabled={verificandoManual}
          className="checkout-focus-ring mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-[0.9375rem] font-semibold text-accent underline-offset-4 transition-colors duration-200 hover:underline disabled:opacity-60"
        >
          {verificandoManual ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : null}
          Verificar pagamento
        </button>
      ) : null}

      {statusUi === "ativado" && !ocultarCtaPainel ? (
        <Link href="/dashboard" className="checkout-cta mt-4 w-full">
          Ir para o painel
        </Link>
      ) : null}
    </div>
  ) : null

  if (variante === "estado") {
    return zonaEstado
  }

  const cupomProps = {
    cupomAberto,
    onAbrirCupom,
    onCupomChange,
    onAplicarCupom,
    verificandoCupom,
    cupomBloqueado,
  }

  if (variante === "compacto") {
    return (
      <BillingFrame
        className="checkout-card checkout-card--compacto overflow-hidden"
      >
        <button
          type="button"
          onClick={onToggleResumo}
          className="checkout-focus-ring flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--ember)_4%,var(--card))]"
          aria-expanded={resumoAberto}
        >
          <div className="flex min-w-0 items-center gap-3">
            <InicialPlano nome={plano.nome} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-[var(--ink)]">
                {plano.nome}
              </p>
              <p className="checkout-typo-aux">Cobrança mensal</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <p className="checkout-typo-price text-xl">
              <BillingMoney valor={precoFinal} destaque />
            </p>
            <ChevronDown
              className={`h-5 w-5 text-[var(--slate)] transition-transform duration-200 ${
                resumoAberto ? "rotate-180" : ""
              }`}
              aria-hidden
            />
          </div>
        </button>
        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-out ${
            resumoAberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="overflow-hidden">
            <div className="space-y-4 border-t border-[var(--line)] px-4 py-4">
              <ResumoFixo
                plano={plano}
                precoFinal={precoFinal}
                desconto={desconto}
                cupomValido={cupomValido}
                cupomCodigo={cupomCodigo}
                codigoAfiliado={codigoAfiliado}
                itensInclusos={itensInclusos}
                {...cupomProps}
              />
            </div>
          </div>
        </div>
      </BillingFrame>
    )
  }

  return (
    <BillingFrame className="checkout-card">
      <ResumoFixo
        plano={plano}
        precoFinal={precoFinal}
        desconto={desconto}
        cupomValido={cupomValido}
        cupomCodigo={cupomCodigo}
        codigoAfiliado={codigoAfiliado}
        itensInclusos={itensInclusos}
        {...cupomProps}
      />

      {zonaEstado ? <div className="mt-6">{zonaEstado}</div> : null}

      <SelosResumo />
    </BillingFrame>
  )
}

function CupomNoCard({
  cupomAberto,
  cupomCodigo,
  cupomValido,
  desconto,
  codigoAfiliado,
  cupomBloqueado,
  verificandoCupom,
  onAbrirCupom,
  onCupomChange,
  onAplicarCupom,
}: {
  cupomAberto: boolean
  cupomCodigo: string
  cupomValido: boolean
  desconto: number
  codigoAfiliado: string | null
  cupomBloqueado: boolean
  verificandoCupom: boolean
  onAbrirCupom?: () => void
  onCupomChange?: (valor: string) => void
  onAplicarCupom?: () => void
}) {
  if (cupomValido && desconto > 0) {
    return (
      <p className="mt-4 rounded-lg bg-[color-mix(in_srgb,var(--status-confirmado)_10%,var(--surface))] px-3 py-2.5 text-[0.9375rem] font-semibold text-[var(--status-confirmado)]">
        Cupom {cupomCodigo} · {desconto}% off
        {codigoAfiliado ? ` · ${codigoAfiliado}` : ""}
      </p>
    )
  }

  if (!onAbrirCupom && !onCupomChange) return null

  if (!cupomAberto) {
    return (
      <button
        type="button"
        onClick={onAbrirCupom}
        disabled={cupomBloqueado}
        className="checkout-focus-ring mt-4 inline-flex min-h-11 items-center rounded-lg px-1 text-[0.9375rem] font-semibold text-accent underline-offset-4 transition-colors duration-200 hover:underline disabled:opacity-60"
      >
        Tenho um cupom
      </button>
    )
  }

  return (
    <div className="checkout-cupom-row">
      <input
        value={cupomCodigo}
        onChange={(e) => onCupomChange?.(e.target.value.toUpperCase())}
        placeholder="CODIGO10"
        disabled={cupomBloqueado}
        aria-label="Código do cupom"
      />
      <button
        type="button"
        onClick={onAplicarCupom}
        disabled={cupomBloqueado || verificandoCupom || !cupomCodigo.trim()}
      >
        {verificandoCupom ? "..." : "Aplicar"}
      </button>
    </div>
  )
}

function SelosResumo() {
  return (
    <ul className="checkout-selos">
      <li>
        <ShieldCheck aria-hidden />
        Pagamento seguro
      </li>
      <li>
        <Headphones aria-hidden />
        Suporte rápido
      </li>
      <li>
        <Sparkles aria-hidden />
        Sem fidelidade
      </li>
    </ul>
  )
}

function ResumoFixo({
  plano,
  precoFinal,
  desconto,
  cupomValido,
  cupomCodigo,
  codigoAfiliado,
  itensInclusos,
  cupomAberto = false,
  onAbrirCupom,
  onCupomChange,
  onAplicarCupom,
  verificandoCupom = false,
  cupomBloqueado = false,
}: {
  plano: {
    nome: string
    preco: number
    precoOriginal?: number
    seloPromocao?: string | null
    descricao: string
  }
  precoFinal: number
  desconto: number
  cupomValido: boolean
  cupomCodigo: string
  codigoAfiliado: string | null
  itensInclusos: string[]
  cupomAberto?: boolean
  onAbrirCupom?: () => void
  onCupomChange?: (valor: string) => void
  onAplicarCupom?: () => void
  verificandoCupom?: boolean
  cupomBloqueado?: boolean
}) {
  return (
    <>
      <p className="checkout-typo-label uppercase tracking-[0.14em]">
        Resumo do pedido
      </p>

      <div className="mt-4 flex items-start gap-3">
        <InicialPlano nome={plano.nome} />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold leading-tight text-foreground">
            {plano.nome}
          </p>
          {plano.descricao ? (
            <p className="checkout-typo-aux mt-1">{plano.descricao}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-5">
        {plano.seloPromocao ? (
          <p className="mb-1 text-xs font-semibold text-[var(--marca-operacional)]">
            {plano.seloPromocao}
          </p>
        ) : null}
        {desconto > 0 ||
        (plano.precoOriginal != null &&
          plano.precoOriginal !== plano.preco) ? (
          <p className="checkout-typo-aux line-through tabular-nums">
            R${" "}
            {formatarMoeda(
              desconto > 0
                ? plano.preco
                : (plano.precoOriginal ?? plano.preco),
            )}
          </p>
        ) : null}
        <p className="checkout-typo-price checkout-typo-price--lg tabular-nums">
          R$ {formatarMoeda(precoFinal)}
          <span className="ml-1 text-base font-semibold text-concreto">
            /mês
          </span>
        </p>
      </div>

      {itensInclusos.length > 0 ? (
        <div className="mt-6">
          <p className="checkout-typo-label uppercase tracking-[0.14em]">
            Incluído no plano
          </p>
          <ul className="mt-3 space-y-2.5">
            {itensInclusos.map((item) => (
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

      <CupomNoCard
        cupomAberto={cupomAberto}
        cupomCodigo={cupomCodigo}
        cupomValido={cupomValido}
        desconto={desconto}
        codigoAfiliado={codigoAfiliado}
        cupomBloqueado={cupomBloqueado}
        verificandoCupom={verificandoCupom}
        onAbrirCupom={onAbrirCupom}
        onCupomChange={onCupomChange}
        onAplicarCupom={onAplicarCupom}
      />

      <div className="mt-6 flex items-center justify-between border-t border-border pt-5">
        <span className="text-base font-semibold text-foreground">Total</span>
        <span className="checkout-typo-price">
          R$ {formatarMoeda(precoFinal)}
        </span>
      </div>
    </>
  )
}

function StatusDot({ status }: { status: StatusCheckoutUi }) {
  const cor =
    status === "ativado" || status === "identificado"
      ? "bg-[var(--status-confirmado)]"
      : status === "recusado" || status === "expirado"
        ? "bg-[var(--error)]"
        : "bg-[var(--status-aguardando)]"
  const ping =
    status === "aguardando" ||
    status === "identificado" ||
    status === "verificando" ||
    status === "gerando_cobranca"

  return (
    <span className="relative mt-1.5 flex h-2.5 w-2.5 shrink-0">
      {ping ? (
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none ${cor}`}
        />
      ) : null}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${cor}`} />
    </span>
  )
}
