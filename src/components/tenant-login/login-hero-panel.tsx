"use client";

import { HeroSlideshow } from "@/components/tenant-public/hero-slideshow";
import type { TemaSlug } from "@/lib/tenant-site-themes";
import Image from "next/image";
import styles from "./login-hero-panel.module.css";
import splitStyles from "./login-split.module.css";

const PHOTO_FILTER: Partial<Record<TemaSlug, string>> = {
  premium: "brightness(0.5) contrast(1.1)",
  vintage: "sepia(30%) contrast(1.1) brightness(0.9)",
};

type LoginHeroPanelProps = {
  tema: TemaSlug;
  nome: string;
  logo: string | null;
  coverPhoto: string | null;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  nameClassName?: string;
};

function HeroOverlays({ tema }: { tema: TemaSlug }) {
  switch (tema) {
    case "classico":
      return (
        <>
          <div
            className={`${styles.overlayBase} ${styles.overlayClassicoV}`}
            aria-hidden
          />
          <div
            className={`${styles.overlayBase} ${styles.overlayClassicoH}`}
            aria-hidden
          />
        </>
      );
    case "premium":
      return (
        <>
          <div
            className={`${styles.overlayBase} ${styles.overlayPremiumBase}`}
            aria-hidden
          />
          <div
            className={`${styles.overlayBase} ${styles.overlayPremiumGradient}`}
            aria-hidden
          />
        </>
      );
    case "vintage":
    default:
      return null;
  }
}

function Placeholder({ tema }: { tema: TemaSlug }) {
  const className =
    tema === "premium"
      ? styles.placeholderPremium
      : tema === "vintage"
        ? styles.placeholderVintage
        : styles.placeholder;

  return <div className={className} aria-hidden />;
}

export function LoginHeroPanel({
  tema,
  nome,
  logo,
  coverPhoto,
  efeitoFotoViva,
  efeitoFotoVivaAtivo,
  nameClassName = "",
}: LoginHeroPanelProps) {
  const heroNameClass =
    tema === "premium"
      ? `${styles.heroNamePremium} ${nameClassName}`
      : tema === "vintage"
        ? `${styles.heroNameVintage} ${nameClassName}`
        : `${styles.heroName} ${nameClassName}`;

  return (
    <aside className={splitStyles.hero} aria-hidden>
      {coverPhoto ? (
        <HeroSlideshow
          fotos={[coverPhoto]}
          efeitoTransicao="fade"
          efeitoFotoViva={efeitoFotoViva}
          efeitoFotoVivaAtivo={efeitoFotoVivaAtivo}
          photoFilter={PHOTO_FILTER[tema]}
          alt={`Foto de capa ${nome}`}
          className={styles.slideshow}
        >
          <HeroOverlays tema={tema} />
          <div className={styles.content}>
            <div className={styles.logoArea}>
              {logo ? (
                <Image
                  src={logo}
                  alt={nome}
                  width={320}
                  height={160}
                  className={styles.logo}
                />
              ) : null}
            </div>
            <p className={heroNameClass}>{nome}</p>
          </div>
        </HeroSlideshow>
      ) : (
        <>
          <Placeholder tema={tema} />
          <div className={styles.content}>
            <div className={styles.logoArea}>
              {logo ? (
                <Image
                  src={logo}
                  alt={nome}
                  width={320}
                  height={160}
                  className={styles.logo}
                />
              ) : null}
            </div>
            <p className={heroNameClass}>{nome}</p>
          </div>
        </>
      )}
    </aside>
  );
}
