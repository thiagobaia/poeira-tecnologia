"use client";

import {
  resolveEfeitoFotoViva,
  resolveEfeitoTransicao,
  TRANSITION_DURATION_MS,
  DEFAULT_TEMPO_TRANSICAO_SEGUNDOS,
  type EfeitoFotoVivaSlug,
  type EfeitoTransicaoSlug,
} from "@/lib/hero-effects";
import { cn } from "@/lib/cn";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import styles from "./hero-slideshow.module.css";

const MOSAIC_CELL_COUNT = 16;
const MOSAIC_GRID_SIZE = 4;

const FOTO_VIVA_CLASS: Record<EfeitoFotoVivaSlug, string> = {
  "kenburns-classico": styles.fotoVivaKenburnsClassico,
  "kenburns-reverso": styles.fotoVivaKenburnsReverso,
  respiracao: styles.fotoVivaRespiracao,
  "drift-left": styles.fotoVivaDriftLeft,
  "drift-up": styles.fotoVivaDriftUp,
  parallax: styles.fotoVivaParallax,
  pulso: styles.fotoVivaPulso,
  oscilacao: styles.fotoVivaOscilacao,
  "zoom-dramatico": styles.fotoVivaZoomDramatico,
  flicker: styles.fotoVivaFlicker,
};

const TRANSITION_ENTER_CLASS: Record<EfeitoTransicaoSlug, string> = {
  fade: styles.fadeEnter,
  "slide-left": styles.slideLeftEnter,
  "slide-up": styles.slideUpEnter,
  "zoom-cross": styles.zoomCrossEnter,
  curtain: styles.curtainEnter,
  "blur-dissolve": styles.blurDissolveEnter,
  flash: styles.flashEnter,
  "diagonal-wipe": styles.diagonalWipeEnter,
  mosaic: styles.mosaicEnter,
  glitch: styles.glitchEnter,
};

const TRANSITION_EXIT_CLASS: Record<EfeitoTransicaoSlug, string> = {
  fade: styles.fadeExit,
  "slide-left": styles.slideLeftExit,
  "slide-up": styles.slideUpExit,
  "zoom-cross": styles.zoomCrossExit,
  curtain: styles.curtainExit,
  "blur-dissolve": styles.blurDissolveExit,
  flash: styles.flashExit,
  "diagonal-wipe": styles.diagonalWipeExit,
  mosaic: styles.fadeExit,
  glitch: styles.glitchExit,
};

function photoBackgroundStyle(photo: string): CSSProperties {
  return { backgroundImage: `url(${JSON.stringify(photo)})` };
}

function mosaicCellStyle(photo: string, index: number): CSSProperties {
  const col = index % MOSAIC_GRID_SIZE;
  const row = Math.floor(index / MOSAIC_GRID_SIZE);
  const x = (col / (MOSAIC_GRID_SIZE - 1)) * 100;
  const y = (row / (MOSAIC_GRID_SIZE - 1)) * 100;

  return {
    backgroundImage: `url(${JSON.stringify(photo)})`,
    backgroundSize: `${MOSAIC_GRID_SIZE * 100}% ${MOSAIC_GRID_SIZE * 100}%`,
    backgroundPosition: `${x}% ${y}%`,
    animationDelay: `${index * 60}ms`,
  };
}

type HeroSlideshowProps = {
  fotos: string[];
  efeitoTransicao: string;
  tempoTransicaoSegundos?: number;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  photoFilter?: string;
  children?: ReactNode;
  className?: string;
  alt?: string;
};

