"use client"

import { cn } from "@/lib/cn"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

const STATUS_COR: Record<string, string> = {
  ABERTO: "bg-[#1F5C3F]/10 text-[#1F5C3F]",
  EM_ATENDIMENTO: "bg-amber-500/10 text-amber-600",
  AGUARDANDO_CLIENTE: "bg-purple-500/10 text-purple-600",
  AGUARDANDO_INTERNO: "bg-orange-500/10 text-orange-700",
  RESOLVIDO: "bg-emerald-500/10 text-emerald-600",
  FECHADO: "bg-gray-500/10 text-gray-500",
}

const STATUS_LABEL: Record<string, string> = {
  ABERTO: "Aberto",
  EM_ATENDIMENTO: "Em atendimento",
  AGUARDANDO_CLIENTE: "Aguardando cliente",
  AGUARDANDO_INTERNO: "Aguardando interno",
  RESOLVIDO: "Resolvido",
  FECHADO: "Fechado",
}

const PRIORIDADE_COR: Record<string, string> = {
  BAIXA: "text-muted",
  NORMAL: "text-foreground",
  ALTA: "text-amber-600 font-semibold",
  URGENTE: "text-red-500 font-bold",
}

type ChamadoItem = {
  id: string
  titulo: string
  status: string
  prioridade: string
  criadoEm: string | Date
  /** Nulo em chamados internos abertos por profissional Poeira Tecnologia. */
  account: { nome: string; nicho: string | null } | null
  abertoPor?: string
  atendente: { nome: string; avatar: string | null } | null
  _count: { mensagens: number }
  mensagens: { conteudo: string; autorTipo: string }[]
}

type ProfissionalItem = { id: string; nome: string }

type FilaChamadosShellProps = {
  chamados: ChamadoItem[]
  profissionais: ProfissionalItem[]
  userRole: string
  titulo?: string
  mostrarAssumir?: boolean
  mostrarAtribuir?: boolean
  /** Base da conversa. Default `/atendimento/chamados`. */
  basePath?: string
  eyebrow?: string
}

export function FilaChamadosShell({
  chamados,
  profissionais,
  userRole,
  titulo = "Fila de chamados",
  mostrarAssumir = true,
  mostrarAtribuir = true,
  basePath = "/atendimento/chamados",
  eyebrow = "Atendimento",
}: FilaChamadosShellProps) {
  const router = useRouter()
  const [processando, setProcessando] = useState<string | null>(null)

  async function assumir(chamadoId: string) {
    setProcessando(chamadoId)
    const res = await fetch(`/api/atendimento/chamados/${chamadoId}/assumir`, {
      method: "POST",
    })
    if (res.ok) {
      toast.success("Chamado assumido!")
      router.refresh()
      router.push(`${basePath}/${chamadoId}`)
    } else {
      toast.error("Erro ao assumir chamado.")
    }
    setProcessando(null)
  }

  async function atribuir(chamadoId: string, atendenteId: string) {
    setProcessando(chamadoId)
    const res = await fetch(`/api/atendimento/chamados/${chamadoId}/atribuir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ atendenteId }),
    })
    if (res.ok) {
      toast.success("Chamado atribuído!")
      router.refresh()
    } else {
      toast.error("Erro ao atribuir.")
    }
    setProcessando(null)
  }

  if (chamados.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-4xl mb-4">✅</p>
        <p className="font-display text-2xl font-bold text-foreground">
          Nenhum chamado
        </p>
        <p className="mt-2 text-muted">Nenhum chamado nesta lista no momento.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-muted">
          {eyebrow}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
          {titulo}
          <span className="ml-3 text-base font-normal text-muted">
            ({chamados.length})
          </span>
        </h1>
      </div>

      <div className="space-y-3">
        {chamados.map((chamado) => (
          <div
            key={chamado.id}
            className="rounded-2xl border border-border bg-surface p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      STATUS_COR[chamado.status],
                    )}
                  >
                    {STATUS_LABEL[chamado.status]}
                  </span>
                  <span className={cn("text-xs", PRIORIDADE_COR[chamado.prioridade])}>
                    {chamado.prioridade}
                  </span>
                  <span className="text-xs text-muted">
                    #{chamado.id.slice(-6)}
                  </span>
                </div>
                <Link
                  href={`${basePath}/${chamado.id}`}
                  className="mt-2 block font-semibold text-foreground hover:text-[#1F5C3F] transition"
                >
                  {chamado.titulo}
                </Link>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  {chamado.account ? (
                    <>
                      <span>{chamado.account.nome}</span>
                      <span>·</span>
                      <span className="capitalize">
                        {chamado.account.nicho?.toLowerCase()}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] px-2 py-0.5 font-semibold text-[var(--accent)]">
                        Interno Poeira Tecnologia
                      </span>
                      {chamado.abertoPor ? (
                        <>
                          <span>·</span>
                          <span>{chamado.abertoPor}</span>
                        </>
                      ) : null}
                    </>
                  )}
                  <span>·</span>
                  <span>{chamado._count.mensagens} mensagens</span>
                  <span>·</span>
                  <span>
                    {new Date(chamado.criadoEm).toLocaleDateString("pt-BR")}
                  </span>
                </div>
                {chamado.mensagens[0] && (
                  <p className="mt-2 text-sm text-muted truncate">
                    {chamado.mensagens[0].autorTipo === "CLIENTE"
                      ? "Cliente: "
                      : ""}
                    {chamado.mensagens[0].conteudo}
                  </p>
                )}
                {chamado.atendente && (
                  <p className="mt-1 text-xs text-emerald-600">
                    👤 {chamado.atendente.nome}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 shrink-0">
                <Link
                  href={`${basePath}/${chamado.id}`}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:border-[#1F5C3F] hover:text-[#1F5C3F] transition text-center"
                >
                  Abrir
                </Link>
                {mostrarAssumir && !chamado.atendente && (
                  <button
                    type="button"
                    onClick={() => assumir(chamado.id)}
                    disabled={processando === chamado.id}
                    className="rounded-lg bg-[#1F5C3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2558d4] disabled:opacity-60"
                  >
                    {processando === chamado.id ? "..." : "Assumir"}
                  </button>
                )}
                {mostrarAtribuir &&
                  userRole === "SUPER_ADMIN" &&
                  profissionais.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          atribuir(chamado.id, e.target.value)
                          e.target.value = ""
                        }
                      }}
                      className="rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-muted outline-none"
                    >
                      <option value="">Atribuir...</option>
                      {profissionais.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                  )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
