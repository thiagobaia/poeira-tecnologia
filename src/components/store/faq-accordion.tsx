"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { FaqPublico } from "@/components/store/store-interactivity";

type FaqAccordionProps = {
  items: FaqPublico[];
  className?: string;
  itemClassName?: string;
  triggerClassName?: string;
  contentClassName?: string;
};

export function FaqAccordion({
  items,
  className,
  itemClassName,
  triggerClassName,
  contentClassName,
}: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (items.length === 0) return null;

  return (
    <div className={className ?? "space-y-2"}>
      {items.map((item) => {
        const open = openId === item.id;
        return (
          <div
            key={item.id}
            className={
              itemClassName ??
              "rounded-xl border border-[var(--store-border,var(--border))]"
            }
          >
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : item.id)}
              className={
                triggerClassName ??
                "flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[1rem] font-medium"
              }
            >
              <span>{item.pergunta}</span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 transition-transform ${
                  open ? "rotate-180" : ""
                }`}
              />
            </button>
            <div
              className={`grid transition-[grid-template-rows] duration-250 ease-out ${
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <p
                  className={
                    contentClassName ??
                    "px-4 pb-4 text-[0.95rem] leading-relaxed text-[var(--store-text-muted,var(--muted))]"
                  }
                >
                  {item.resposta}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
