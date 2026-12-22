"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./craft.module.css";

const tituloCraft = localFont({ src: "../../../../../public/fonts/bricolage-grotesque/700-normal.woff2", weight: "700", variable: "--letreiro", display: "swap" });
const textoCraft = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

/** Craft: a figura vira adesivo, com borda branca, e as fichas são selos em volta. */
export function TemaCraft(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="craft"
      props={props}
      dupla
      s={s}
      fontes={`${textoCraft.className} ${tituloCraft.variable}`}
      corPadrao="#C9A24B"
      ordem={["servicos", "sobre", "equipe", "trabalhos", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      limite={5}
    />
  );
}
