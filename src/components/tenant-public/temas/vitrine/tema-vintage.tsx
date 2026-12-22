"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { getTenantPaleta, resolvePaletaSlug } from "@/lib/tenant-site-themes";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./vintage.module.css";

const tituloVintage = localFont({ src: "../../../../../public/fonts/abril-fatface/400-normal.woff2", weight: "400", variable: "--letreiro", display: "swap" });
const textoVintage = localFont({ src: [{ path: "../../../../../public/fonts/source-sans-3/400-normal.woff2", weight: "400" }, { path: "../../../../../public/fonts/source-sans-3/600-normal.woff2", weight: "600" }], display: "swap" });

const Raios = () => (
  <svg viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden className={s.raios}>
    {Array.from({ length: 18 }, (_, i) => {
      const [a, b] = [i * 20, i * 20 + 10].map((g) => (g * Math.PI) / 180);
      return <path key={i} d={`M0 0L${(300 * Math.cos(a!)).toFixed(1)} ${(300 * Math.sin(a!)).toFixed(1)}L${(300 * Math.cos(b!)).toFixed(1)} ${(300 * Math.sin(b!)).toFixed(1)}z`} />;
    })}
  </svg>
);

/** Vintage: cartaz de raios em duas cores, figura no centro e faixa embaixo. */
export function TemaVintage(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="vintage"
      props={props}
      s={s}
      fontes={`${textoVintage.className} ${tituloVintage.variable}`}
      corPadrao={getTenantPaleta(resolvePaletaSlug(props.paletaSlug)).accent}
      ordem={["servicos", "sobre", "trabalhos", "equipe", "avaliacoes", "planos", "produtos", "contato", "faq"]}
      limite={8}
      titulo="nome"
      enfeite={<Raios />}
    />
  );
}
