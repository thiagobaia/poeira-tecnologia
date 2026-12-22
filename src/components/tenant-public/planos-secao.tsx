import type { PlanoPublico } from "@/components/tenant-public/types";
import { formatarMoeda } from "@/lib/format";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { Calendar, Check, Hash, Infinity } from "lucide-react";
import type { SecaoVariante } from "@/components/tenant-public/produtos-secao";

type PlanosSecaoProps = {
  planos: PlanoPublico[];
  telefone: string | null;
  variante?: SecaoVariante;
  className?: string;
  cardClassName?: string;
  titleClassName?: string;
  labelClassName?: string;
  gridClassName?: string;
  buttonClassName?: string;
};

const GRID_DEFAULTS: Record<SecaoVariante, string> = {
  classico: "pls-grid pls-grid-classico",
  vintage: "pls-grid pls-grid-vintage",
  premium: "pls-grid pls-grid-premium",
};

function formatarPeriodoPlano(duracaoDias: number): string {
  if (duracaoDias >= 28 && duracaoDias <= 31) return "/mês";
  if (duracaoDias === 7) return "/semana";
  if (duracaoDias >= 360 && duracaoDias <= 366) return "/ano";
  return `/${duracaoDias} dias`;
}

function IconWhatsApp({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

const SECAO_STYLES = `
  .pls-secao-header { margin-bottom: 2rem; }
  .pls-secao-header-classico { text-align: left; }
  .pls-secao-header-vintage { text-align: center; }
  .pls-secao-header-premium { text-align: center; }

  .pls-label {
    margin: 0 0 0.5rem;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.15em;
    text-transform: uppercase;
  }
  .pls-label-classico { color: var(--accent, #4A90D9); }
  .pls-label-vintage {
    font-variant: small-caps;
    letter-spacing: 0.2em;
    color: var(--accent-vintage, var(--accent, #8B6914));
  }
  .pls-label-premium {
    font-size: 10px;
    letter-spacing: 0.35em;
    color: var(--text-muted-premium, rgba(240, 237, 232, 0.45));
  }

  .pls-title {
    margin: 0;
    line-height: 1.2;
  }
  .pls-title-classico {
    font-size: clamp(1.5rem, 3vw, 2rem);
    font-weight: 700;
  }
  .pls-title-vintage {
    font-size: clamp(1.25rem, 3vw, 1.75rem);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-family: inherit;
  }
  .pls-title-premium {
    font-size: clamp(2rem, 4vw, 2.75rem);
    font-weight: 300;
    letter-spacing: 0.04em;
    color: var(--text-premium, var(--foreground, #F0EDE8));
  }

  .pls-title-rule-classico {
    display: block;
    width: 40px;
    height: 2px;
    margin-top: 0.75rem;
    background: var(--accent, #4A90D9);
  }
  .pls-ornament-line-thick {
    height: 2px;
    background: var(--ink, #1A1209);
    opacity: 0.85;
  }
  .pls-ornament-line-thin {
    height: 1px;
    background: var(--ink, #1A1209);
    opacity: 0.55;
  }
  .pls-title-rule-premium {
    display: block;
    width: 60px;
    height: 1px;
    margin: 1rem auto 0;
    background: var(--accent);
  }

  .pls-grid {
    display: grid;
    gap: 1.5rem;
  }
  @media (min-width: 640px) {
    .pls-grid-classico,
    .pls-grid-premium { grid-template-columns: repeat(2, 1fr); }
    .pls-grid-vintage { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
  }
  @media (min-width: 1024px) {
    .pls-grid-classico,
    .pls-grid-premium { grid-template-columns: repeat(3, 1fr); }
  }

  /* Clássico */
  .pls-card-classico {
    display: flex;
    flex-direction: column;
    padding: 1.5rem;
    border-radius: 16px;
    border-top: 3px solid var(--accent, #4A90D9);
    background: #ffffff;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
    color: #1a1a1a;
  }
  .pls-name-classico {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: #1a1a1a;
  }
  .pls-desc-classico {
    margin: 4px 0 0;
    font-size: 13px;
    color: #666;
    line-height: 1.5;
  }
  .pls-price-row-classico {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 1rem;
  }
  .pls-price-classico {
    font-size: 36px;
    font-weight: 800;
    line-height: 1;
    color: #1a1a1a;
  }
  .pls-period-classico {
    font-size: 14px;
    font-weight: 400;
    color: #888;
  }
  .pls-meta-classico {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 0.75rem;
  }
  .pls-pill-classico {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 12px;
    border-radius: 999px;
    background: #f3f4f6;
    font-size: 12px;
    font-weight: 500;
    color: #555;
  }
  .pls-separator-classico {
    height: 1px;
    margin: 1.25rem 0;
    background: #e5e7eb;
  }
  .pls-servicos-classico {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1;
  }
  .pls-servico-classico {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 14px;
    line-height: 1.4;
    color: #333;
  }
  .pls-check-classico {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    color: #16a34a;
    margin-top: 2px;
  }
  .pls-btn-classico {
    display: inline-flex;
    width: 100%;
    margin-top: 1.25rem;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 16px;
    border: none;
    border-radius: 12px;
    background: #25D366;
    font-size: 14px;
    font-weight: 600;
    color: #fff;
    text-decoration: none;
    transition: transform 200ms ease, opacity 200ms ease;
  }
  .pls-btn-classico:hover {
    transform: scale(1.02);
    opacity: 0.95;
  }

  /* Vintage */
  .pls-card-vintage {
    position: relative;
    display: flex;
    flex-direction: column;
    padding: 1.5rem;
    background: var(--paper-dark, #E8D9B8);
    color: var(--ink, #1A1209);
    box-shadow:
      0 0 0 2px color-mix(in srgb, var(--accent-vintage, #8B6914) 50%, transparent),
      inset 0 0 0 1px color-mix(in srgb, var(--accent-vintage, #8B6914) 30%, transparent);
  }
  .pls-name-vintage {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    text-align: center;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    font-family: inherit;
  }
  .pls-desc-vintage {
    margin: 8px 0 0;
    font-size: 13px;
    font-style: italic;
    text-align: center;
    color: var(--ink-muted, #5C4A2A);
    line-height: 1.5;
  }
  .pls-price-vintage {
    margin: 1.25rem 0 0;
    font-size: clamp(2rem, 5vw, 2.75rem);
    font-weight: 700;
    text-align: center;
    font-family: inherit;
    color: var(--accent-vintage, #8B6914);
    line-height: 1;
  }
  .pls-period-vintage {
    font-size: 14px;
    font-weight: 400;
    color: var(--ink-muted, #5C4A2A);
  }
  .pls-ornament-separator {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 1.25rem 0;
    font-size: 10px;
    color: var(--accent-vintage, #8B6914);
    opacity: 0.7;
  }
  .pls-ornament-separator::before,
  .pls-ornament-separator::after {
    content: "";
    flex: 1;
    height: 1px;
    background: color-mix(in srgb, var(--accent-vintage, #8B6914) 40%, transparent);
  }
  .pls-meta-vintage {
    margin: 0 0 1rem;
    font-size: 12px;
    font-style: italic;
    text-align: center;
    color: var(--ink-muted, #5C4A2A);
  }
  .pls-servicos-vintage {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: 1;
  }
  .pls-servico-vintage {
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink, #1A1209);
  }
  .pls-btn-vintage {
    display: inline-flex;
    width: 100%;
    margin-top: 1.25rem;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 16px;
    border: 2px dashed var(--ink, #1A1209);
    background: transparent;
    font-size: 11px;
    font-weight: 400;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink, #1A1209);
    text-decoration: none;
    transition: background 200ms ease, color 200ms ease;
  }
  .pls-btn-vintage:hover {
    background: var(--ink, #1A1209);
    color: var(--paper, #F5EDD8);
  }

  /* Premium */
  .pls-card-premium {
    display: flex;
    flex-direction: column;
    padding: 2rem 1.75rem;
    border-radius: 24px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: linear-gradient(
      160deg,
      rgba(255, 255, 255, 0.03) 0%,
      transparent 70%
    );
    color: var(--text-premium, var(--foreground, #F0EDE8));
    transition: box-shadow 300ms ease, transform 300ms ease;
  }
  .pls-card-premium:hover {
    box-shadow: 0 0 40px color-mix(in srgb, var(--accent) 15%, transparent);
  }
  .pls-name-premium {
    margin: 0;
    font-size: 13px;
    font-weight: 300;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text-premium, var(--foreground, #F0EDE8));
  }
  .pls-desc-premium {
    margin: 8px 0 0;
    font-size: 13px;
    font-weight: 300;
    color: var(--text-muted-premium, rgba(240, 237, 232, 0.45));
    line-height: 1.5;
  }
  .pls-price-row-premium {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 1.5rem;
  }
  .pls-price-premium {
    font-size: 48px;
    font-weight: 700;
    line-height: 1;
    color: var(--accent);
  }
  .pls-period-premium {
    font-size: 14px;
    font-weight: 300;
    color: var(--text-muted-premium, rgba(240, 237, 232, 0.45));
  }
  .pls-pill-premium {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 1rem;
    padding: 6px 14px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(8px);
    font-size: 12px;
    font-weight: 300;
    color: var(--text-muted-premium, rgba(240, 237, 232, 0.6));
  }
  .pls-separator-premium {
    height: 1px;
    margin: 1.5rem 0;
    background: linear-gradient(
      to right,
      transparent,
      var(--accent),
      transparent
    );
    opacity: 0.5;
  }
  .pls-servicos-premium {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1;
  }
  .pls-servico-premium {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 14px;
    font-weight: 300;
    line-height: 1.4;
    color: var(--text-premium, var(--foreground, #F0EDE8));
  }
  .pls-check-premium {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    color: var(--accent);
    margin-top: 2px;
  }
  .pls-btn-premium {
    display: inline-flex;
    width: 100%;
    margin-top: 1.5rem;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 14px 24px;
    border: none;
    border-radius: 999px;
    background: var(--accent);
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #fff;
    text-decoration: none;
    box-shadow: 0 8px 24px color-mix(in srgb, var(--accent) 30%, transparent);
    transition: transform 200ms ease, filter 200ms ease;
  }
  .pls-btn-premium:hover {
    transform: scale(1.02);
    filter: brightness(1.1);
  }
`;

function SecaoHeader({
  variante,
  labelClassName,
  titleClassName,
}: Pick<PlanosSecaoProps, "variante" | "labelClassName" | "titleClassName">) {
  const v = variante ?? "classico";

  return (
    <header className={`pls-secao-header pls-secao-header-${v}`}>
      {v === "vintage" ? (
        <div aria-hidden>
          <span className="pls-ornament-line-thick" style={{ display: "block" }} />
          <span className="pls-ornament-line-thin" style={{ display: "block", marginTop: "3px" }} />
        </div>
      ) : null}
      <p className={`pls-label pls-label-${v} ${labelClassName ?? ""}`.trim()}>
        Planos
      </p>
      <h2 className={`pls-title pls-title-${v} ${titleClassName ?? ""}`.trim()}>
        Nossos planos
      </h2>
      {v === "classico" ? (
        <span className="pls-title-rule-classico" aria-hidden />
      ) : null}
      {v === "vintage" ? (
        <div aria-hidden>
          <span className="pls-ornament-line-thin" style={{ display: "block", marginTop: "0.75rem" }} />
          <span className="pls-ornament-line-thick" style={{ display: "block", marginTop: "3px" }} />
        </div>
      ) : null}
      {v === "premium" ? (
        <span className="pls-title-rule-premium" aria-hidden />
      ) : null}
    </header>
  );
}

function PlanoCard({
  plano,
  variante,
  telefone,
  cardClassName,
  buttonClassName,
}: {
  plano: PlanoPublico;
  variante: SecaoVariante;
  telefone: string | null;
  cardClassName?: string;
  buttonClassName?: string;
}) {
  const mensagem = `Olá! Tenho interesse no plano ${plano.nome} do valor ${formatarMoeda(plano.preco)}.`;
  const waHref =
    telefone && telefone.trim()
      ? buildWhatsAppLink(telefone, mensagem)
      : null;
  const periodo = formatarPeriodoPlano(plano.duracaoDias);
  const limiteTexto =
    plano.limiteUsos == null
      ? "Ilimitado"
      : `até ${plano.limiteUsos} usos`;

  if (variante === "vintage") {
    return (
      <article className={`pls-card-vintage ${cardClassName ?? ""}`.trim()}>
        <h3 className="pls-name-vintage">
          ✦ {plano.nome.toUpperCase()} ✦
        </h3>
        {plano.descricao ? (
          <p className="pls-desc-vintage">{plano.descricao}</p>
        ) : null}
        <p className="pls-price-vintage">
          {formatarMoeda(plano.preco)}
          <span className="pls-period-vintage"> {periodo}</span>
        </p>
        <div className="pls-ornament-separator" aria-hidden>
          ✦
        </div>
        <p className="pls-meta-vintage">
          {plano.duracaoDias} dias · {limiteTexto}
        </p>
        {plano.servicos.length > 0 ? (
          <ul className="pls-servicos-vintage">
            {plano.servicos.map((s) => (
              <li key={s.id} className="pls-servico-vintage">
                ✦ {s.nome}
              </li>
            ))}
          </ul>
        ) : null}
        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`pls-btn-vintage ${buttonClassName ?? ""}`.trim()}
          >
            <IconWhatsApp size={16} />
            Solicitar pelo WhatsApp
          </a>
        ) : null}
      </article>
    );
  }

  if (variante === "premium") {
    return (
      <article className={`pls-card-premium ${cardClassName ?? ""}`.trim()}>
        <h3 className="pls-name-premium">{plano.nome}</h3>
        {plano.descricao ? (
          <p className="pls-desc-premium">{plano.descricao}</p>
        ) : null}
        <div className="pls-price-row-premium">
          <span className="pls-price-premium">{formatarMoeda(plano.preco)}</span>
          <span className="pls-period-premium">{periodo}</span>
        </div>
        <span className="pls-pill-premium">
          <Calendar size={14} aria-hidden />
          {plano.duracaoDias} dias
          <span aria-hidden>·</span>
          {plano.limiteUsos == null ? (
            <>
              <Infinity size={14} aria-hidden />
              Ilimitado
            </>
          ) : (
            <>
              <Hash size={14} aria-hidden />
              até {plano.limiteUsos} usos
            </>
          )}
        </span>
        <div className="pls-separator-premium" aria-hidden />
        {plano.servicos.length > 0 ? (
          <ul className="pls-servicos-premium">
            {plano.servicos.map((s) => (
              <li key={s.id} className="pls-servico-premium">
                <Check className="pls-check-premium" aria-hidden />
                {s.nome}
              </li>
            ))}
          </ul>
        ) : null}
        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`pls-btn-premium ${buttonClassName ?? ""}`.trim()}
          >
            <IconWhatsApp size={16} />
            Solicitar pelo WhatsApp
          </a>
        ) : null}
      </article>
    );
  }

  return (
    <article className={`pls-card-classico ${cardClassName ?? ""}`.trim()}>
      <h3 className="pls-name-classico">{plano.nome}</h3>
      {plano.descricao ? (
        <p className="pls-desc-classico">{plano.descricao}</p>
      ) : null}
      <div className="pls-price-row-classico">
        <span className="pls-price-classico">{formatarMoeda(plano.preco)}</span>
        <span className="pls-period-classico">{periodo}</span>
      </div>
      <div className="pls-meta-classico">
        <span className="pls-pill-classico">
          <Calendar size={14} aria-hidden />
          {plano.duracaoDias} dias
        </span>
        <span className="pls-pill-classico">
          {plano.limiteUsos == null ? (
            <>
              <Infinity size={14} aria-hidden />
              Ilimitado
            </>
          ) : (
            <>
              <Hash size={14} aria-hidden />
              até {plano.limiteUsos} usos
            </>
          )}
        </span>
      </div>
      <div className="pls-separator-classico" aria-hidden />
      {plano.servicos.length > 0 ? (
        <ul className="pls-servicos-classico">
          {plano.servicos.map((s) => (
            <li key={s.id} className="pls-servico-classico">
              <Check className="pls-check-classico" aria-hidden />
              {s.nome}
            </li>
          ))}
        </ul>
      ) : null}
      {waHref ? (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`pls-btn-classico ${buttonClassName ?? ""}`.trim()}
        >
          <IconWhatsApp size={18} />
          Solicitar pelo WhatsApp
        </a>
      ) : null}
    </article>
  );
}

export function PlanosSecao({
  planos,
  telefone,
  variante = "classico",
  className = "",
  cardClassName = "",
  titleClassName = "",
  labelClassName = "",
  gridClassName,
  buttonClassName = "",
}: PlanosSecaoProps) {
  if (planos.length === 0) return null;

  const grid = gridClassName ?? GRID_DEFAULTS[variante];

  return (
    <section className={className} aria-label="Planos">
      <style dangerouslySetInnerHTML={{ __html: SECAO_STYLES }} />
      <SecaoHeader
        variante={variante}
        labelClassName={labelClassName}
        titleClassName={titleClassName}
      />
      <div className={grid}>
        {planos.map((p) => (
          <PlanoCard
            key={p.id}
            plano={p}
            variante={variante}
            telefone={telefone}
            cardClassName={cardClassName}
            buttonClassName={buttonClassName}
          />
        ))}
      </div>
    </section>
  );
}
