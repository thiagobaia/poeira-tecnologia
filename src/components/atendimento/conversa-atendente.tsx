"use client"

import { cn } from "@/lib/cn"
import {
  AREA_CHAMADO_LABEL,
  PRIORIDADE_CHAMADO_COR,
  PRIORIDADE_CHAMADO_LABEL,
  STATUS_CHAMADO_COR,
  STATUS_CHAMADO_LABEL,
  anexoEhFoto,
  codigoChamado,
  urlDoAnexo,
} from "@/lib/chamados-ui"
import { Paperclip } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

type Mensagem = {
  id: string
  autorTipo: string
  autorNome: string
  conteudo: string
  anexos: string[]
  geradoPorIA?: boolean
  criadoEm: string | Date
}

type Chamado = {
  id: string
  titulo: string
  status: string
  prioridade?: string
  areaDestino?: string
  abertoPor?: string
  atendente?: { id: string; nome: string } | null
  abertoPorProfissional?: { nome: string; cargo: string } | null
  /** Nulo em chamados internos abertos por profissional Poeira Tecnologia. */
  account: { nome: string; nicho: string | null } | null
}

type ConversaAtendenteProps = {
  chamado: Chamado & { mensagens: Mensagem[] }
  profissionalId: string | null
  userRole: string
  /** Link "← Fila". Default `/atendimento`. */
  voltarHref?: string
  /** Mostra encaminhar para outras áreas. Default true. */
  permitirEncaminhar?: boolean
  /** Controles extras do admin (urgência, status livre, atribuir). */
  modoAdmin?: boolean
  profissionaisAtribuicao?: { id: string; nome: string; cargo: string }[]
  /** Dono do chamado em outra área: só lê e responde, sem alterar status/urgência. */
  modoSomenteLeitura?: boolean
}

const AREAS_ENCAMINHAR = [
  { value: "SUPORTE", label: "Suporte" },
  { value: "COMERCIAL", label: "Comercial" },
  { value: "FINANCEIRO", label: "Financeiro" },
  { value: "MARKETING", label: "Marketing" },
  { value: "TECNICO", label: "Técnico" },
] as const

const STATUS_ADMIN = [
  "ABERTO",
  "EM_ATENDIMENTO",
  "AGUARDANDO_CLIENTE",
  "AGUARDANDO_INTERNO",
  "RESOLVIDO",
  "FECHADO",
] as const

