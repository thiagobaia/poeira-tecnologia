import { ArrowRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

type PetshopWelcomeShellProps = {
  eyebrow: string;
  titulo: string;
  subtitulo: string;
  cta: string;
  href: string;
  icone: LucideIcon;
  accentContext?: string;
};

export function PetshopWelcomeShell({
  eyebrow,
  titulo,
  subtitulo,
  cta,
  href,
  icone: Icone,
  accentContext = "clientes",
}: PetshopWelcomeShellProps) {
  return (
    <div className="servicos-welcome" data-accent-context={accentContext}>
      <div className="servicos-welcome__atmosphere" aria-hidden>
        <div className="servicos-welcome__orb servicos-welcome__orb--a" />
        <div className="servicos-welcome__orb servicos-welcome__orb--b" />
        <div className="servicos-welcome__orb servicos-welcome__orb--c" />
        <div className="servicos-welcome__sheen" />
      </div>
      <div className="servicos-welcome__content">
        <header className="servicos-welcome__hero" data-reveal>
          <p className="servicos-welcome__eyebrow">{eyebrow}</p>
          <h1 className="servicos-welcome__headline font-display">{titulo}</h1>
          <p className="servicos-welcome__subheadline">{subtitulo}</p>
        </header>
        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <Link href={href} className="servicos-welcome__cta">
            <Icone className="h-4 w-4" aria-hidden />
            <span>{cta}</span>
            <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
