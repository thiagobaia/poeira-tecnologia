import Link from "next/link";

const LINKS = [
  { label: "Sistema para pet shop", href: "/sistema-para-pet-shop" },
  { label: "Sistema para estética", href: "/sistema-para-estetica" },
  { label: "Planos e preços", href: "/planos" },
  { label: "Artigos", href: "/artigos" },
  { label: "Entrar na minha conta", href: "/login" },
  { label: "Termos de uso", href: "/termos-de-uso" },
  { label: "Política de privacidade", href: "/politica-de-privacidade" },
];

/** Rodapé enxuto da landing: links internos (SEO) sem competir com o CTA. */
export function Rodape() {
  return (
    <footer className="lpb-footer lpb-dark">
      <div className="lpb-footer__inner">
        <nav aria-label="Links da Poeira Tecnologia">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <p>© {new Date().getFullYear()} Poeira Tecnologia</p>
      </div>
    </footer>
  );
}
