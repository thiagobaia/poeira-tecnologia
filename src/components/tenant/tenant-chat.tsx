"use client"

import { useState, useRef, useEffect } from "react"
import { cn } from "@/lib/cn"
import { ArrowUp, Lock, X } from "lucide-react"
import { EVENTO_ABRIR_SUPORTE } from "@/components/layout/tenant-sidebar"

type Mensagem = {
  role: "user" | "assistant"
  content: string
}

type TenantChatProps = {
  bloqueado: boolean
  nomeNegocio: string
  nicho: string
}

export function TenantChat({ bloqueado, nomeNegocio, nicho }: TenantChatProps) {
  const [aberto, setAberto] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [input, setInput] = useState("")
  const [carregando, setCarregando] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensagens])

  // "Suporte" no menu abre o chat sem sair do subdomínio.
  useEffect(() => {
    const abrir = () => setAberto(true)
    window.addEventListener(EVENTO_ABRIR_SUPORTE, abrir)
    return () => window.removeEventListener(EVENTO_ABRIR_SUPORTE, abrir)
  }, [])

  async function enviar(sugestao?: string) {
    const texto = (sugestao ?? input).trim()
    if (!texto || carregando) return

    const novasMensagens: Mensagem[] = [
      ...mensagens,
      { role: "user", content: texto },
    ]
    setMensagens(novasMensagens)
    setInput("")
    setCarregando(true)

    try {
      const res = await fetch("/api/tenant-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagens: novasMensagens, nomeNegocio, nicho }),
      })
      const data = await res.json()
      setMensagens((prev) => [
        ...prev,
        { role: "assistant", content: data.resposta ?? "Erro ao processar." },
      ])
    } catch {
      setMensagens((prev) => [
        ...prev,
        { role: "assistant", content: "Erro ao conectar. Tente novamente." },
      ])
    } finally {
      setCarregando(false)
    }
  }

  const NICHO_GREETING: Record<string, string> = {
    BARBEARIA: "Como posso ajudar sua barbearia hoje?",
    ACADEMIA: "Como posso ajudar sua academia hoje?",
    PETSHOP: "Como posso ajudar seu pet shop hoje?",
    ESTETICA: "Como posso ajudar sua estética hoje?",
  }

  const greeting = NICHO_GREETING[nicho] ?? "Como posso ajudar hoje?"

  return (
    <div className="tenant-chat fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4 z-40 flex flex-col items-end gap-3 md:bottom-6 md:right-6">
      {aberto && (
        <div className="janela-caixa flex w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[28px] bg-surface shadow-[0_16px_48px_-12px_rgb(16_28_36/0.35)]">
          <div className="flex items-center justify-between px-6 pb-1 pt-5">
            <div className="flex items-center gap-2">
              <div>
                <p className="text-xl font-medium tracking-[-0.03em]">Pergunte à IA</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Fechar assistente"
              className="-mr-2 grid size-10 place-items-center rounded-full text-aco hover:bg-[var(--trilho)] hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          {bloqueado ? (
            <div className="flex flex-col items-center justify-center gap-4 p-6 text-center">
              <Lock className="size-6 text-[var(--color-text-secondary)]" aria-hidden />
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                Assistente inteligente
              </p>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Disponível para assinantes. Assine um plano para desbloquear.
              </p>
              <a
                href={`${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/precos`}
                className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold"
              >
                Ver planos →
              </a>
            </div>
          ) : (
            <>
              <div className="max-h-80 flex-1 space-y-2 overflow-y-auto px-5 py-3">
                {mensagens.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-base text-aco">{greeting}</p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                      {["Quem está marcado hoje?", "Quanto entrou hoje?", "Quem é o próximo?"].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void enviar(s)}
                          className="btn-suave"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {mensagens.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "mensagem-entra max-w-[85%] rounded-[20px] px-4 py-2.5 text-[15px] leading-snug",
                      msg.role === "user"
                        ? "ml-auto rounded-br-lg bg-[var(--noite)] text-white"
                        : "rounded-bl-lg bg-[var(--trilho)]",
                    )}
                  >
                    {msg.role === "assistant"
                      ? msg.content.split("\n").map((linha, j, arr) => (
                          <span key={j}>
                            {linha}
                            {j < arr.length - 1 && <br />}
                          </span>
                        ))
                      : msg.content}
                  </div>
                ))}
                {carregando && (
                  <div className="max-w-[85%] rounded-[20px] rounded-bl-lg bg-[var(--trilho)] px-4 py-2.5 text-[15px] text-aco">
                    Digitando...
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <div className="m-3 flex gap-1 rounded-full bg-[var(--trilho)] p-1.5">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && enviar()}
                  placeholder="Pergunte algo" aria-label="Pergunta para a IA"
                  className="busca-lisa min-w-0 flex-1 bg-transparent px-4 text-base outline-none"
                />
                <button
                  type="button"
                  onClick={() => void enviar()}
                  aria-label="Enviar"
                  disabled={carregando || !input.trim()}
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background disabled:opacity-35"
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
              </div>
            </>
          )}
        </div>
      )}

    </div>
  )
}
