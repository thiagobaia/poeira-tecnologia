"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import localFont from "next/font/local";
import { TemaFigura } from "./figura";
import type { Topo } from "./pagina";
import s from "./portrait.module.css";

const tituloPortrait = localFont({ src: "../../../../../public/fonts/dm-serif-display/400-normal.woff2", weight: "400", variable: "--letreiro", display: "swap" });
const textoPortrait = localFont({ src: [{ path: "../../../../../public/fonts/source-sans-3/400-normal.woff2", weight: "400" }, { path: "../../../../../public/fonts/source-sans-3/600-normal.woff2", weight: "600" }], display: "swap" });

/** Chamadas da capa: até três serviços de cada lado; tocar já abre o agendamento. */
const Chamadas = ({ servicos }: Topo) => [servicos.slice(0, 3), servicos.slice(3, 6)].map((lado, i) =>
  lado.length ? (
    <ul key={i} className={s.chamadas} data-lado={i ? "direita" : "esquerda"}>
      {lado.map((x) => <li key={x.id}><button type="button" onClick={x.abrir}><b>{x.nome}</b><span>{x.preco}</span></button></li>)}
    </ul>
  ) : null,
);

/** Portrait: capa de revista. O nome é o título da revista e as chamadas da capa são os serviços, com preço. */
export function TemaPortrait(props: TenantPublicPageProps) {
  return (
    <TemaFigura
      slug="portrait"
      props={props}
      s={s}
      fontes={`${textoPortrait.className} ${tituloPortrait.variable}`}
      corPadrao="#C9945A"
      ordem={["servicos", "equipe", "sobre", "trabalhos", "avaliacoes", "planos", "produtos", "contato", "faq"]}
      limite={5}
      titulo="nome"
      lados={Chamadas}
    />
  );
}
