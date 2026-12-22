import { JsonLd } from "@/components/seo/json-ld";

/** schema.org Organization da Poeira Tecnologia — só nas páginas institucionais/marketing, nunca nos sites dos tenants. */
export function OrganizationSchema() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Organization",
        name: "Poeira Tecnologia",
        url: "https://poeira.tech",
        logo: "https://poeira.tech/k-icon.png",
        description:
          "Plataforma de gestão completa para negócios locais brasileiros. Sistema de agenda, financeiro, equipe e site profissional com agendamento online para barbearias, pet shops e estéticas.",
        foundingDate: "2026",
        areaServed: {
          "@type": "Country",
          name: "Brasil",
        },
        sameAs: ["https://instagram.com/seuperfil"],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          url: "https://poeira.tech/planos",
          availableLanguage: "Portuguese",
        },
      }}
    />
  );
}
