"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import s from "./nude.module.css";

const tituloNude = localFont({ src: [{ path: "../../../../../public/fonts/fraunces/300-normal.woff2", weight: "300" }], variable: "--letreiro", display: "swap" });
const textoNude = localFont({ src: [{ path: "../../../../../public/fonts/work-sans/400-normal.woff2", weight: "400" }, { path: "../../../../../public/fonts/work-sans/500-normal.woff2", weight: "500" }], display: "swap" });

/** Nude Natural: três pessoas em três formas de tons vizinhos, a do meio mais alta. */
export function TemaNude(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="nude-natural"
      props={props}
      s={s}
      fontes={`${textoNude.className} ${tituloNude.variable}`}
      corPadrao="#C4956A"
      ordem={["sobre", "servicos", "equipe", "trabalhos", "planos", "avaliacoes", "produtos", "contato", "faq"]}
      noTopo={3}
    />
  );
}
