"use client";

import { cn } from "@/lib/cn";
import * as SwitchPrimitives from "@radix-ui/react-switch";
import type { ComponentProps } from "react";

export function Switch({
  className,
  ...props
}: ComponentProps<typeof SwitchPrimitives.Root>) {
  return (
    <SwitchPrimitives.Root
      className={cn(
        "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border bg-concreto/10 transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-luz-servico/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "disabled:cursor-not-allowed disabled:opacity-60",
        "data-[state=checked]:border-transparent data-[state=checked]:bg-luz-servico",
        className,
      )}
      {...props}
    >
      <SwitchPrimitives.Thumb
        className={cn(
          "pointer-events-none block h-5 w-5 rounded-full bg-surface shadow-sm ring-0 transition-transform",
          "translate-x-0.5 data-[state=checked]:translate-x-[1.375rem]",
        )}
      />
    </SwitchPrimitives.Root>
  );
}