export function ConversaAtendente({
  chamado: chamadoInicial,
  profissionalId: _profissionalId,
  userRole: _userRole,
  voltarHref = "/atendimento",
  permitirEncaminhar = true,
  modoAdmin = false,
  profissionaisAtribuicao = [],
  modoSomenteLeitura = false,
}: ConversaAtendenteProps) {
  const router = useRouter()
  const [chamado, setChamado] = useState(chamadoInicial)
  const [mensagens, setMensagens] = useState(chamadoInicial.mensagens)
  const [input, setInput] = useState("")
  const [arquivos, setArquivos] = useState<File[]>([])
  const seletor = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [sugerindoIA, setSugerindoIA] = useState(false)
  const [rascunhoIA, setRascunhoIA] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensagens])

  useEffect(() => {
    async function atualizar() {
      if (document.hidden) return
      const res = await fetch(`/api/atendimento/chamados/${chamado.id}`, { cache: "no-store" }).catch(() => null)
      if (!res?.ok) return
      const data = await res.json()
      setMensagens((antes) => (antes.length === data.mensagens.length && antes.at(-1)?.id === data.mensagens.at(-1)?.id ? antes : data.mensagens))
      setChamado((prev) => ({ ...prev, ...data.chamado, abertoPorProfissional: prev.abertoPorProfissional }))
    }
    // A primeira já marca como lida para a equipe.
    void atualizar()
    const interval = setInterval(() => void atualizar(), 4000)
    return () => clearInterval(interval)
  }, [chamado.id])

  function juntar(novos: File[]) {
    const bons = novos.filter((f) => /^image\/(jpeg|png|webp)$|^application\/pdf$/.test(f.type) && f.size <= 8 * 1024 * 1024)
    if (bons.length < novos.length) toast.error("Mande foto (JPG, PNG, WEBP) ou PDF de até 8 MB.")
    setArquivos((a) => [...a, ...bons].slice(0, 3))
  }

  async function enviarMensagem() {
    if (enviando || (!input.trim() && !arquivos.length)) return
    setEnviando(true)
    const corpo = new FormData()
    corpo.set("conteudo", input)
    corpo.set("geradoPorIA", String(rascunhoIA))
    arquivos.forEach((a) => corpo.append("arquivos", a))
    const res = await fetch(`/api/atendimento/chamados/${chamado.id}/mensagens`, { method: "POST", body: corpo }).catch(() => null)
    const data = await res?.json().catch(() => null)
    if (res?.ok) {
      setInput("")
      setArquivos([])
      setRascunhoIA(false)
      setMensagens((prev) => (prev.some((m) => m.id === data.mensagem.id) ? prev : [...prev, data.mensagem]))
      if (chamado.status === "ABERTO") {
        setChamado((prev) => ({ ...prev, status: "EM_ATENDIMENTO" }))
      }
    } else {
      toast.error(data?.error ?? "Erro ao enviar mensagem.")
    }
    setEnviando(false)
  }

  async function sugerirComIA() {
    setSugerindoIA(true)
    const res = await fetch(
      `/api/atendimento/chamados/${chamado.id}/sugerir`,
      { method: "POST" },
    )
    if (res.ok) {
      const data = await res.json()
      if (typeof data.sugestao === "string" && data.sugestao.trim()) {
        setInput(data.sugestao.trim())
        setRascunhoIA(true)
        toast.success("Sugestão da IA pronta — revise antes de enviar.")
      } else {
        toast.error("A IA não retornou sugestão.")
      }
    } else {
      toast.error("Erro ao sugerir com IA.")
    }
    setSugerindoIA(false)
  }

  async function mudarStatus(status: string) {
    setProcessando(true)
    const res = await fetch(`/api/atendimento/chamados/${chamado.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      setChamado((prev) => ({ ...prev, status }))
      toast.success("Status atualizado!")
      router.refresh()
    } else {
      toast.error("Erro ao atualizar status.")
    }
    setProcessando(false)
  }

  async function mudarPrioridade(prioridade: string) {
    setProcessando(true)
    const res = await fetch(
      `/api/atendimento/chamados/${chamado.id}/prioridade`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prioridade }),
      },
    )
    if (res.ok) {
      setChamado((prev) => ({ ...prev, prioridade }))
      toast.success("Urgência atualizada!")
      router.refresh()
    } else {
      toast.error("Erro ao atualizar urgência.")
    }
    setProcessando(false)
  }

  async function atribuir(atendenteId: string) {
    setProcessando(true)
    const res = await fetch(`/api/atendimento/chamados/${chamado.id}/atribuir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ atendenteId }),
    })
    if (res.ok) {
      const prof = profissionaisAtribuicao.find((p) => p.id === atendenteId)
      setChamado((prev) => ({
        ...prev,
        status: "EM_ATENDIMENTO",
        atendente: prof
          ? { id: prof.id, nome: prof.nome }
          : prev.atendente,
      }))
      toast.success("Chamado atribuído!")
      router.refresh()
    } else {
      toast.error("Erro ao atribuir.")
    }
    setProcessando(false)
  }

  async function encaminhar(areaDestino: string) {
    if (!areaDestino) return
    setProcessando(true)
    const res = await fetch(
      `/api/atendimento/chamados/${chamado.id}/encaminhar`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ areaDestino }),
      },
    )
    if (res.ok) {
      toast.success("Chamado encaminhado.")
      router.push(voltarHref)
      router.refresh()
    } else {
      const data = await res.json().catch(() => ({}))
      toast.error(
        typeof data.error === "string" ? data.error : "Erro ao encaminhar.",
      )
    }
    setProcessando(false)
  }

  async function baixarLog() {
    const linhas = mensagens
      .map(
        (m) =>
          `[${new Date(m.criadoEm).toLocaleString("pt-BR")}] ${m.autorNome}: ${m.conteudo}`,
      )
      .join("\n")
    const origem =
      chamado.account?.nome ??
      chamado.abertoPorProfissional?.nome ??
      chamado.abertoPor ??
      "Interno"
    const blob = new Blob(
      [`Chamado: ${chamado.titulo}\nOrigem: ${origem}\n\n${linhas}`],
      { type: "text/plain" },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `chamado-${chamado.id}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const encerrado =
    chamado.status === "RESOLVIDO" || chamado.status === "FECHADO"

  const nomeAbridor =
    chamado.account?.nome ??
    chamado.abertoPorProfissional?.nome ??
    chamado.abertoPor ??
    "Desconhecido"
  const tipoAbridor = chamado.account ? "Cliente" : "Profissional"

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link
            href={voltarHref}
            className="text-[15px] text-muted hover:text-foreground"
          >
            ← {modoAdmin ? "Central de Chamados" : "Fila"}
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-foreground">
            {chamado.titulo}
          </h1>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                STATUS_CHAMADO_COR[chamado.status],
              )}
            >
              {STATUS_CHAMADO_LABEL[chamado.status] ?? chamado.status}
            </span>
            {chamado.prioridade && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  PRIORIDADE_CHAMADO_COR[chamado.prioridade],
                )}
              >
                {PRIORIDADE_CHAMADO_LABEL[chamado.prioridade] ??
                  chamado.prioridade}
              </span>
            )}
            {chamado.areaDestino && (
              <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)]">
                {AREA_CHAMADO_LABEL[chamado.areaDestino] ?? chamado.areaDestino}
              </span>
            )}
            <span className="text-xs text-muted">
              {codigoChamado(chamado.id)}
            </span>
            <span className="text-xs text-muted">·</span>
            <span className="text-xs text-muted">
              {tipoAbridor}: {nomeAbridor}
              {chamado.abertoPorProfissional?.cargo
                ? ` (${AREA_CHAMADO_LABEL[chamado.abertoPorProfissional.cargo] ?? chamado.abertoPorProfissional.cargo})`
                : ""}
              {chamado.account?.nicho
                ? ` · ${String(chamado.account.nicho).toLowerCase()}`
                : ""}
            </span>
            {chamado.atendente && (
              <>
                <span className="text-xs text-muted">·</span>
                <span className="text-xs text-emerald-700 dark:text-emerald-300">
                  Atendido por: {chamado.atendente.nome}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex gap-2 flex-wrap justify-end">
          <button
            type="button"
            onClick={baixarLog}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            ↓ Log
          </button>
          {!encerrado && !modoSomenteLeitura && (
            <>
              {(modoAdmin || permitirEncaminhar) && chamado.prioridade ? (
                <select
                  value={chamado.prioridade}
                  disabled={processando}
                  onChange={(e) => mudarPrioridade(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground outline-none"
                >
                  {Object.entries(PRIORIDADE_CHAMADO_LABEL).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        Urgência: {label}
                      </option>
                    ),
                  )}
                </select>
              ) : null}

              {modoAdmin ? (
                <select
                  value={chamado.status}
                  disabled={processando}
                  onChange={(e) => mudarStatus(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground outline-none"
                >
                  {STATUS_ADMIN.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_CHAMADO_LABEL[s]}
                    </option>
                  ))}
                </select>
              ) : null}

              {modoAdmin && profissionaisAtribuicao.length > 0 ? (
                <select
                  defaultValue=""
                  disabled={processando}
                  onChange={(e) => {
                    if (e.target.value) {
                      atribuir(e.target.value)
                      e.target.value = ""
                    }
                  }}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground outline-none"
                >
                  <option value="">Atribuir…</option>
                  {profissionaisAtribuicao.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              ) : null}

              {permitirEncaminhar ? (
                <select
                  defaultValue=""
                  disabled={processando}
                  onChange={(e) => {
                    if (e.target.value) {
                      encaminhar(e.target.value)
                      e.target.value = ""
                    }
                  }}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground outline-none"
                >
                  <option value="">Encaminhar para…</option>
                  {[...AREAS_ENCAMINHAR, { value: "ADMIN", label: "Admin" }]
                    .filter(
                      (a) => a.value !== (chamado.areaDestino ?? "SUPORTE"),
                    )
                    .map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                </select>
              ) : null}

              {!modoAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => mudarStatus("AGUARDANDO_CLIENTE")}
                    disabled={processando}
                    className="rounded-lg border border-purple-500/30 px-3 py-1.5 text-xs font-medium text-purple-600 hover:bg-purple-500/5"
                  >
                    Aguardando cliente
                  </button>
                  <button
                    type="button"
                    onClick={() => mudarStatus("AGUARDANDO_INTERNO")}
                    disabled={processando}
                    className="rounded-lg border border-orange-500/30 px-3 py-1.5 text-xs font-medium text-orange-700 hover:bg-orange-500/5"
                  >
                    Aguardando interno
                  </button>
                  <button
                    type="button"
                    onClick={() => mudarStatus("RESOLVIDO")}
                    disabled={processando}
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    Resolver ✓
                  </button>
                  <button
                    type="button"
                    onClick={() => mudarStatus("FECHADO")}
                    disabled={processando}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground"
                  >
                    Fechar
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col h-[max(500px,calc(100dvh-300px))] rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {mensagens.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-3",
                msg.autorTipo === "ATENDENTE"
                  ? "flex-row-reverse"
                  : msg.autorTipo === "SISTEMA"
                    ? "justify-center"
                    : "flex-row",
              )}
            >
              {msg.autorTipo === "SISTEMA" ? (
                <p className="max-w-[90%] text-center text-xs text-muted">
                  {msg.conteudo}
                  <span className="ml-2 opacity-60">
                    {new Date(msg.criadoEm).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </p>
              ) : (
                <>
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      msg.autorTipo === "ATENDENTE"
                        ? "bg-emerald-500/10 text-emerald-600"
                        : "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]",
                    )}
                  >
                    {msg.autorNome.charAt(0).toUpperCase()}
                  </div>
                  <div
                    className={cn(
                      "max-w-[75%] rounded-2xl px-4 py-2.5",
                      msg.autorTipo === "ATENDENTE"
                        ? msg.geradoPorIA
                          ? "border border-dashed border-emerald-400/70 bg-emerald-500/10 text-foreground rounded-br-sm"
                          : "bg-emerald-500 text-white rounded-br-sm"
                        : "bg-background text-foreground border border-border rounded-bl-sm",
                    )}
                  >
                    {msg.geradoPorIA ? (
                      <p className="mb-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        Sugerido pela IA · {msg.autorNome}
                      </p>
                    ) : msg.autorTipo === "ATENDENTE" ? (
                      <p className="text-xs font-semibold mb-1 opacity-80">
                        {msg.autorNome}
                      </p>
                    ) : (
                      <p className="text-xs font-semibold mb-1 opacity-60">
                        {msg.autorNome}
                      </p>
                    )}
                    <p className="text-[15px] whitespace-pre-wrap">
                      {msg.conteudo}
                    </p>
                    {msg.anexos?.length > 0 &&
                      msg.anexos.map((nome, i) => (
                        <a
                          key={i}
                          href={urlDoAnexo(chamado.id, msg.id, msg.anexos, i)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block text-[13px] underline"
                        >
                          {anexoEhFoto(nome) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={urlDoAnexo(chamado.id, msg.id, msg.anexos, i)} alt="Foto enviada" loading="lazy" className="mt-1 max-h-72 max-w-full rounded-xl object-cover" />
                          ) : (
                            `Abrir PDF ${i + 1}`
                          )}
                        </a>
                      ))}
                    <p className="text-[10px] mt-1 opacity-50">
                      {new Date(msg.criadoEm).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {!encerrado ? (
          <div className="border-t border-border p-3 space-y-2">
            {rascunhoIA ? (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Rascunho sugerido pela IA — edite se quiser antes de enviar.
              </p>
            ) : null}
            {arquivos.length ? (
              <p className="flex flex-wrap gap-2 text-[13px]">
                {arquivos.map((a, i) => (
                  <button key={`${a.name}-${i}`} type="button" onClick={() => setArquivos(arquivos.filter((_, j) => j !== i))} className="max-w-56 truncate rounded-full border border-border px-3 py-1.5" title="Tirar">
                    {a.name} ×
                  </button>
                ))}
              </p>
            ) : null}
            <div className="flex gap-2">
              <input ref={seletor} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => { juntar([...(e.target.files ?? [])]); e.target.value = "" }} />
              <button type="button" onClick={() => seletor.current?.click()} aria-label="Anexar foto ou PDF" className="grid size-11 shrink-0 place-items-center self-end rounded-xl border border-border text-muted hover:text-foreground">
                <Paperclip className="size-4" aria-hidden />
              </button>
              <textarea
                onPaste={(e) => {
                  const colados = [...e.clipboardData.files]
                  if (colados.length) {
                    e.preventDefault()
                    juntar(colados)
                  }
                }}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value)
                  if (rascunhoIA && !e.target.value.trim()) setRascunhoIA(false)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    void enviarMensagem()
                  }
                }}
                placeholder="Responder..."
                rows={2}
                className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-[15px] outline-none focus:border-[var(--accent)]"
              />
              <div className="flex flex-col gap-2 self-end">
                {!modoSomenteLeitura ? (
                  <button
                    type="button"
                    onClick={() => void sugerirComIA()}
                    disabled={sugerindoIA || enviando}
                    className="rounded-xl border border-[var(--accent)]/40 px-3 py-2 text-[13px] font-semibold text-[var(--accent)] hover:bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] disabled:opacity-50"
                  >
                    {sugerindoIA ? "Gerando…" : "Sugerir com IA"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void enviarMensagem()}
                  disabled={enviando || (!input.trim() && !arquivos.length)}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-[15px] font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  Enviar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="border-t border-border p-3 text-center text-[15px] text-muted">
            Chamado{" "}
            {(STATUS_CHAMADO_LABEL[chamado.status] ?? chamado.status).toLowerCase()}
            .
          </div>
        )}
      </div>
    </div>
  )
}
