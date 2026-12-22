"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./prestige.module.css";

const tituloPrestige = localFont({ src: "../../../../../public/fonts/playfair-display/400-normal.woff2", weight: "400", variable: "--letreiro", display: "swap" });
const textoPrestige = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

/** Prestige: branco em cima, faixa da cor embaixo e a figura de pé atravessando as duas. */
export function TemaPrestige(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="prestige"
      props={props}
      dupla
      s={s}
      fontes={`${textoPrestige.className} ${tituloPrestige.variable}`}
      corPadrao="#C9A24B"
      ordem={["servicos", "trabalhos", "sobre", "equipe", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      titulo="nome"
    />
  );
}
