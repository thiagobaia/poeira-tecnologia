"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export function FerramentaAvaliacaoForm({
  slug,
  inicial,
}: {
  slug: string;
  inicial: { nota: number; comentario: string | null } | null;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(!inicial);
  const [nota, setNota] = useState(inicial?.nota ?? 0);
  const [comentario, setComentario] = useState(inicial?.comentario ?? "");
  const [enviando, setEnviando] = useState(false);

  if (inicial && !editando) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-foreground/[0.02] p-4">
        <p className="text-[14px] font-semibold text-foreground">
          Sua avaliação
        </p>
        <button
          type="button"
          onClick={() => setEditando(true)}
          className="mt-2 text-[14px] font-semibold text-[var(--ember)]"
        >
          Editar
        </button>
      </div>
    );
  }

  async function enviar() {
    if (nota < 1) {
      toast.error("Escolha uma nota de 1 a 5 estrelas.");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch(`/api/ferramentas/${slug}/avaliacoes`, {
        method: inicial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nota,
          comentario: comentario.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível enviar a avaliação.");
        return;
      }
      toast.success(inicial ? "Avaliação atualizada." : "Avaliação enviada.");
      setEditando(false);
      router.refresh();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-border bg-foreground/[0.02] p-4">
      <p className="text-[15px] font-semibold text-foreground">
        {inicial ? "Editar avaliação" : "Avalie esta ferramenta"}
      </p>
      <div className="mt-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setNota(n)}
            className={`text-[28px] leading-none ${
              n <= nota ? "text-amber-500" : "text-foreground/20"
            }`}
            aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        rows={3}
        maxLength={2000}
        placeholder="Comentário (opcional)"
        className="mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-[15px] outline-none focus:border-[#1F5C3F]"
      />
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={enviando}
          onClick={enviar}
          className="inline-flex min-h-11 items-center rounded-xl bg-[var(--ember)] px-5 text-[15px] font-semibold text-white disabled:opacity-60"
        >
          {enviando ? "Enviando…" : "Enviar"}
        </button>
        {inicial ? (
          <button
            type="button"
            onClick={() => {
              setNota(inicial.nota);
              setComentario(inicial.comentario ?? "");
              setEditando(false);
            }}
            className="text-[15px] font-medium text-muted"
          >
            Cancelar
          </button>
        ) : null}
      </div>
    </div>
  );
}
