"use client";

import { ProdutoHotspot } from "@/components/store/store-hotspots";
import type { ProdutoPublico } from "@/components/tenant-public/types";
import { formatarMoeda } from "@/lib/format";
import { sanitizeHttpUrl } from "@/lib/http-url";
export type SecaoVariante = "classico" | "vintage" | "premium";

type ProdutosSecaoProps = {
  produtos: ProdutoPublico[];
  variante?: SecaoVariante;
  className?: string;
  cardClassName?: string;
  titleClassName?: string;
  labelClassName?: string;
  gridClassName?: string;
};

const GRID_DEFAULTS: Record<SecaoVariante, string> = {
  classico: "ps-grid ps-grid-classico",
  vintage: "ps-grid ps-grid-vintage",
  premium: "ps-grid ps-grid-premium",
};

const SECAO_STYLES = `
  .ps-secao-header { margin-bottom: 2rem; }
  .ps-secao-header-classico { text-align: left; }
  .ps-secao-header-vintage { text-align: center; }
  .ps-secao-header-premium { text-align: center; }

  .ps-label {
    margin: 0 0 0.5rem;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.15em;
    text-transform: uppercase;
  }
  .ps-label-classico { color: var(--accent, #4A90D9); }
  .ps-label-vintage {
    font-variant: small-caps;
    letter-spacing: 0.2em;
    color: var(--accent-vintage, var(--accent, #8B6914));
  }
  .ps-label-premium {
    font-size: 10px;
    letter-spacing: 0.35em;
    color: var(--text-muted-premium, rgba(240, 237, 232, 0.45));
  }

  .ps-title {
    margin: 0;
    line-height: 1.2;
  }
  .ps-title-classico {
    font-size: clamp(1.5rem, 3vw, 2rem);
    font-weight: 700;
  }
  .ps-title-vintage {
    font-size: clamp(1.25rem, 3vw, 1.75rem);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-family: inherit;
  }
  .ps-title-premium {
    font-size: clamp(2rem, 4vw, 2.75rem);
    font-weight: 300;
    letter-spacing: 0.04em;
    color: var(--text-premium, var(--foreground, #F0EDE8));
  }

  .ps-title-rule-classico {
    display: block;
    width: 40px;
    height: 2px;
    margin-top: 0.75rem;
    background: var(--accent, #4A90D9);
  }
  .ps-title-ornament-vintage {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-bottom: 0.75rem;
  }
  .ps-title-ornament-vintage::after {
    content: "";
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-top: 0.75rem;
  }
  .ps-ornament-line-thick {
    height: 2px;
    background: var(--ink, #1A1209);
    opacity: 0.85;
  }
  .ps-ornament-line-thin {
    height: 1px;
    background: var(--ink, #1A1209);
    opacity: 0.55;
  }
  .ps-title-rule-premium {
    display: block;
    width: 60px;
    height: 1px;
    margin: 1rem auto 0;
    background: var(--accent);
  }

  .ps-grid {
    display: grid;
    gap: 1.5rem;
  }
  @media (min-width: 640px) {
    .ps-grid-classico,
    .ps-grid-premium { grid-template-columns: repeat(2, 1fr); }
    .ps-grid-vintage { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
  }
  @media (min-width: 1024px) {
    .ps-grid-classico,
    .ps-grid-premium { grid-template-columns: repeat(3, 1fr); }
  }

  /* Clássico */
  .ps-card-classico {
    display: flex;
    flex-direction: column;
    padding: 1rem;
    border-radius: 12px;
    background: #ffffff;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
    color: #1a1a1a;
  }
  .ps-photo-wrap-classico {
    position: relative;
    margin-bottom: 0.875rem;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 12px;
    background: rgba(0, 0, 0, 0.04);
  }
  .ps-photo-classico {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .ps-placeholder-classico {
    display: flex;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, rgba(0,0,0,0.03), rgba(0,0,0,0.07));
    font-size: 2.5rem;
    font-weight: 700;
    color: var(--accent, #4A90D9);
    opacity: 0.35;
  }
  .ps-badges-classico {
    position: absolute;
    top: 8px;
    left: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    z-index: 1;
  }
  .ps-badge-promo {
    padding: 3px 8px;
    border-radius: 4px;
    background: #e85d4c;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #fff;
  }
  .ps-badge-destaque {
    padding: 3px 8px;
    border-radius: 4px;
    background: #f59e0b;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #fff;
  }
  .ps-name-classico {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: #1a1a1a;
  }
  .ps-cat-classico {
    display: inline-block;
    margin-top: 6px;
    padding: 2px 10px;
    border-radius: 999px;
    background: #f0f0f0;
    font-size: 11px;
    font-weight: 500;
    color: #666;
  }
  .ps-price-classico {
    margin: 0.75rem 0 0;
    font-size: 18px;
    font-weight: 600;
    color: #1a1a1a;
  }
  .ps-price-old-classico {
    margin-right: 8px;
    font-size: 14px;
    font-weight: 400;
    color: #999;
    text-decoration: line-through;
  }
  .ps-price-promo-classico {
    font-size: 20px;
    font-weight: 700;
    color: #16a34a;
  }
  .ps-link-classico {
    display: inline-block;
    margin-top: 0.875rem;
    padding: 6px 16px;
    border: 1px solid var(--accent, #4A90D9);
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent, #4A90D9);
    text-decoration: none;
    transition: background 200ms ease, color 200ms ease;
  }
  .ps-link-classico:hover {
    background: var(--accent, #4A90D9);
    color: #fff;
  }

  /* Vintage */
  .ps-card-vintage {
    display: flex;
    flex-direction: column;
    border: 1px solid color-mix(in srgb, var(--accent-vintage, #8B6914) 40%, transparent);
    background: var(--paper-dark, #E8D9B8);
    color: var(--ink, #1A1209);
  }
  .ps-photo-wrap-vintage {
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    background: var(--paper, #F5EDD8);
  }
  .ps-photo-vintage {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    filter: sepia(0.2);
  }
  .ps-placeholder-vintage {
    display: flex;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    background: var(--paper, #F5EDD8);
    font-size: 3rem;
    font-weight: 400;
    font-family: inherit;
    color: var(--ink-muted, #5C4A2A);
    opacity: 0.5;
  }
  .ps-divider-vintage {
    height: 1px;
    background: color-mix(in srgb, var(--accent-vintage, #8B6914) 50%, transparent);
  }
  .ps-body-vintage { padding: 1rem; }
  .ps-cat-vintage {
    margin: 0 0 4px;
    font-size: 12px;
    font-style: italic;
    color: var(--ink-muted, #5C4A2A);
  }
  .ps-name-vintage {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    font-family: inherit;
  }
  .ps-price-vintage {
    margin: 0.75rem 0 0;
    font-size: 22px;
    font-weight: 700;
    font-family: inherit;
    color: var(--accent-vintage, #8B6914);
  }
  .ps-price-old-vintage {
    position: relative;
    margin-right: 10px;
    font-size: 16px;
    font-weight: 400;
    color: var(--ink-muted, #5C4A2A);
    text-decoration: none;
  }
  .ps-price-old-vintage::after {
    content: "";
    position: absolute;
    left: -2px;
    right: -2px;
    top: 50%;
    height: 1px;
    background: currentColor;
    transform: rotate(-12deg);
  }
  .ps-link-vintage {
    display: inline-block;
    margin-top: 0.75rem;
    font-size: 13px;
    font-weight: 400;
    color: var(--ink, #1A1209);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .ps-link-vintage:hover { opacity: 0.7; }

  /* Premium */
  .ps-card-premium {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem;
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.04);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    color: var(--text-premium, var(--foreground, #F0EDE8));
  }
  .ps-photo-wrap-premium {
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.03);
  }
  .ps-photo-premium {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .ps-photo-overlay-premium {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 55%);
    pointer-events: none;
  }
  .ps-placeholder-premium {
    display: flex;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.03);
    font-size: 3rem;
    font-weight: 300;
    color: var(--accent);
    opacity: 0.4;
  }
  .ps-cat-premium {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 2;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(8px);
    font-size: 10px;
    font-weight: 400;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.85);
  }
  .ps-name-premium {
    position: absolute;
    bottom: 12px;
    left: 12px;
    right: 12px;
    z-index: 2;
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 1.3;
    color: #fff;
  }
  .ps-price-premium {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
    color: var(--accent);
  }
  .ps-price-old-premium {
    margin-right: 8px;
    font-size: 15px;
    font-weight: 300;
    color: var(--text-muted-premium, rgba(240, 237, 232, 0.45));
    text-decoration: line-through;
  }
  .ps-link-premium {
    display: inline-block;
    margin-top: 0.25rem;
    padding: 8px 20px;
    border: 1px solid var(--accent);
    border-radius: 999px;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
    text-decoration: none;
    transition: background 200ms ease, color 200ms ease;
  }
  .ps-link-premium:hover {
    background: color-mix(in srgb, var(--accent) 15%, transparent);
  }
`;

