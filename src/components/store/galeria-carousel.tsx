"use client";

import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./galeria-carousel.module.css";

type GaleriaCarouselProps = {
  fotos: string[];
  className?: string;
  imageClassName?: string;
};

export function GaleriaCarousel({
  fotos,
  className,
  imageClassName,
}: GaleriaCarouselProps) {
  const store = useStoreInteractivity();
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // Com poucas fotos o trilho não rola: setas e bolinhas seriam decoração inerte.
  const [rolavel, setRolavel] = useState(false);

  const total = fotos.length;

  const syncIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track || total === 0) return;
    const slide = track.querySelector<HTMLElement>("[data-slide]");
    const width = slide?.offsetWidth ?? track.clientWidth;
    if (width <= 0) return;
    const next = Math.round(track.scrollLeft / (width + 12));
    setIndex(Math.max(0, Math.min(total - 1, next)));
  }, [total]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.addEventListener("scroll", syncIndex, { passive: true });
    return () => track.removeEventListener("scroll", syncIndex);
  }, [syncIndex]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const medir = () => setRolavel(track.scrollWidth > track.clientWidth + 1);
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(track);
    return () => observer.disconnect();
  }, [total]);

  function scrollByDir(dir: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const slide = track.querySelector<HTMLElement>("[data-slide]");
    const width = slide?.offsetWidth ?? track.clientWidth;
    track.scrollBy({ left: dir * (width + 12), behavior: "smooth" });
  }

  function goTo(i: number) {
    const track = trackRef.current;
    if (!track) return;
    const slide = track.querySelector<HTMLElement>("[data-slide]");
    const width = slide?.offsetWidth ?? track.clientWidth;
    track.scrollTo({ left: i * (width + 12), behavior: "smooth" });
  }

  if (total === 0) return null;

  return (
    <div className={`${styles.root} ${className ?? ""}`.trim()}>
      <div ref={trackRef} className={styles.track} aria-label="Galeria de fotos">
        {fotos.map((foto, i) => (
          <button
            key={`${foto}-${i}`}
            type="button"
            data-slide
            className={styles.slide}
            onClick={() => store.openGaleria(i)}
            aria-label={`Abrir foto ${i + 1} de ${total}`}
          >
            <Image
              src={foto}
              alt={`Galeria ${i + 1}`}
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
              loading="lazy"
              className={imageClassName ?? styles.image}
            />
          </button>
        ))}
      </div>

      {total > 1 && rolavel ? (
        <>
          <button
            type="button"
            className={`${styles.nav} ${styles.navPrev}`}
            aria-label="Foto anterior"
            onClick={() => scrollByDir(-1)}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            className={`${styles.nav} ${styles.navNext}`}
            aria-label="Próxima foto"
            onClick={() => scrollByDir(1)}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className={styles.dots} role="tablist" aria-label="Posição da galeria">
            {fotos.map((_, i) => (
              <button
                key={`dot-${i}`}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Ir para foto ${i + 1}`}
                className={i === index ? styles.dotActive : styles.dot}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
