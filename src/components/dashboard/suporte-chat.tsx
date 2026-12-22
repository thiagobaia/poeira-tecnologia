"use client"

import { useState, useRef, useEffect } from "react"
import { cn } from "@/lib/cn"
import { Lock } from "lucide-react"

type Mensagem = {
  role: "user" | "assistant"
  content: string
}

type SuporteChatProps = {
  bloqueado: boolean
  nomeNegocio: string
}

export function SuporteChat({ bloqueado, nomeNegocio }: SuporteChatProps) {
  const [aberto, setAberto] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [input, setInput] = useState("")
  const [carregando, setCarregando] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensagens])

  async function enviar() {
    const texto = input.trim()
    if (!texto || carregando) return

    const novasMensagens: Mensagem[] = [
      ...mensagens,
      { role: "user", content: texto },
    ]
    setMensagens(novasMensagens)
    setInput("")
    setCarregando(true)

    try {
      const res = await fetch("/api/suporte-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagens: novasMensagens, nomeNegocio }),
      })
      const data = await res.json()
      setMensagens((prev) => [
        ...prev,
        { role: "assistant", content: data.resposta },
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

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {aberto && (
        <div className="w-80 rounded-2xl border border-border bg-surface shadow-[0_8px_32px_rgba(0,0,0,0.2)] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between bg-[#1F5C3F] px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold text-white">
                {"Poeira Tecnologia".charAt(0)}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Suporte Poeira Tecnologia</p>
                <p className="text-xs text-white/70">Responde em segundos</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="text-white/70 hover:text-white text-lg leading-none"
            >
              ×
            </button>
          </div>

          {bloqueado ? (
            <div className="flex flex-col items-center justify-center gap-4 p-6 text-center flex-1">
              <Lock className="size-6 text-muted" aria-hidden />
              <p className="text-sm font-semibold text-foreground">
                Suporte inteligente
              </p>
              <p className="text-sm text-muted">
                Disponível para assinantes. Assine um plano para desbloquear o chat com IA.
              </p>
              <a
                href={`${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/precos`}
                className="rounded-lg bg-[#1F5C3F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2558d4]"
              >
                Ver planos →
              </a>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-72">
                {mensagens.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-muted">
                      Olá! Como posso ajudar com o seu sistema hoje?
                    </p>
                  </div>
                )}
                {mensagens.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                      msg.role === "user"
                        ? "ml-auto bg-[#1F5C3F] text-white rounded-br-sm"
                        : "bg-background text-foreground rounded-bl-sm"
                    )}
                  >
                    {msg.role === "assistant"
                      ? msg.content.split("\n").map((linha, i, arr) => (
                          <span key={i}>
                            {linha}
                            {i < arr.length - 1 && <br />}
                          </span>
                        ))
                      : msg.content}
                  </div>
                ))}
                {carregando && (
                  <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-background px-3 py-2 text-sm text-muted">
                    Digitando...
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <div className="border-t border-border p-3 flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && enviar()}
                  placeholder="Digite sua dúvida..."
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[#1F5C3F]"
                />
                <button
                  type="button"
                  onClick={enviar}
                  disabled={carregando || !input.trim()}
                  className="rounded-xl bg-[#1F5C3F] px-3 py-2 text-sm font-semibold text-white hover:bg-[#2558d4] disabled:opacity-50"
                >
                  →
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <button
  type="button"
  onClick={() => setAberto(!aberto)}
  className="relative flex h-14 w-14 items-center justify-center bg-[#1F5C3F] shadow-[0_4px_20px_rgba(47,106,247,0.4)] transition hover:bg-[#2558d4]"
  style={{ borderRadius: "18px 18px 4px 18px" }}
  aria-label="Abrir suporte"
>
  {aberto ? (
    <span className="text-2xl font-light leading-none text-white">×</span>
  ) : (
    <img
      src="/k-icon.png"
      alt="K"
      className="h-7 w-7 object-contain"
    />
  )}
</button>
    </div>
  )
}
