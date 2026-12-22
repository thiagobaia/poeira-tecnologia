"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./black.module.css";

const tituloBlack = localFont({ src: [{ path: "../../../../../public/fonts/fraunces/300-normal.woff2", weight: "300" }], variable: "--letreiro", display: "swap" });
const textoBlack = localFont({ src: [{ path: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800" }], display: "swap" });

/** Black: preto liso, painel da cor de um lado e a pessoa passando por cima da emenda. */
export function TemaBlack(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="black"
      props={props}
      dupla
      s={s}
      fontes={`${textoBlack.className} ${tituloBlack.variable}`}
      corPadrao="#C9A96E"
      ordem={["servicos", "sobre", "trabalhos", "equipe", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      titulo="nome"
    />
  );
}
