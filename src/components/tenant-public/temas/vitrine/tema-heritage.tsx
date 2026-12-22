"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./heritage.module.css";

const tituloHeritage = localFont({ src: "../../../../../public/fonts/lora/400-normal.woff2", weight: "400", variable: "--letreiro", display: "swap" });
const textoHeritage = localFont({ src: [{ path: "../../../../../public/fonts/source-sans-3/400-normal.woff2", weight: "400" }, { path: "../../../../../public/fonts/source-sans-3/600-normal.woff2", weight: "600" }], display: "swap" });

/** Heritage: página emoldurada, nome de um lado e a figura num medalhão oval do outro. */
export function TemaHeritage(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="heritage"
      props={props}
      dupla
      s={s}
      fontes={`${textoHeritage.className} ${tituloHeritage.variable}`}
      corPadrao="#C4A265"
      ordem={["servicos", "equipe", "sobre", "trabalhos", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      titulo="nome"
    />
  );
}
