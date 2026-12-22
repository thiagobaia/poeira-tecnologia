"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./speakeasy.module.css";

const tituloSpeakeasy = localFont({ src: "../../../../../public/fonts/cormorant-garamond/400-normal.woff2", weight: "400", variable: "--letreiro", display: "swap" });
const textoSpeakeasy = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

/** Speakeasy: porta em arco com três contornos, a figura saindo dela e o cardápio só com letras. */
export function TemaSpeakeasy(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="speakeasy"
      props={props}
      s={s}
      fontes={`${textoSpeakeasy.className} ${tituloSpeakeasy.variable}`}
      corPadrao="#C9A24B"
      ordem={["servicos", "trabalhos", "sobre", "equipe", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      limite={10}
      titulo="nome"
    />
  );
}
