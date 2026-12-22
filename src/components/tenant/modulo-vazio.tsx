import { PageHeader } from "@/components/ui/page-header";
import {
  type PremiumAccentContext,
} from "@/components/ui/premium-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Empty state explicativo dos módulos (conta vinda do diagnóstico): ícone,
 * título, 1-2 frases e uma ação. Sem jornada, sem timeline.
 */
export function ModuloVazioBloco({
  icone,
  titulo,
  texto,
  children,
}: {
  icone: ReactNode;
  titulo: string;
  texto: string;
  children?: ReactNode;
}) {
  return (
    <Panel>
      <EmptyState icone={icone} titulo={titulo} texto={texto} acao={children} />
    </Panel>
  );
}

export function ModuloVazioLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="plataforma-btn-coral inline-flex h-11 items-center justify-center px-6"
    >
      {children}
    </Link>
  );
}

/** Página inteira: card coral do módulo + bloco explicativo com link. */
export function ModuloVazioPagina({
  context,
  titulo,
  icone,
  texto,
  botao,
  href,
}: {
  context: PremiumAccentContext;
  titulo: string;
  icone: ReactNode;
  texto: string;
  botao?: string;
  href?: string;
}) {
  return (
    <main>
      <section>
        <PageHeader title={titulo} />
        <ModuloVazioBloco icone={icone} titulo={titulo} texto={texto}>
          {botao && href ? <ModuloVazioLink href={href}>{botao}</ModuloVazioLink> : null}
        </ModuloVazioBloco>
      </section>
    </main>
  );
}
