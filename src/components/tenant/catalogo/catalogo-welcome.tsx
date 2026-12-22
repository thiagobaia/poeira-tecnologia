"use client";

import { PetshopWelcomeShell } from "@/components/tenant/petshop-welcome-shell";
import type { NichoValue } from "@/lib/nicho";
import { copyWelcomePetshop } from "@/lib/petshop-modulos-copy";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Package } from "lucide-react";

type Props = {
  basePath: string;
  nicho: NichoValue;
  subSegmento?: string | null;
};

export function CatalogoWelcomeExperience({
  basePath,
  nicho,
  subSegmento,
}: Props) {
  const href = resolveTenantHref(basePath, "/catalogo/servicos/novo");
  const v = vocabDe(nicho, subSegmento);

  if (nicho === "PETSHOP") {
    const copy = copyWelcomePetshop("catalogo");
    return (
      <PetshopWelcomeShell
        eyebrow="Catálogo"
        titulo={copy.titulo}
        subtitulo={copy.subtitulo}
        cta={copy.cta}
        href={href}
        icone={Package}
        accentContext="servicos"
      />
    );
  }

  return (
    <PetshopWelcomeShell
      eyebrow="Catálogo"
      titulo={`Monte o catálogo ${v.negocioPrep}`}
      subtitulo={
        nicho === "ESTETICA"
          ? `${v.servicos}, pacotes, produtos e portfolio — tudo que você oferece num lugar só.`
          : `${v.servicos}, pacotes e produtos — tudo que você oferece num lugar só.`
      }
      cta={`Cadastrar primeiro ${v.servico.toLowerCase()}`}
      href={href}
      icone={Package}
      accentContext="servicos"
    />
  );
}