function SecaoHeader({
  variante,
  labelClassName,
  titleClassName,
}: Pick<ProdutosSecaoProps, "variante" | "labelClassName" | "titleClassName">) {
  const v = variante ?? "classico";

  return (
    <header className={`ps-secao-header ps-secao-header-${v}`}>
      {v === "vintage" ? (
        <div className="ps-title-ornament-vintage" aria-hidden>
          <span className="ps-ornament-line-thick" />
          <span className="ps-ornament-line-thin" />
        </div>
      ) : null}
      <p className={`ps-label ps-label-${v} ${labelClassName ?? ""}`.trim()}>
        Produtos
      </p>
      <h2 className={`ps-title ps-title-${v} ${titleClassName ?? ""}`.trim()}>
        Nossos produtos
      </h2>
      {v === "classico" ? (
        <span className="ps-title-rule-classico" aria-hidden />
      ) : null}
      {v === "vintage" ? (
        <div aria-hidden>
          <span className="ps-ornament-line-thin" style={{ display: "block", marginTop: "0.75rem" }} />
          <span className="ps-ornament-line-thick" style={{ display: "block", marginTop: "3px" }} />
        </div>
      ) : null}
      {v === "premium" ? (
        <span className="ps-title-rule-premium" aria-hidden />
      ) : null}
    </header>
  );
}

