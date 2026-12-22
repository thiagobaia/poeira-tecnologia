import { cn } from "@/lib/cn";
import Link from "next/link";
import type { ReactNode } from "react";

export type KpiItem = {
  rotulo: string;
  valor: ReactNode;
  /** Linha de apoio embaixo do número. */
  apoio?: ReactNode;
  icone?: ReactNode;
  /** O número leva pra tela de detalhe. */
  href?: string;
};

/** Números lado a lado, um cartão cada, tudo no eixo do meio (no celular, 2 por linha). */
export function KpiFaixa({ itens, className }: { itens: KpiItem[]; className?: string }) {
  return (
    <section
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-[repeat(var(--kpi-cols),minmax(0,1fr))] max-md:[&>*:last-child:nth-child(odd)]:col-span-2",
        className,
      )}
      style={{ "--kpi-cols": itens.length } as React.CSSProperties}
    >
      {itens.map((item) => {
        const classe = "cartao flex min-w-0 flex-col items-center px-3 py-6 text-center";
        const corpo = (
          <>
            <p className="flex max-w-full items-center gap-2 text-[15px] text-aco">
              {item.icone ? (
                <span className="shrink-0 [&_svg]:size-[17px] [&_svg]:stroke-[1.6]" aria-hidden>
                  {item.icone}
                </span>
              ) : null}
              <span className="truncate">{item.rotulo}</span>
            </p>
            <p className="mt-3 max-w-full truncate text-[26px] leading-none tracking-[-0.045em] tabular-nums sm:text-[34px]">{item.valor}</p>
            {item.apoio ? <p className="cartao-apoio mt-2.5 text-balance text-[13px]">{item.apoio}</p> : null}
          </>
        );
        return item.href ? (
          <Link key={item.rotulo} href={item.href} className={cn(classe, "linha-folha")}>
            {corpo}
          </Link>
        ) : (
          <div key={item.rotulo} className={classe}>
            {corpo}
          </div>
        );
      })}
    </section>
  );
}
