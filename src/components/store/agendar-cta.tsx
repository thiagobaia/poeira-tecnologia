"use client";

import {
  useStoreInteractivityOptional,
  type StoreAgendarPrefill,
} from "@/components/store/store-interactivity";
import { isNichoPetshop } from "@/lib/nicho";
import { vocabDe } from "@/lib/nicho-vocabulario";
import Link from "next/link";
import type { ReactNode } from "react";

type AgendarCtaProps = {
  loginPath: string;
  className?: string;
  children: ReactNode;
  prefill?: StoreAgendarPrefill;
};

/** CTA de agendar: abre o wizard na landing interativa; senão vai para o login. */
export function AgendarCta({
  loginPath,
  className,
  children,
  prefill,
}: AgendarCtaProps) {
  const store = useStoreInteractivityOptional();
  const label =
    store && !store.agendaAberta
      ? "Agendar pelo WhatsApp"
      : store && isNichoPetshop(store.nicho)
        ? vocabDe(store.nicho, store.subSegmento).ctaAgendar
        : children;

  if (store) {
    if (!store.podeAgendar) return null;
    return (
      <button
        type="button"
        className={className}
        onClick={() => store.openAgendamento(prefill)}
      >
        {label}
      </button>
    );
  }

  return (
    <Link href={loginPath} className={className}>
      {label}
    </Link>
  );
}
