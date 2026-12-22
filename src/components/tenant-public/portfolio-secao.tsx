"use client";

import type { PortfolioItemPublico } from "@/lib/portfolio";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function PortfolioCard({
  item,
  mostrarProfissional,
  onOpen,
  className,
}: {
  item: PortfolioItemPublico;
  mostrarProfissional: boolean;
  onOpen: () => void;
  className?: string;
}) {
  const [mostrarAntes, setMostrarAntes] = useState(false);
  const temAntes = Boolean(item.fotoAntes);
  const foto = mostrarAntes && item.fotoAntes ? item.fotoAntes : item.fotoDepois;

  return (
    <button
      type="button"
      onClick={() => {
        const toque = window.matchMedia("(hover: none)").matches;
        if (temAntes && toque && !mostrarAntes) {
          setMostrarAntes(true);
          return;
        }
        onOpen();
      }}
      onMouseEnter={() => temAntes && setMostrarAntes(true)}
      onMouseLeave={() => setMostrarAntes(false)}
      className={`group text-center ${className ?? "w-full"}`}
    >
      <span className="relative block overflow-hidden rounded-xl ring-0 transition duration-300 group-hover:ring-2 group-hover:ring-[var(--accent,var(--store-accent,#E8A0BF))]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={foto}
          alt={item.titulo ?? item.servicoNome ?? "Trabalho"}
          className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <span className="pointer-events-none absolute inset-0 bg-[color-mix(in_srgb,var(--accent,var(--store-accent,#E8A0BF))_0%,transparent)] transition duration-300 group-hover:bg-[color-mix(in_srgb,var(--accent,var(--store-accent,#E8A0BF))_18%,transparent)]" />
        {temAntes ? (
          <span className="absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
            {mostrarAntes ? "Antes" : "Depois"}
          </span>
        ) : null}
      </span>
      <span className="mt-2 block text-sm font-semibold" style={{ color: "var(--store-text, var(--foreground))" }}>
        {item.titulo || item.servicoNome || "Resultado"}
      </span>
      {item.servicoNome && item.titulo ? (
        <span className="block text-xs" style={{ color: "var(--store-text-muted, var(--muted))" }}>
          {item.servicoNome}
        </span>
      ) : null}
      {mostrarProfissional && item.profissionalNome ? (
        <span className="block text-xs" style={{ color: "var(--store-text-muted, var(--muted))" }}>
          {item.profissionalNome}
        </span>
      ) : null}
    </button>
  );
}

function PortfolioLightbox({
  itens,
  index,
  onClose,
  onIndex,
}: {
  itens: PortfolioItemPublico[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const item = itens[index];
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onIndex((index - 1 + itens.length) % itens.length);
      if (event.key === "ArrowRight") onIndex((index + 1) % itens.length);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [index, itens.length, onClose, onIndex]);

  if (!item) return null;

  return (
    <dialog
      open
      className="fixed inset-0 z-[90] m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/92 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[var(--store-accent-text,#fff)]"
        style={{ backgroundColor: "color-mix(in srgb, var(--accent, #E8A0BF) 85%, #111)" }}
        aria-label="Fechar"
      >
        <X className="h-5 w-5" />
      </button>
      {itens.length > 1 ? (
        <>
          <button
            type="button"
            className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white"
            aria-label="Anterior"
            onClick={(event) => {
              event.stopPropagation();
              onIndex((index - 1 + itens.length) % itens.length);
            }}
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white md:right-16"
            aria-label="Próximo"
            onClick={(event) => {
              event.stopPropagation();
              onIndex((index + 1) % itens.length);
            }}
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      ) : null}

      <div
        className="w-full max-w-4xl"
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => {
          touchStartX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchStartX.current;
          const end = event.changedTouches[0]?.clientX;
          touchStartX.current = null;
          if (start == null || end == null || itens.length < 2) return;
          const delta = end - start;
          if (Math.abs(delta) < 48) return;
          onIndex(
            delta < 0
              ? (index + 1) % itens.length
              : (index - 1 + itens.length) % itens.length,
          );
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {item.fotoAntes ? (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.fotoAntes} alt="Antes" className="w-full rounded-xl object-cover" />
              <figcaption className="mt-2 text-center text-xs uppercase tracking-wider text-white/70">
                Antes
              </figcaption>
            </figure>
          ) : null}
          <figure className={item.fotoAntes ? "" : "md:col-span-2"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.fotoDepois} alt="Depois" className="w-full rounded-xl object-cover" />
            <figcaption className="mt-2 text-center text-xs uppercase tracking-wider text-white/70">
              Depois
            </figcaption>
          </figure>
        </div>
        <div className="mt-4 text-center text-white">
          <p className="text-lg font-semibold">{item.titulo || item.servicoNome}</p>
          {item.servicoNome && item.titulo ? (
            <p className="mt-1 text-sm text-white/70">{item.servicoNome}</p>
          ) : null}
          {item.descricao ? (
            <p className="mx-auto mt-2 max-w-xl text-sm text-white/75">{item.descricao}</p>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}

export function PortfolioTrabalhosSecao({
  itens,
  mostrarProfissional,
}: {
  itens?: PortfolioItemPublico[];
  mostrarProfissional: boolean;
}) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lista = itens ?? [];
  if (lista.length === 0) return null;

  // Foto única não faz sentido em meia coluna: ganha largura própria e fica no centro.
  const larguraCard =
    lista.length === 1
      ? "w-full max-w-[420px]"
      : "w-[calc(50%-0.5rem)] max-w-[340px] md:w-[calc(33.333%-0.667rem)]";

  return (
    <section
      id="trabalhos"
      aria-label="Nossos Trabalhos"
      style={{ padding: "3.5rem 1.25rem" }}
    >
      <div style={{ margin: "0 auto", maxWidth: 1080, textAlign: "center" }}>
        <p
          style={{
            margin: "0 0 0.35rem",
            fontSize: "0.8rem",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            opacity: 0.65,
          }}
        >
          Portfolio
        </p>
        <h2 style={{ margin: "0 0 1.5rem", fontSize: "1.75rem" }}>Nossos Trabalhos</h2>
        {/* Flex centralizado (e não grid) para que 1 ou 2 fotos fiquem no meio da
            página em vez de coladas na esquerda; com 3+ vira 2 colunas no mobile
            e 3 no desktop. */}
        <div className="flex flex-wrap justify-center gap-4">
          {lista.map((item, index) => (
            <PortfolioCard
              key={item.id}
              item={item}
              mostrarProfissional={mostrarProfissional}
              onOpen={() => setLightboxIndex(index)}
              className={larguraCard}
            />
          ))}
        </div>
      </div>
      {lightboxIndex != null ? (
        <PortfolioLightbox
          itens={lista}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndex={setLightboxIndex}
        />
      ) : null}
    </section>
  );
}
