import { cn } from "@/lib/cn";
import Link from "next/link";
import type { ComponentProps } from "react";

const variants = {
  primary:
    "btn-primary bg-accent text-[var(--accent-contrast,var(--tinta))] shadow-[0_4px_20px_rgba(212,160,78,0.22)] hover:bg-accent-hover hover:shadow-[0_6px_24px_rgba(212,160,78,0.3)] disabled:opacity-60",
  secondary:
    "btn-secundario border border-concreto/10 bg-surface text-foreground hover:border-concreto/15 hover:bg-concreto/[0.03]",
  ghost: "text-aco hover:bg-concreto/[0.04] hover:text-concreto",
  destructive:
    "bg-error text-white shadow-[0_4px_16px_color-mix(in_srgb,var(--error)_28%,transparent)] hover:bg-[color-mix(in_srgb,var(--error)_88%,black)] focus-visible:ring-error/40 disabled:opacity-60",
} as const;

const sizes = {
  sm: "px-3.5 py-2 text-sm",
  md: "px-6 py-3 text-sm font-medium",
  lg: "px-8 py-4 text-base font-semibold",
} as const;

type ButtonVariant = keyof typeof variants;
type ButtonSize = keyof typeof sizes;

type ButtonBaseProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

type ButtonAsButton = ButtonBaseProps &
  ComponentProps<"button"> & { href?: undefined };

type ButtonAsLink = ButtonBaseProps &
  Omit<ComponentProps<typeof Link>, "className"> & { href: string };

type ButtonProps = ButtonAsButton | ButtonAsLink;

const baseClasses =
  "inline-flex items-center justify-center rounded-xl font-medium tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--accent)_45%,transparent)] focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  const classes = cn(baseClasses, variants[variant], sizes[size], className);

  if ("href" in props && props.href) {
    const { href, ...linkProps } = props;
    return <Link href={href} className={classes} {...linkProps} />;
  }

  return <button className={classes} {...(props as ButtonAsButton)} />;
}
