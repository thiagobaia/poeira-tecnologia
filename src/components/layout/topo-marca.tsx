import Link from "next/link";

import type { Recursos } from "@/lib/recursos";
import { MARCA } from "@/marca";

import "./topo-publico.css";

/* eslint-disable @next/next/no-img-element -- logo dele, já otimizada */

/** Links das páginas que existem: some de tudo quando desligado em Admin > Recursos do site. */
export function linksDaMarca(r: Recursos) {
  return [
    r.artigos && { href: "/artigos", rotulo: "Artigos" },
    r.ferramentas && { href: "/ferramentas", rotulo: "Ferramentas" },
    r.servicos && { href: "/servicos", rotulo: "Serviços" },
    r.afiliados && { href: "/afiliados", rotulo: "Afiliados" },
  ].filter((l): l is { href: string; rotulo: string } => Boolean(l));
}

/** O único cabeçalho do site dele: one page, artigos, afiliados, ferramentas, serviços. */
export function TopoMarca({ logo, recursos }: { logo: string; recursos: Recursos }) {
  return (
    <header className="tp" style={{ "--marca": MARCA.cor } as React.CSSProperties}>
      <Link href="/" className="tp-logo" aria-label={MARCA.empresa}>
        <img src={logo} alt={MARCA.empresa} />
      </Link>
      <nav>
        <Link href="/#sistemas">Sistemas</Link>
        <Link href="/#planos">Preços</Link>
        {linksDaMarca(recursos).map((l) => <Link key={l.href} href={l.href}>{l.rotulo}</Link>)}
        <Link href="/cadastro" className="tp-botao">Começar grátis</Link>
        <Link href="/login" className="tp-entrar">Entrar</Link>
      </nav>
    </header>
  );
}

/** O único rodapé do site dele. */
export function RodapeMarca({ logo, recursos }: { logo: string; recursos: Recursos }) {
  const extras = linksDaMarca(recursos);
  return (
    <footer className="tm-rodape">
      <div className="tm-marca"><img src={logo} alt={MARCA.empresa} /></div>
      <div>
        <h4>Sistemas</h4>
        <Link href="/sistema-para-barbearia">Barbearia</Link>
        <Link href="/sistema-para-pet-shop">Pet shop</Link>
        <Link href="/sistema-para-estetica">Estética</Link>
        <Link href="/#planos">Preços</Link>
      </div>
      {extras.length ? (
        <div>
          <h4>Conteúdo</h4>
          {extras.map((l) => <Link key={l.href} href={l.href}>{l.rotulo === "Afiliados" ? "Seja afiliado" : l.rotulo}</Link>)}
        </div>
      ) : null}
      <div>
        <h4>Contato</h4>
        {MARCA.whatsapp ? <a href={`https://wa.me/${MARCA.whatsapp}`}>WhatsApp</a> : null}
        {MARCA.instagram ? <a href={`https://instagram.com/${MARCA.instagram}`}>Instagram</a> : null}
        <a href={`mailto:${MARCA.email}`}>{MARCA.email}</a>
      </div>
      <div>
        <h4>Legal</h4>
        <Link href="/termos-de-uso">Termos de uso</Link>
        <Link href="/politica-de-privacidade">Privacidade</Link>
      </div>
      <small>© {new Date().getFullYear()} {MARCA.empresa}</small>
    </footer>
  );
}
