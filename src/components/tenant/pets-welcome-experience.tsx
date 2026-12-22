import { copyWelcomePetshop } from "@/lib/petshop-modulos-copy";
import { resolveTenantHref } from "@/lib/tenant-href";
import { ArrowRight, PawPrint } from "lucide-react";
import Link from "next/link";

type PetsWelcomeExperienceProps = {
  basePath: string;
};

export function PetsWelcomeExperience({ basePath }: PetsWelcomeExperienceProps) {
  const copy = copyWelcomePetshop("pets");
  const href = resolveTenantHref(basePath, "/pets/novo");

  return (
    <div className="servicos-welcome" data-accent-context="clientes">
      <div className="servicos-welcome__atmosphere" aria-hidden>
        <div className="servicos-welcome__orb servicos-welcome__orb--a" />
        <div className="servicos-welcome__orb servicos-welcome__orb--b" />
        <div className="servicos-welcome__orb servicos-welcome__orb--c" />
        <div className="servicos-welcome__sheen" />
      </div>
      <div className="servicos-welcome__content">
        <header className="servicos-welcome__hero" data-reveal>
          <p className="servicos-welcome__eyebrow">Pets</p>
          <h1 className="servicos-welcome__headline font-display">{copy.titulo}</h1>
          <p className="servicos-welcome__subheadline">{copy.subtitulo}</p>
        </header>
        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <Link href={href} className="servicos-welcome__cta">
            <PawPrint className="h-4 w-4" aria-hidden />
            <span>{copy.cta}</span>
            <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
