import { cn } from "@/lib/cn";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Cartão do Início: ícone, título e a seta que leva pra tela inteira. */
export function Cartao({
  icone: Icone,
  titulo,
  href,
  hrefRotulo,
  tom,
  centro = false,
  className,
  children,
}: {
  icone: LucideIcon;
  titulo: ReactNode;
  href?: string;
  /** Nome do link da seta ("Abrir a agenda"). */
  hrefRotulo?: string;
  tom?: "noite";
  /** Tudo no eixo do meio: título, número e desenho. */
  centro?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section data-tom={tom} className={cn("cartao flex min-w-0 flex-col p-5 sm:p-6", className)}>
      <header className={cn("flex items-center", !centro && "gap-3")}>
        <span className="cartao-icone grid size-10 shrink-0 place-items-center rounded-full" aria-hidden>
          <Icone className="size-[18px]" strokeWidth={1.6} />
        </span>
        <h2 className={cn("min-w-0 flex-1 truncate font-medium tracking-[-0.015em]", centro ? "text-center text-[16px]" : "text-[17px]")}>{titulo}</h2>
        {href ? (
          <Link
            href={href}
            aria-label={hrefRotulo}
            title={hrefRotulo}
            className={cn("cartao-seta grid size-10 shrink-0 place-items-center rounded-full", !centro && "-mr-2")}
          >
            <ArrowUpRight className="size-[18px]" strokeWidth={1.6} aria-hidden />
          </Link>
        ) : centro ? (
          <span className="size-10 shrink-0" aria-hidden />
        ) : null}
      </header>
      {children}
    </section>
  );
}

/** O número grande e leve do cartão, com o apoio do lado. */
export function Destaque({ valor, apoio, className }: { valor: ReactNode; apoio?: ReactNode; className?: string }) {
  return (
    <p className={cn("mt-5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1", className)}>
      <span className="whitespace-nowrap text-[38px] leading-none tracking-[-0.045em] tabular-nums">{valor}</span>
      {apoio ? <span className="cartao-apoio text-[15px]">{apoio}</span> : null}
    </p>
  );
}

/** Número no meio, uma linha de apoio embaixo e o desenho sempre na mesma altura do cartão. */
export function NumeroCentral({ valor, apoio, children }: { valor: ReactNode; apoio: ReactNode; children: ReactNode }) {
  return (
    <>
      <p className="mt-6 text-center">
        <span className="block whitespace-nowrap text-[42px] leading-none tracking-[-0.045em] tabular-nums">{valor}</span>
        <span className="cartao-apoio mt-2.5 block truncate text-[14px]">{apoio}</span>
      </p>
      <div className="mt-auto pt-7">
        <div className="flex h-[136px] flex-col justify-end">{children}</div>
      </div>
    </>
  );
}
