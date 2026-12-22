"use client";

import { FaqAccordion } from "@/components/store/faq-accordion";
import { GaleriaGrid } from "@/components/store/galeria-lightbox";
import { ServicoExpandivel } from "@/components/store/servico-expandivel";
import { useStoreInteractivityOptional } from "@/components/store/store-interactivity";
import type {
  FaqPublico,
  ProdutoPublico,
  ProfissionalPublico,
  ServicoPublico,
} from "@/components/tenant-public/types";
import { formatarMoeda, tempoDoServico } from "@/lib/format";
import type { CSSProperties, ReactNode } from "react";

/** Torna um card de profissional clicável (abre drawer). */
export function ProfissionalHotspot({
  profissional,
  className,
  style,
  children,
}: {
  profissional: ProfissionalPublico;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const store = useStoreInteractivityOptional();

  if (!store) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={className}
      style={{ ...style, cursor: "pointer" }}
      onClick={() => {
        store.setWhatsappMensagem(
          `Olá! Gostaria de agendar com ${profissional.nome}.`,
        );
        store.openProfissional(profissional.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          store.openProfissional(profissional.id);
        }
      }}
      aria-label={`Ver perfil de ${profissional.nome}`}
    >
      {children}
    </div>
  );
}

/** Clique no produto abre drawer com WhatsApp. */
export function ProdutoHotspot({
  produto,
  className,
  style,
  children,
}: {
  produto: ProdutoPublico;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const store = useStoreInteractivityOptional();

  if (!store) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={className}
      style={{ ...style, cursor: "pointer" }}
      onClick={() => {
        store.setWhatsappMensagem(
          `Olá! Gostaria de comprar: ${produto.nome} (${formatarMoeda(produto.precoAtual)}). Vi no site de vocês.`,
        );
        store.openProduto(produto.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          store.openProduto(produto.id);
        }
      }}
      aria-label={`Ver produto ${produto.nome}`}
    >
      {children}
    </div>
  );
}

/**
 * Envolve o visual existente do serviço e adiciona accordion + Agendar.
 * `trigger` deve renderizar o visual compacto do tema.
 */
export function ServicoInterativo({
  servico,
  className,
  trigger,
}: {
  servico: ServicoPublico;
  className?: string;
  trigger: (args: { open: boolean; toggle: () => void }) => ReactNode;
}) {
  return (
    <ServicoExpandivel
      servico={servico}
      className={className}
      trigger={trigger}
    />
  );
}

/** Botão rápido "Agendar" que respeita o visual do tema. */
export function AgendarInlineButton({
  className,
  style,
  children = "Agendar",
  servicoId,
  profissionalId,
}: {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  servicoId?: string;
  profissionalId?: string;
}) {
  const store = useStoreInteractivityOptional();
  if (!store) return null;

  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        store.openAgendamento({
          servicoId,
          profissionalId,
          pularServico: Boolean(servicoId),
          pularProfissional: Boolean(profissionalId),
        });
      }}
    >
      {children}
    </button>
  );
}

/** Seções FAQ + Galeria — só renderizam se houver dados. */
export function StoreFaqGaleriaSections({
  faqs = [],
  galeria,
  className,
  faqTitle = "Perguntas frequentes",
  galeriaTitle = "Nosso trabalho",
}: {
  faqs?: FaqPublico[];
  galeria?: string[];
  className?: string;
  faqTitle?: string;
  galeriaTitle?: string;
}) {
  const store = useStoreInteractivityOptional();
  const fotos = galeria !== undefined ? galeria : store?.galeria ?? [];
  const items = faqs.length > 0 ? faqs : store?.faqs ?? [];

  if (items.length === 0 && fotos.length === 0) return null;

  return (
    <div className={className}>
      {fotos.length > 0 ? (
        <section
          id="galeria"
          aria-label="Galeria"
          style={{ padding: "3rem 1.25rem", textAlign: "center" }}
        >
          <p
            style={{
              margin: "0 0 0.35rem",
              fontSize: "0.8rem",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              opacity: 0.65,
            }}
          >
            Galeria
          </p>
          <h2 style={{ margin: "0 0 1.25rem", fontSize: "1.6rem" }}>
            {galeriaTitle}
          </h2>
          <GaleriaGrid fotos={fotos} />
        </section>
      ) : null}

      {items.length > 0 ? (
        <section
          id="faq"
          aria-label="Perguntas frequentes"
          style={{ padding: "3rem 1.25rem" }}
        >
          <p
            style={{
              margin: "0 0 0.35rem",
              fontSize: "0.8rem",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              opacity: 0.65,
            }}
          >
            FAQ
          </p>
          <h2 style={{ margin: "0 0 1.25rem", fontSize: "1.6rem" }}>
            {faqTitle}
          </h2>
          <FaqAccordion items={items} />
        </section>
      ) : null}
    </div>
  );
}

export function formatServicoMeta(servico: ServicoPublico) {
  return `${tempoDoServico(servico)} · ${formatarMoeda(servico.preco)}`;
}
