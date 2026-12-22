"use client"

import { PremiumPageCard } from "@/components/ui/premium-card"
import {
  STATUS_CHAMADO_COR,
  STATUS_CHAMADO_LABEL,
  codigoChamado,
} from "@/lib/chamados-ui"
import { cn } from "@/lib/cn"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

type Chamado = {
  id: string
  titulo: string
  status: string
  criadoEm: string
  atendente: { nome: string; cargo: string; avatar: string | null } | null
  mensagens: { conteudo: string; criadoEm: string; autorTipo: string }[]
  _count: { mensagens: number }
}

type Mensagem = {
  id: string
  autorTipo: string
  autorNome: string
  conteudo: string
  anexos: string[]
  criadoEm: string
  atendente: { nome: string; avatar: string | null } | null
}

type ChamadoDetalhe = {
  titulo: string
  status: string
  atendente: { nome: string; cargo: string; avatar: string | null } | null
}

function capturarContextoCliente() {
  return {
    versaoPainel: "dashboard",
    browser: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    urlOrigem: typeof window !== "undefined" ? window.location.href : undefined,
  }
}

export function AbaSuporte({ accountNome: _accountNome }: { accountNome: string }) {
  const [chamados, setChamados] = useState<Chamado[]>([])
  const [chamadoAtivo, setChamadoAtivo] = useState<string | null>(null)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [chamadoDetalhe, setChamadoDetalhe] = useState<ChamadoDetalhe | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [input, setInput] = useState("")
  const [titulo, setTitulo] = useState("")
  const [descricao, setDescricao] = useState("")
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void carregarChamados()
  }, [])

  useEffect(() => {
    if (chamadoAtivo) void carregarMensagens(chamadoAtivo)
  }, [chamadoAtivo])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensagens])

  async function carregarChamados() {
    const res = await fetch("/api/chamados")
    const data = await res.json()
    setChamados(data.chamados ?? [])
    setCarregando(false)
  }

  async function carregarMensagens(id: string) {
    const res = await fetch(`/api/chamados/${id}/mensagens`)
    const data = await res.json()
    setMensagens(data.mensagens ?? [])
    setChamadoDetalhe(data.chamado)
  }

  async function criarChamado() {
    if (!titulo.trim() || !descricao.trim()) {
      toast.error("Preencha assunto e descrição.")
      return
    }
    setEnviando(true)
    const res = await fetch("/api/chamados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titulo,
        descricao,
        contexto: capturarContextoCliente(),
      }),
    })
    const data = await res.json()
    if (res.ok) {
      toast.success("Chamado aberto! Nossa equipe entrará em contato em breve.")
      setShowForm(false)
      setTitulo("")
      setDescricao("")
      await carregarChamados()
      setChamadoAtivo(data.chamado.id)
    } else {
      toast.error(data.error ?? "Erro ao abrir chamado.")
    }
    setEnviando(false)
  }

  async function enviarMensagem() {
    if (!input.trim() || !chamadoAtivo) return
    setEnviando(true)
    const res = await fetch(`/api/chamados/${chamadoAtivo}/mensagens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conteudo: input }),
    })
    if (res.ok) {
      setInput("")
      await carregarMensagens(chamadoAtivo)
      await carregarChamados()
    } else {
      toast.error("Erro ao enviar mensagem.")
    }
    setEnviando(false)
  }

  const inputCls =
    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-[15px] text-foreground outline-none focus:border-[var(--accent)]"

  if (chamadoAtivo && chamadoDetalhe) {
    const podeResponder = chamadoDetalhe.status !== "FECHADO"

    return (
      <PremiumPageCard context="servicos" aria-label="Suporte">
        <div className="flex h-[600px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setChamadoAtivo(null)}
                className="text-muted hover:text-foreground text-[15px]"
              >
                ← Voltar
              </button>
              <div>
                <p className="font-semibold text-foreground text-[15px]">
                  {chamadoDetalhe.titulo}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-semibold",
                      STATUS_CHAMADO_COR[chamadoDetalhe.status],
                    )}
                  >
                    {STATUS_CHAMADO_LABEL[chamadoDetalhe.status] ??
                      chamadoDetalhe.status}
                  </span>
                  {chamadoDetalhe.atendente && (
                    <span className="text-xs text-muted">
                      · {chamadoDetalhe.atendente.nome}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {mensagens.map((msg) =>
              msg.autorTipo === "SISTEMA" ? (
                <p
                  key={msg.id}
                  className="text-center text-xs text-muted px-4"
                >
                  {msg.conteudo}
                </p>
              ) : (
                <div
                  key={msg.id}
                  className={cn(
                    "flex gap-3",
                    msg.autorTipo === "CLIENTE"
                      ? "flex-row-reverse"
                      : "flex-row",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      msg.autorTipo === "CLIENTE"
                        ? "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]"
                        : "bg-emerald-500/10 text-emerald-600",
                    )}
                  >
                    {msg.autorNome.charAt(0).toUpperCase()}
                  </div>
                  <div
                    className={cn(
                      "max-w-[75%] rounded-2xl px-4 py-2.5",
                      msg.autorTipo === "CLIENTE"
                        ? "bg-[var(--accent)] text-white rounded-br-sm"
                        : "bg-background text-foreground rounded-bl-sm border border-border",
                    )}
                  >
                    {msg.autorTipo !== "CLIENTE" && (
                      <p className="text-xs font-semibold mb-1 opacity-60">
                        {msg.autorNome}
                      </p>
                    )}
                    <p className="text-[15px] whitespace-pre-wrap">
                      {msg.conteudo}
                    </p>
                    <p className="text-[10px] mt-1 opacity-50">
                      {new Date(msg.criadoEm).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              ),
            )}
            <div ref={bottomRef} />
          </div>

          {podeResponder ? (
            <div className="border-t border-border p-3 flex gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    void enviarMensagem()
                  }
                }}
                placeholder={
                  chamadoDetalhe.status === "RESOLVIDO"
                    ? "Ainda precisa de ajuda? Envie uma mensagem para reabrir..."
                    : "Digite sua mensagem..."
                }
                rows={2}
                className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-[15px] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => void enviarMensagem()}
                disabled={enviando || !input.trim()}
                className="self-end rounded-xl bg-[var(--accent)] px-4 py-2 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Enviar
              </button>
            </div>
          ) : (
            <div className="border-t border-border p-3 text-center text-[15px] text-muted">
              Este chamado está fechado.
            </div>
          )}
        </div>
      </PremiumPageCard>
    )
  }

  return (
    <PremiumPageCard context="servicos" aria-label="Suporte">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground text-[15px]">
              Precisa de ajuda?
            </h3>
            <p className="text-[15px] text-muted">
              Abra um chamado e acompanhe as respostas da equipe Poeira Tecnologia.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-[15px] font-semibold text-white hover:opacity-90"
          >
            + Abrir chamado
          </button>
        </div>

        {showForm && (
          <div className="rounded-2xl border border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[color-mix(in_srgb,var(--accent)_6%,transparent)] p-6 space-y-4">
            <h4 className="font-semibold text-foreground text-[15px]">
              Novo chamado
            </h4>
            <div>
              <label className="block text-[15px] font-medium text-muted mb-1">
                Assunto
              </label>
              <input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Descreva o problema em poucas palavras"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[15px] font-medium text-muted mb-1">
                Descreva seu problema
              </label>
              <textarea
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Explique o problema com detalhes..."
                rows={4}
                className={inputCls}
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void criarChamado()}
                disabled={enviando}
                className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {enviando ? "Abrindo..." : "Abrir chamado"}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-border px-5 py-2.5 text-[15px] text-muted hover:text-foreground"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {carregando ? (
          <p className="text-[15px] text-muted">Carregando...</p>
        ) : chamados.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <p className="font-semibold text-foreground text-[15px]">
              Nenhum chamado ainda
            </p>
            <p className="mt-1 text-[15px] text-muted">
              Abra um chamado e nossa equipe responderá em breve.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {chamados.map((chamado) => (
              <button
                key={chamado.id}
                type="button"
                onClick={() => setChamadoAtivo(chamado.id)}
                className="w-full rounded-2xl border border-border bg-surface p-4 text-left transition hover:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold",
                          STATUS_CHAMADO_COR[chamado.status],
                        )}
                      >
                        {STATUS_CHAMADO_LABEL[chamado.status] ?? chamado.status}
                      </span>
                      <span className="text-xs text-muted">
                        {codigoChamado(chamado.id)}
                      </span>
                    </div>
                    <p className="font-semibold text-foreground truncate text-[15px]">
                      {chamado.titulo}
                    </p>
                    <p className="mt-1 text-[13px] text-muted">
                      {new Date(chamado.criadoEm).toLocaleDateString("pt-BR")}
                      {" · "}
                      {chamado._count.mensagens}{" "}
                      {chamado._count.mensagens === 1
                        ? "mensagem"
                        : "mensagens"}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </PremiumPageCard>
  )
}
