import { cn } from "@/lib/cn";
import type { ComponentProps } from "react";

/**
 * Área da página do painel: largura máxima de 1280px, 16px de respiro no
 * celular e 32px no computador. Sem fundo e sem borda — o conteúdo fica
 * direto na página, nada de card externo.
 */
export function PageShell({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("page-shell mx-auto w-full min-w-0 max-w-[1280px] p-4 pb-24 md:p-8", className)}
      {...props}
    >
      {children}
    </div>
  );
}
