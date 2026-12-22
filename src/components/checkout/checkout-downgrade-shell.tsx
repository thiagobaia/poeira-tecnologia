"use client"

import {
  IconArrowDown,
  IconPause,
  IconShieldRefresh,
} from "@/components/design/icons"
import { SignatureFrame } from "@/components/design/signature-frame"
import { formatarMoeda } from "@/lib/format"
import { apresentarRecursoCongelado } from "@/lib/impacto-downgrade"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

export type CheckoutDowngradeInfo = {
  planoAtual: { id: string; nome: string; preco: number }
  planoNovo: { id: string; nome: string; preco: number }
  vigenciaEm: string | null
  vigenciaEmFmt: string
  economiaMensal: number
  recursosCongelados: string[]
}

type CheckoutDowngradeShellProps = {
  downgrade: CheckoutDowngradeInfo
}

function formatarDataLongaBr(data: string | null | undefined, fallback: string) {
  if (!data) return fallback
  const d = new Date(data)
  if (Number.isNaN(d.getTime())) return fallback
  return d.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function formatarDiaAntesLongo(
  data: string | null | undefined,
  fallback: string,
) {
  if (!data) return fallback
  const d = new Date(data)
  if (Number.isNaN(d.getTime())) return fallback
  d.setDate(d.getDate() - 1)
  return d.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function ResumoMudanca({
  downgrade,
  vigenciaLonga,
  ateLonga,
  cta,
}: {
  downgrade: CheckoutDowngradeInfo
  vigenciaLonga: string
  ateLonga: string
  cta: ReactNode
}) {
  return (
    <>
      <div className="ds-resumo-bloco">
        <p className="ds-text-card">{downgrade.planoAtual.nome}</p>
        <p className="mt-1 ds-text-value">
          {formatarMoeda(downgrade.planoAtual.preco)}
          <span className="ml-1.5 text-base font-normal text-[var(--slate)]">
            / mês
          </span>
        </p>
        <p className="mt-1 ds-text-caption">até {ateLonga}</p>
      </div>

      <div className="ds-resumo-seta" aria-hidden>
        <IconArrowDown size={32} />
      </div>

      <div className="ds-resumo-bloco">
        <p className="ds-text-card">{downgrade.planoNovo.nome}</p>
        <p className="mt-1 ds-text-value">
          {formatarMoeda(downgrade.planoNovo.preco)}
          <span className="ml-1.5 text-base font-normal text-[var(--slate)]">
            / mês
          </span>
        </p>
        <p className="mt-1 ds-text-caption">a partir de {vigenciaLonga}</p>
      </div>

      {downgrade.economiaMensal > 0 ? (
        <div className="ds-resumo-economia">
          <span className="ds-text-body-strong">Economia</span>
          <span className="ds-resumo-economia__valor">
            {formatarMoeda(downgrade.economiaMensal)}
            <span className="ml-1 text-base font-normal">/ mês</span>
          </span>
        </div>
      ) : (
        <div className="mt-5 border-t border-[var(--line)] pt-5" />
      )}

      {cta}

      <Link href="/precos" className="ds-btn-link mt-3 w-full">
        Voltar aos planos
      </Link>
    </>
  )
}

export function CheckoutDowngradeShell({
  downgrade,
}: CheckoutDowngradeShellProps) {
  const router = useRouter()
  const submitLock = useRef(false)
  const [enviando, setEnviando] = useState(false)

  const vigenciaLonga = formatarDataLongaBr(
    downgrade.vigenciaEm,
    downgrade.vigenciaEmFmt,
  )
  const ateLonga = formatarDiaAntesLongo(
    downgrade.vigenciaEm,
    downgrade.vigenciaEmFmt,
  )

  async function confirmar() {
    if (enviando || submitLock.current) return
    submitLock.current = true
    setEnviando(true)
    try {
      const res = await fetch("/api/checkout/agendar-downgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: downgrade.planoNovo.id }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        message?: string
        vigenciaEmFmt?: string
      }
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível agendar a mudança.")
        return
      }
      const dataFmt = data.vigenciaEmFmt ?? downgrade.vigenciaEmFmt
      toast.success(data.message ?? `Mudança agendada para ${dataFmt}`)
      router.push("/meu-plano")
      router.refresh()
    } catch {
      toast.error("Erro ao confirmar. Tente novamente.")
    } finally {
      setEnviando(false)
      submitLock.current = false
    }
  }

  const ctaConfirmar = (
    <button
      type="button"
      disabled={enviando}
      onClick={() => void confirmar()}
      className="ds-btn-primary mt-6 w-full"
    >
      {enviando ? (
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Confirmando…
        </span>
      ) : (
        "Confirmar mudança"
      )}
    </button>
  )

  return (
    <div className="ds-cobranca">
      <div className="ds-checkout-hero">
        <h1 className="ds-text-page">
          Alterar plano para {downgrade.planoNovo.nome}
        </h1>
        <p className="ds-checkout-hero__sub">
          Você não paga nada agora. A troca acontece na renovação.
        </p>
      </div>

      <div className="ds-checkout-grid">
        <section
          className="ds-card space-y-0"
          aria-label="Como funciona a mudança"
        >
          <h2 className="ds-text-section">Como funciona</h2>

          <ol className="mt-6 list-none p-0">
            <li className="ds-passo">
              <span className="ds-passo__num" aria-hidden>
                01
              </span>
              <p className="ds-text-body">
                {downgrade.planoAtual.nome} continua até {vigenciaLonga}
              </p>
            </li>
            <li className="ds-passo">
              <span className="ds-passo__num" aria-hidden>
                02
              </span>
              <p className="ds-text-body">
                Nesse dia, o {downgrade.planoNovo.nome} entra em vigor
              </p>
            </li>
            <li className="ds-passo">
              <span className="ds-passo__num" aria-hidden>
                03
              </span>
              <p className="ds-text-body">
                Você mantém tudo do {downgrade.planoAtual.nome} até lá
              </p>
            </li>
          </ol>

          <div className="my-8 border-t border-[var(--line)]" />

          <h3 className="ds-text-card">
            O que muda quando o {downgrade.planoNovo.nome} começar
          </h3>

          {downgrade.recursosCongelados.length > 0 ? (
            <ul className="ds-recurso-lista">
              {downgrade.recursosCongelados.map((item) => {
                const { titulo, descricao } = apresentarRecursoCongelado(item, {
                  planoNovoNome: downgrade.planoNovo.nome,
                })
                return (
                  <li key={item} className="ds-recurso-linha">
                    <span className="ds-recurso-linha__icon" aria-hidden>
                      <IconPause size={20} />
                    </span>
                    <div>
                      <p className="ds-text-body-strong">{titulo}</p>
                      <p className="mt-1 ds-text-body text-[var(--slate)]">
                        {descricao}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-4 ds-text-body text-[var(--slate)]">
              Nenhum recurso extra será congelado — os limites do novo plano
              cobrem o que você usa hoje.
            </p>
          )}

          <div className="ds-reassure" role="note">
            <span className="ds-reassure__icon" aria-hidden>
              <IconShieldRefresh size={20} />
            </span>
            <p className="ds-text-body">
              Nada é apagado. Ao voltar ao {downgrade.planoAtual.nome}, tudo é
              reativado automaticamente.
            </p>
          </div>
        </section>

        <aside className="ds-checkout-grid__aside" aria-label="Resumo da mudança">
          <SignatureFrame eyebrow="Mudança">
            <ResumoMudanca
              downgrade={downgrade}
              vigenciaLonga={vigenciaLonga}
              ateLonga={ateLonga}
              cta={ctaConfirmar}
            />
          </SignatureFrame>
        </aside>
      </div>
    </div>
  )
}
