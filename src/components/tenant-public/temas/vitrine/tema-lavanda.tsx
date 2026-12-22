"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./lavanda.module.css";

const tituloLavanda = localFont({ src: [{ path: "../../../../../public/fonts/bricolage-grotesque/600-normal.woff2", weight: "600" }], variable: "--letreiro", display: "swap" });
const textoLavanda = localFont({ src: [{ path: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800" }], display: "swap" });

const Flor = () => (
  <svg viewBox="-100 -100 200 200" aria-hidden className={s.flor}>
    {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={58 * Math.cos((i * Math.PI) / 4)} cy={58 * Math.sin((i * Math.PI) / 4)} r={38} />)}
    <circle r={60} />
  </svg>
);

/** Lavanda: uma flor enorme na cor do negócio e a pessoa dentro dela. */
export function TemaLavanda(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="lavanda"
      props={props}
      s={s}
      fontes={`${textoLavanda.className} ${tituloLavanda.variable}`}
      corPadrao="#9B8EC4"
      ordem={["servicos", "equipe", "trabalhos", "sobre", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      limite={9}
      enfeite={<Flor />}
    />
  );
}
