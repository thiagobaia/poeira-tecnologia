import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

function svgProps(
  size: number,
  props: SVGProps<SVGSVGElement>,
  viewBox = "0 0 24 24",
): SVGProps<SVGSVGElement> {
  const { className, ...rest } = props;
  return {
    width: size,
    height: size,
    viewBox,
    xmlns: "http://www.w3.org/2000/svg",
    className,
    "aria-hidden": true,
    focusable: false,
    ...rest,
  };
}

/**
 * Marca K real da Poeira Tecnologia (mesmo asset /k-icon.png do painel).
 * Cor via currentColor (usar text-[var(--ember)]).
 */
export function IconKMark({ size = 20, className, style }: IconProps) {
  return (
    <span
      aria-hidden
      className={className}
      style={{
        display: "inline-block",
        width: size,
        height: size,
        backgroundColor: "currentColor",
        WebkitMask: 'url("/k-icon.png") center / contain no-repeat',
        mask: 'url("/k-icon.png") center / contain no-repeat',
        ...style,
      }}
    />
  );
}

/** Pause: círculo 2px stroke + duas barras. */
export function IconPause({ size = 20, ...props }: IconProps) {
  return (
    <svg {...svgProps(size, props)} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <rect x="9" y="8" width="2" height="8" rx="0.5" fill="currentColor" />
      <rect x="13" y="8" width="2" height="8" rx="0.5" fill="currentColor" />
    </svg>
  );
}

/** Check: stroke 2.5px. */
export function IconCheck({ size = 20, ...props }: IconProps) {
  return (
    <svg {...svgProps(size, props)} fill="none">
      <path
        d="M5.5 12.5 10 17l8.5-9.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Seta direita: stroke 2px. */
export function IconArrowRight({ size = 24, ...props }: IconProps) {
  return (
    <svg {...svgProps(size, props)} fill="none">
      <path
        d="M5 12h14M13 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Seta para baixo: stroke 2px. */
export function IconArrowDown({ size = 32, ...props }: IconProps) {
  return (
    <svg {...svgProps(size, props)} fill="none">
      <path
        d="M12 5v14M6 13l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Escudo com setas de refresh — aviso de reativação. */
export function IconShieldRefresh({ size = 20, ...props }: IconProps) {
  return (
    <svg {...svgProps(size, props)} fill="none">
      <path
        d="M12 3.5 5.5 6.2v4.3c0 4.1 2.7 7.9 6.5 9.5 3.8-1.6 6.5-5.4 6.5-9.5V6.2L12 3.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 12.2a2.8 2.8 0 0 1 4.7-1.6M14.8 11.8a2.8 2.8 0 0 1-4.7 1.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14.2 8.6v2.2h-2.2M9.8 15.4v-2.2h2.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Cadeado para header de checkout. */
export function IconLock({ size = 16, ...props }: IconProps) {
  return (
    <svg {...svgProps(size, props)} fill="none">
      <rect
        x="5"
        y="11"
        width="14"
        height="9"
        rx="2"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M8 11V8a4 4 0 0 1 8 0v3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
