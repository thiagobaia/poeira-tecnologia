"use client";

import { cn } from "@/lib/cn";
import { useEffect, useRef, useState } from "react";

type Mensagem = {
  role: "user" | "assistant";
  content: string;
};

type StaffPlataformaChatProps = {
  nomePainel: string;
};

/**
 * Balão flutuante Poeira Tecnologia IA — mesmo formato do chat do cliente (ícone K),
 * para painéis de profissionais.
 */
export function StaffPlataformaChat({ nomePainel }: StaffPlataformaChatProps) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [input, setInput] = useState("");
  const [carregando, setCarregando] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens]);

  async function enviar() {
    const texto = input.trim();
    if (!texto || carregando) return;

    const novasMensagens: Mensagem[] = [
      ...mensagens,
      { role: "user", content: texto },
    ];
    setMensagens(novasMensagens);
    setInput("");
    setCarregando(true);

    try {
      const res = await fetch("/api/staff-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagens: novasMensagens, nomePainel }),
      });
      const data = await res.json();
      setMensagens((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            typeof data.resposta === "string"
              ? data.resposta
              : "Erro ao conectar. Tente novamente.",
        },
      ]);
    } catch {
      setMensagens((prev) => [
        ...prev,
        { role: "assistant", content: "Erro ao conectar. Tente novamente." },
      ]);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[100] flex flex-col items-end gap-3">
      {aberto ? (
        <div className="pointer-events-auto flex w-80 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
          <div className="flex items-center justify-between bg-[var(--accent)] px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold text-white">
                K
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Poeira Tecnologia IA</p>
                <p className="text-xs text-white/70">Assistente do time</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="text-lg leading-none text-white/70 hover:text-white"
            >
              ×
            </button>
          </div>

          <div className="flex max-h-72 flex-col gap-2 overflow-y-auto p-3">
            {mensagens.length === 0 ? (
              <p className="px-1 py-6 text-center text-[13px] text-muted">
                Tire dúvidas sobre o painel {nomePainel} ou peça sugestões de
                resposta.
              </p>
            ) : (
              mensagens.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3 py-2 text-[13px]",
                    m.role === "user"
                      ? "ml-auto bg-[var(--accent)] text-white"
                      : "bg-background text-foreground border border-border",
                  )}
                >
                  {m.content}
                </div>
              ))
            )}
            {carregando ? (
              <p className="text-[12px] text-muted">Pensando…</p>
            ) : null}
            <div ref={bottomRef} />
          </div>

          <div className="flex gap-2 border-t border-border p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void enviar()}
              placeholder="Pergunte à Poeira Tecnologia IA…"
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={() => void enviar()}
              disabled={carregando || !input.trim()}
              className="rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              →
            </button>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="pointer-events-auto relative flex h-14 w-14 items-center justify-center bg-[var(--accent)] shadow-[0_4px_20px_color-mix(in_srgb,var(--accent)_40%,transparent)] transition hover:opacity-90"
        style={{ borderRadius: "18px 18px 4px 18px" }}
        aria-label={aberto ? "Fechar Poeira Tecnologia IA" : "Abrir Poeira Tecnologia IA"}
        aria-expanded={aberto}
      >
        {aberto ? (
          <span className="text-2xl font-light leading-none text-white">×</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/k-icon.png"
            alt="K"
            className="h-7 w-7 object-contain"
          />
        )}
      </button>
    </div>
  );
}
