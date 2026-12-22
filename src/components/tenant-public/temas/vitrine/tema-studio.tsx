"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./studio.module.css";

const tituloStudio = localFont({ src: "../../../../../public/fonts/outfit/500-normal.woff2", weight: "500", variable: "--letreiro", display: "swap" });
const textoStudio = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

/** Studio: painel de blocos. O texto num, a figura saindo do outro, as fichas embaixo. */
export function TemaStudio(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="studio"
      props={props}
      dupla
      s={s}
      fontes={`${textoStudio.className} ${tituloStudio.variable}`}
      corPadrao="#E8652E"
      ordem={["sobre", "servicos", "equipe", "trabalhos", "avaliacoes", "planos", "produtos", "contato", "faq"]}
    />
  );
}
