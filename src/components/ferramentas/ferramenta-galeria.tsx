"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";

export function FerramentaGaleria({
  imagens,
  nome,
}: {
  imagens: string[];
  nome: string;
}) {
  const [indice, setIndice] = useState<number | null>(null);

  useEffect(() => {
    if (indice === null) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIndice(null);
      if (event.key === "ArrowRight") {
        setIndice((atual) =>
          atual === null ? null : (atual + 1) % imagens.length,
        );
      }
      if (event.key === "ArrowLeft") {
        setIndice((atual) =>
          atual === null ? null : (atual - 1 + imagens.length) % imagens.length,
        );
      }
    }

    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = anterior;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [indice, imagens.length]);

  if (imagens.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="font-display text-[20px] font-bold text-foreground">
        Screenshots
      </h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {imagens.map((src, i) => (
          <li key={`${src}-${i}`}>
            <button
              type="button"
              onClick={() => setIndice(i)}
              className="block w-full overflow-hidden rounded-xl border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`${nome} — screenshot ${i + 1}`}
                className="aspect-video w-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>

      {indice !== null ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot ampliado"
          onClick={() => setIndice(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 rounded-full p-2 text-white hover:bg-white/10"
            onClick={() => setIndice(null)}
            aria-label="Fechar"
          >
            <X size={32} />
          </button>
          {imagens.length > 1 ? (
            <>
              <button
                type="button"
                className="absolute left-3 rounded-full bg-white/10 px-3 py-2 text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setIndice((indice - 1 + imagens.length) % imagens.length);
                }}
              >
                ←
              </button>
              <button
                type="button"
                className="absolute right-3 rounded-full bg-white/10 px-3 py-2 text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setIndice((indice + 1) % imagens.length);
                }}
              >
                →
              </button>
            </>
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagens[indice]}
            alt={`${nome} — screenshot ${indice + 1}`}
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </section>
  );
}
