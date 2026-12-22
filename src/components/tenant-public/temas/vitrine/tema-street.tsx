"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./street.module.css";

const oswald = localFont({ src: "../../../../../public/fonts/oswald/700-normal.woff2", weight: "700", variable: "--letreiro", display: "swap" });
const jakarta = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

const PONTAS = Array.from({ length: 32 }, (_, i) => {
  const r = i % 2 ? 74 : 100;
  const a = (i * Math.PI) / 16;
  return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join(" ");
const Explosao = () => <svg viewBox="-100 -100 200 200" aria-hidden className={s.explosao}><polygon points={PONTAS} /></svg>;

/** Street: cor chapada, letra gigante, explosão preta atrás da figura e fita torta na frente. */
export function TemaStreet(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="street"
      props={props}
      dupla
      s={s}
      fontes={`${jakarta.className} ${oswald.variable}`}
      corPadrao="#CCFF00"
      limite={8}
      enfeite={<Explosao />}
    />
  );
}
