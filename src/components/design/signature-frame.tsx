import { cn } from "@/lib/cn";
import type { ComponentProps, ReactNode } from "react";

type SignatureFrameProps = ComponentProps<"section"> & {
  /** Título do card (opcional). */
  title?: ReactNode;
  /** Eyebrow acima do título (opcional). */
  eyebrow?: ReactNode;
  /**
   * Quando false, o K não é renderizado pelo frame (o consumidor coloca
   * inline ao lado do próprio título — ex.: Meu Plano).
   * Default: true se houver title/eyebrow; false se só children.
   */
  showMark?: boolean;
  children: ReactNode;
};

/**
 * Card com moldura coral signature.
 * Padrão de card da Poeira Tecnologia (painel "dinheiro primeiro", Metas, empty states).
 * K-logo real (k-icon.png) ao lado do título — nunca absoluto sobre badge.
 */
export function SignatureFrame({
  title,
  eyebrow,
  showMark,
  children,
  className,
  ...props
}: SignatureFrameProps) {
  const showHead = title != null || eyebrow != null;
  const markVisivel = showMark ?? showHead;

  return (
    <section className={cn("signature-frame", className)} {...props}>
      {showHead ? (
        <div className="signature-frame__head">
          <div className="signature-frame__head-text min-w-0 flex-1">
            {eyebrow != null ? (
              <p className="ds-text-eyebrow text-[var(--slate)]">{eyebrow}</p>
            ) : null}
            {title != null ? (
              <div className="signature-frame__title-row">
                <div className="signature-frame__title min-w-0">{title}</div>
                {markVisivel ? (
                  <span
                    className="signature-frame__mark text-[var(--ember)]"
                    aria-hidden
                  />
                ) : null}
              </div>
            ) : markVisivel ? (
              <span
                className="signature-frame__mark text-[var(--ember)]"
                aria-hidden
              />
            ) : null}
          </div>
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Marca K coral para uso inline ao lado de títulos customizados. */
export function SignatureMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("signature-frame__mark text-[var(--ember)]", className)}
      aria-hidden
    />
  );
}
