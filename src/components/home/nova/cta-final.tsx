"use client";

import { CampoNome } from "@/components/home/nova/campo-nome";
import { LinhaDesafio } from "@/components/home/nova/hero-cadastro";
import { CTA_FINAL_ID } from "@/components/home/nova/home-estado";

/** Último convite: o mesmo campo do nome do hero. */
export function CtaFinal({ titulo }: { titulo: string }) {
  return (
    <section id={CTA_FINAL_ID} className="nh-oferta nh-final" aria-labelledby="nh-final-titulo">
      <h2 id="nh-final-titulo" className="nh-oferta__h">
        {titulo}
      </h2>
      <CampoNome id="final-nome" variante="compacto" linha={<LinhaDesafio />} />
    </section>
  );
}
