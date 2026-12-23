import Link from "next/link";

import { recursosLigados } from "@/lib/recursos";
import { segmentosLigados } from "@/lib/segmentos";
import { MARCA } from "@/marca";

/** Rodapé das páginas de segmento: só links do que está ligado no admin. */
export async function Rodape() {
  const [segmentos, recursos] = await Promise.all([segmentosLigados(), recursosLigados()]);
  const links = [
    ...segmentos.map((s) => ({ label: `Sistema para ${s.nome.toLowerCase()}`, href: s.href as string })),
    { label: "Planos e preços", href: "/planos" },
    ...(recursos.artigos ? [{ label: "Artigos", href: "/artigos" }] : []),
    { label: "Entrar na minha conta", href: "/login" },
    { label: "Termos de uso", href: "/termos-de-uso" },
    { label: "Política de privacidade", href: "/politica-de-privacidade" },
  ];
  return (
    <footer className="lpb-footer lpb-dark">
      <div className="lpb-footer__inner">
        <nav aria-label={`Links de ${MARCA.empresa}`}>
          <ul>
            {links.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
          </ul>
        </nav>
        <p>© {new Date().getFullYear()} {MARCA.empresa}</p>
      </div>
    </footer>
  );
}