function ProdutoFoto({
  produto,
  variante,
}: {
  produto: ProdutoPublico;
  variante: SecaoVariante;
}) {
  const initial = produto.nome.charAt(0).toUpperCase();

  if (variante === "premium") {
    return (
      <div className="ps-photo-wrap-premium">
        {produto.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={produto.foto}
            alt=""
            className="ps-photo-premium"
          />
        ) : (
          <div className="ps-placeholder-premium">{initial}</div>
        )}
        <div className="ps-photo-overlay-premium" aria-hidden />
        {produto.categoriaNome ? (
          <span className="ps-cat-premium">{produto.categoriaNome}</span>
        ) : null}
        <h3 className="ps-name-premium">{produto.nome}</h3>
      </div>
    );
  }

  const wrapClass =
    variante === "vintage" ? "ps-photo-wrap-vintage" : "ps-photo-wrap-classico";
  const photoClass =
    variante === "vintage" ? "ps-photo-vintage" : "ps-photo-classico";
  const placeholderClass =
    variante === "vintage"
      ? "ps-placeholder-vintage"
      : "ps-placeholder-classico";

  return (
    <div className={wrapClass}>
      {produto.foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={produto.foto} alt="" className={photoClass} />
      ) : (
        <div className={placeholderClass}>{initial}</div>
      )}
      {variante === "classico" ? (
        <div className="ps-badges-classico">
          {produto.emPromocao ? (
            <span className="ps-badge-promo">Em promoção</span>
          ) : null}
          {produto.destaque ? (
            <span className="ps-badge-destaque">Destaque</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ProdutoPreco({
  produto,
  variante,
}: {
  produto: ProdutoPublico;
  variante: SecaoVariante;
}) {
  if (variante === "classico") {
    return (
      <p className="ps-price-classico">
        {produto.emPromocao ? (
          <>
            <span className="ps-price-old-classico">
              {formatarMoeda(produto.precoVenda)}
            </span>
            <span className="ps-price-promo-classico">
              {formatarMoeda(produto.precoAtual)}
            </span>
          </>
        ) : (
          formatarMoeda(produto.precoAtual)
        )}
      </p>
    );
  }

  if (variante === "vintage") {
    return (
      <p className="ps-price-vintage">
        {produto.emPromocao ? (
          <>
            <span className="ps-price-old-vintage">
              {formatarMoeda(produto.precoVenda)}
            </span>
            {formatarMoeda(produto.precoAtual)}
          </>
        ) : (
          formatarMoeda(produto.precoAtual)
        )}
      </p>
    );
  }

  return (
    <p className="ps-price-premium">
      {produto.emPromocao ? (
        <>
          <span className="ps-price-old-premium">
            {formatarMoeda(produto.precoVenda)}
          </span>
          {formatarMoeda(produto.precoAtual)}
        </>
      ) : (
        formatarMoeda(produto.precoAtual)
      )}
    </p>
  );
}

function ProdutoCard({
  produto,
  variante,
  cardClassName,
}: {
  produto: ProdutoPublico;
  variante: SecaoVariante;
  cardClassName?: string;
}) {
  const hrefExterno = sanitizeHttpUrl(produto.linkexterno);
  const linkClass =
    variante === "vintage"
      ? "ps-link-vintage"
      : variante === "premium"
        ? "ps-link-premium"
        : "ps-link-classico";

  if (variante === "premium") {
    return (
      <article
        className={`ps-card-premium ${cardClassName ?? ""}`.trim()}
      >
        <ProdutoFoto produto={produto} variante={variante} />
        <ProdutoPreco produto={produto} variante={variante} />
        {hrefExterno ? (
          <a
            href={hrefExterno}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            Ver mais
          </a>
        ) : null}
      </article>
    );
  }

  if (variante === "vintage") {
    return (
      <article className={`ps-card-vintage ${cardClassName ?? ""}`.trim()}>
        <ProdutoFoto produto={produto} variante={variante} />
        <div className="ps-divider-vintage" aria-hidden />
        <div className="ps-body-vintage">
          {produto.categoriaNome ? (
            <p className="ps-cat-vintage">{produto.categoriaNome}</p>
          ) : null}
          <h3 className="ps-name-vintage">{produto.nome}</h3>
          <ProdutoPreco produto={produto} variante={variante} />
          {hrefExterno ? (
            <a
              href={hrefExterno}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Ver mais
            </a>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <article className={`ps-card-classico ${cardClassName ?? ""}`.trim()}>
      <ProdutoFoto produto={produto} variante={variante} />
      <h3 className="ps-name-classico">{produto.nome}</h3>
      {produto.categoriaNome ? (
        <span className="ps-cat-classico">{produto.categoriaNome}</span>
      ) : null}
      <ProdutoPreco produto={produto} variante={variante} />
      {hrefExterno ? (
        <a
          href={hrefExterno}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          Ver mais
        </a>
      ) : null}
    </article>
  );
}

export function ProdutosSecao({
  produtos,
  variante = "classico",
  className = "",
  cardClassName = "",
  titleClassName = "",
  labelClassName = "",
  gridClassName,
}: ProdutosSecaoProps) {
  if (produtos.length === 0) return null;

  const grid = gridClassName ?? GRID_DEFAULTS[variante];

  return (
    <section className={className} aria-label="Produtos">
      <style dangerouslySetInnerHTML={{ __html: SECAO_STYLES }} />
      <SecaoHeader
        variante={variante}
        labelClassName={labelClassName}
        titleClassName={titleClassName}
      />
      <div className={grid}>
        {produtos.map((p) => (
          <ProdutoHotspot key={p.id} produto={p}>
            <ProdutoCard
              produto={p}
              variante={variante}
              cardClassName={cardClassName}
            />
          </ProdutoHotspot>
        ))}
      </div>
    </section>
  );
}