export function HeroSlideshow({
  fotos,
  efeitoTransicao,
  tempoTransicaoSegundos = DEFAULT_TEMPO_TRANSICAO_SEGUNDOS,
  efeitoFotoViva,
  efeitoFotoVivaAtivo,
  photoFilter,
  children,
  className,
  alt = "Foto de capa",
}: HeroSlideshowProps) {
  const transition = resolveEfeitoTransicao(efeitoTransicao);
  const fotoViva = resolveEfeitoFotoViva(efeitoFotoViva);
  const slideshowIntervalMs = tempoTransicaoSegundos * 1000;
  const [reducedMotion, setReducedMotion] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [frontLayer, setFrontLayer] = useState<"a" | "b">("a");
  const [layerPhotos, setLayerPhotos] = useState({ a: 0, b: 0 });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [enterClass, setEnterClass] = useState<string | null>(null);
  const [exitClass, setExitClass] = useState<string | null>(null);
  const [showMosaic, setShowMosaic] = useState(false);
  const [mosaicPhoto, setMosaicPhoto] = useState<string | null>(null);
  const indexRef = useRef(0);
  const transitioningRef = useRef(false);
  const frontLayerRef = useRef<"a" | "b">("a");
  const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const photos = fotos.filter((photo) => photo.trim().length > 0);
  const photosSignature = photos.join("|");
  const photosRef = useRef(photos);
  photosRef.current = photos;

  useEffect(() => {
    setReducedMotion(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }, []);

  useEffect(() => {
    frontLayerRef.current = frontLayer;
  }, [frontLayer]);

  useEffect(() => {
    indexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    setCurrentIndex(0);
    indexRef.current = 0;
    setLayerPhotos({ a: 0, b: 0 });
    setFrontLayer("a");
    frontLayerRef.current = "a";
    setIsTransitioning(false);
    setEnterClass(null);
    setExitClass(null);
    setShowMosaic(false);
    setMosaicPhoto(null);
    transitioningRef.current = false;

    if (transitionTimeoutRef.current) {
      clearTimeout(transitionTimeoutRef.current);
      transitionTimeoutRef.current = null;
    }
  }, [photos.length, photosSignature]);

  const getFotoVivaClass = useCallback(() => {
    if (!efeitoFotoVivaAtivo || reducedMotion) {
      return undefined;
    }
    return FOTO_VIVA_CLASS[fotoViva];
  }, [efeitoFotoViva, efeitoFotoVivaAtivo, reducedMotion, fotoViva]);

  const completeTransition = useCallback(
    (nextIndex: number, nextFront: "a" | "b") => {
      indexRef.current = nextIndex;
      setCurrentIndex(nextIndex);
      setFrontLayer(nextFront);
      frontLayerRef.current = nextFront;
      setIsTransitioning(false);
      setEnterClass(null);
      setExitClass(null);
      setShowMosaic(false);
      setMosaicPhoto(null);
      transitioningRef.current = false;
      transitionTimeoutRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (photos.length <= 1 || reducedMotion) {
      return;
    }

    const intervalId = setInterval(() => {
      if (transitioningRef.current) {
        return;
      }

      const currentPhotos = photosRef.current;
      if (currentPhotos.length <= 1) {
        return;
      }

      const nextIndex = (indexRef.current + 1) % currentPhotos.length;

      transitioningRef.current = true;
      const duration = TRANSITION_DURATION_MS[transition];
      const currentFront = frontLayerRef.current;
      const backLayer = currentFront === "a" ? "b" : "a";

      setLayerPhotos((current) => ({ ...current, [backLayer]: nextIndex }));
      setEnterClass(TRANSITION_ENTER_CLASS[transition]);
      setExitClass(TRANSITION_EXIT_CLASS[transition]);
      setIsTransitioning(true);

      if (transition === "mosaic") {
        setMosaicPhoto(currentPhotos[nextIndex] ?? null);
        setShowMosaic(true);
      }

      if (transitionTimeoutRef.current) {
        clearTimeout(transitionTimeoutRef.current);
      }

      transitionTimeoutRef.current = setTimeout(() => {
        completeTransition(nextIndex, backLayer);
      }, duration);
    }, slideshowIntervalMs);

    return () => {
      clearInterval(intervalId);
      if (transitionTimeoutRef.current) {
        clearTimeout(transitionTimeoutRef.current);
        transitionTimeoutRef.current = null;
      }
    };
  }, [photos.length, reducedMotion, transition, completeTransition, slideshowIntervalMs]);

  if (photos.length === 0) {
    return (
      <div className={cn(styles.root, className)}>
        <div className={styles.photos}>
          <div className={styles.noPhoto} />
        </div>
        {children ? <div className={styles.content}>{children}</div> : null}
      </div>
    );
  }

  const renderLayer = (layer: "a" | "b", photoIndex: number) => {
    const photo = photos[photoIndex];
    if (!photo) {
      return null;
    }

    const isFront = layer === frontLayer;
    const layerTransitionClass = isTransitioning
      ? isFront
        ? exitClass
        : enterClass
      : null;

    return (
      <div
        key={`${layer}-${photoIndex}-${isTransitioning ? "transition" : "stable"}`}
        className={cn(
          styles.layer,
          isFront ? styles.layerFront : styles.layerBack,
          layerTransitionClass,
        )}
      >
        <div
          className={cn(styles.photo, getFotoVivaClass())}
          style={{
            ...photoBackgroundStyle(photo),
            ...(photoFilter ? { filter: photoFilter } : {}),
          }}
          role={isFront && !isTransitioning ? "img" : undefined}
          aria-label={isFront && !isTransitioning ? alt : undefined}
          aria-hidden={!isFront || isTransitioning}
        />
      </div>
    );
  };

  return (
    <div className={cn(styles.root, className)} aria-label={alt}>
      <div className={styles.photos}>
        {renderLayer("a", layerPhotos.a)}
        {renderLayer("b", layerPhotos.b)}

        {showMosaic && mosaicPhoto ? (
          <div className={styles.mosaicGrid} aria-hidden>
            {Array.from({ length: MOSAIC_CELL_COUNT }, (_, index) => (
              <div
                key={index}
                className={styles.mosaicCell}
                style={mosaicCellStyle(mosaicPhoto, index)}
              />
            ))}
          </div>
        ) : null}
      </div>

      {children ? <div className={styles.content}>{children}</div> : null}
    </div>
  );
}
