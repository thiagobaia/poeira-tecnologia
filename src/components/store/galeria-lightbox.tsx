"use client";

import { GaleriaCarousel } from "@/components/store/galeria-carousel";
import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef } from "react";

export function GaleriaLightbox() {
  const { galeria, galeriaIndex, openGaleria, closeGaleria } =
    useStoreInteractivity();
  const touchStartX = useRef<number | null>(null);

  const open = galeriaIndex != null && galeria.length > 0;
  const index = galeriaIndex ?? 0;
  const foto = open ? galeria[index] : null;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeGaleria();
      if (e.key === "ArrowLeft") {
        openGaleria((index - 1 + galeria.length) % galeria.length);
      }
      if (e.key === "ArrowRight") {
        openGaleria((index + 1) % galeria.length);
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, index, galeria.length, closeGaleria, openGaleria]);

  if (!open || !foto) return null;

  return (
    <dialog
      open
      className="fixed inset-0 z-[90] m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/92 p-0"
      onClick={closeGaleria}
    >
      <button
        type="button"
        onClick={closeGaleria}
        className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white"
        aria-label="Fechar"
      >
        <X className="h-5 w-5" />
      </button>

      {galeria.length > 1 ? (
        <>
          <button
            type="button"
            className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white"
            aria-label="Foto anterior"
            onClick={(e) => {
              e.stopPropagation();
              openGaleria((index - 1 + galeria.length) % galeria.length);
            }}
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white md:right-16"
            aria-label="Próxima foto"
            onClick={(e) => {
              e.stopPropagation();
              openGaleria((index + 1) % galeria.length);
            }}
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      ) : null}

      <div
        className="relative h-[min(80vh,720px)] w-[min(92vw,900px)]"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartX.current = e.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchStartX.current;
          const end = e.changedTouches[0]?.clientX;
          touchStartX.current = null;
          if (start == null || end == null || galeria.length < 2) return;
          const delta = end - start;
          if (Math.abs(delta) < 48) return;
          openGaleria(
            delta < 0
              ? (index + 1) % galeria.length
              : (index - 1 + galeria.length) % galeria.length,
          );
        }}
      >
        <Image
          src={foto}
          alt={`Foto ${index + 1} de ${galeria.length}`}
          fill
          sizes="92vw"
          className="object-contain"
          priority
        />
      </div>

      <p className="absolute bottom-5 left-0 right-0 text-center text-[0.9rem] text-white/70">
        {index + 1} / {galeria.length}
      </p>
    </dialog>
  );
}

export function GaleriaGrid({
  fotos,
  className,
  imageClassName,
}: {
  fotos: string[];
  className?: string;
  imageClassName?: string;
}) {
  return (
    <GaleriaCarousel
      fotos={fotos}
      className={className}
      imageClassName={imageClassName}
    />
  );
}
